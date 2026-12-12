using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RecipeAPI.Data;
using RecipeAPI.Models;
using RecipeAPI.Services;
using System.Security.Claims;

namespace RecipeAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ChatController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly IWebHostEnvironment _env;

    public ChatController(ApplicationDbContext db, IWebHostEnvironment env)
    {
        _db = db;
        _env = env;
    }

    private int ResolveUserId()
    {
        var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!string.IsNullOrWhiteSpace(idStr) && int.TryParse(idStr, out var id) && id > 0)
            return id;

        if (Request.Headers.TryGetValue("X-User-Id", out var headerId) && int.TryParse(headerId, out var hid) && hid > 0)
            return hid;

        return 0;
    }

    /// <summary>
    /// Returns all active conversations for the logged-in user, sorted by pinned first, then last message timestamp.
    /// </summary>
    [HttpGet("conversations")]
    public async Task<IActionResult> GetConversations()
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0)
            return Unauthorized(new { message = "Please log in to view chat conversations." });

        var now = DateTime.UtcNow;

        // Update viewer's activity timestamp
        var viewer = await _db.Users.FirstOrDefaultAsync(u => u.Id == viewerId);
        if (viewer != null)
        {
            viewer.LastActiveAt = now;
            await _db.SaveChangesAsync();
        }

        var convs = await _db.ChatConversations
            .AsNoTracking()
            .Where(c => c.User1Id == viewerId || c.User2Id == viewerId)
            .OrderByDescending(c => c.UpdatedAt)
            .ToListAsync();

        var otherUserIds = convs.Select(c => c.User1Id == viewerId ? c.User2Id : c.User1Id).Distinct().ToList();
        var usersMap = await _db.Users.AsNoTracking()
            .Where(u => otherUserIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id);

        var recipes = await _db.Recipes.AsNoTracking()
            .Where(r => r.UserId.HasValue && otherUserIds.Contains(r.UserId.Value))
            .GroupBy(r => r.UserId!.Value)
            .ToDictionaryAsync(g => g.Key, g => g.Count());

        var blockedByMeIds = await _db.BlockedUsers.AsNoTracking()
            .Where(b => b.BlockerUserId == viewerId && b.IsActive)
            .Select(b => b.BlockedUserId)
            .ToListAsync();

        var blockedMeIds = await _db.BlockedUsers.AsNoTracking()
            .Where(b => b.BlockedUserId == viewerId && b.IsActive)
            .Select(b => b.BlockerUserId)
            .ToListAsync();

        var result = new List<object>();

        foreach (var c in convs)
        {
            var isUser1 = c.User1Id == viewerId;
            var deletedAt = isUser1 ? c.DeletedByUser1At : c.DeletedByUser2At;
            var clearedAt = isUser1 ? c.ClearByUser1At : c.ClearByUser2At;
            var isPinned = isUser1 ? c.IsPinnedByUser1 : c.IsPinnedByUser2;
            var isMuted = isUser1 ? c.IsMutedByUser1 : c.IsMutedByUser2;

            // If user deleted the chat and no newer message was sent since deletion, do not display in list
            if (deletedAt.HasValue && (!c.LastMessageAt.HasValue || c.LastMessageAt.Value <= deletedAt.Value))
                continue;

            // Do not display conversations in active list if no message was ever sent
            if (!c.LastMessageAt.HasValue || string.IsNullOrWhiteSpace(c.LastMessageText))
                continue;

            var otherId = isUser1 ? c.User2Id : c.User1Id;
            usersMap.TryGetValue(otherId, out var otherUser);
            var otherName = otherUser?.Name ?? "Chef / User";
            var otherAvatar = otherUser?.ProfileImageUrl ?? "";
            var otherCity = otherUser?.City ?? "India";
            var recipesCount = recipes.GetValueOrDefault(otherId, 0);
            var isChef = recipesCount > 0;

            // Online if active within last 4 minutes
            var isOnline = otherUser?.LastActiveAt.HasValue == true &&
                           (now - otherUser.LastActiveAt.Value).TotalMinutes <= 4;

            // Calculate unread count for viewer (respecting cleared timestamp)
            var unreadCount = await _db.ChatMessages
                .AsNoTracking()
                .Where(m => m.ConversationId == c.Id &&
                            m.ReceiverId == viewerId &&
                            !m.IsRead &&
                            (!clearedAt.HasValue || m.CreatedAt > clearedAt.Value))
                .CountAsync();

            var displaySnippet = c.LastMessageText ?? "No messages yet";
            if (clearedAt.HasValue && c.LastMessageAt.HasValue && c.LastMessageAt.Value <= clearedAt.Value)
            {
                displaySnippet = "";
            }

            var isAccepted = isUser1 ? c.IsAcceptedByUser1 : c.IsAcceptedByUser2;
            var isPendingRequest = !isAccepted && c.LastMessageSenderId.HasValue && c.LastMessageSenderId.Value != viewerId;

            var lastMessageIsRead = false;
            if (c.LastMessageSenderId.HasValue && c.LastMessageSenderId.Value == viewerId)
            {
                lastMessageIsRead = await _db.ChatMessages
                    .AsNoTracking()
                    .Where(m => m.ConversationId == c.Id && m.SenderId == viewerId)
                    .OrderByDescending(m => m.CreatedAt)
                    .ThenByDescending(m => m.Id)
                    .Select(m => m.IsRead)
                    .FirstOrDefaultAsync();
            }

            result.Add(new
            {
                id = c.Id,
                otherUserId = otherId,
                otherUserName = otherName,
                otherUserAvatar = otherAvatar,
                otherUserCity = otherCity,
                otherUserRole = isChef ? "Chef" : "Home Cook",
                recipesCount,
                isChef,
                isOnline,
                lastSeenAt = otherUser?.LastActiveAt,
                lastMessage = displaySnippet,
                lastMessageType = c.LastMessageType ?? "text",
                lastMessageSenderId = c.LastMessageSenderId,
                lastMessageAt = c.LastMessageAt,
                lastMessageIsRead,
                isPinned,
                isMuted,
                isBlockedByMe = blockedByMeIds.Contains(otherId),
                hasBlockedMe = blockedMeIds.Contains(otherId),
                isPendingRequest,
                unreadCount
            });
        }

        // Sort: pinned first, then lastMessageAt descending
        var sorted = result
            .OrderByDescending(r => (bool)((dynamic)r).isPinned)
            .ThenByDescending(r => (DateTime?)((dynamic)r).lastMessageAt ?? DateTime.MinValue)
            .ToList();

        return Ok(sorted);
    }

    /// <summary>
    /// Returns detailed metadata for a specific conversation by ID.
    /// </summary>
    [HttpGet("conversations/{conversationId:int}")]
    public async Task<IActionResult> GetConversationById(int conversationId)
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0)
            return Unauthorized(new { message = "Please log in to view conversation." });

        var conv = await _db.ChatConversations.AsNoTracking().FirstOrDefaultAsync(c => c.Id == conversationId);
        if (conv == null || (conv.User1Id != viewerId && conv.User2Id != viewerId))
            return NotFound(new { message = "Conversation not found." });

        var isUser1 = conv.User1Id == viewerId;
        var otherId = isUser1 ? conv.User2Id : conv.User1Id;
        var otherUser = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == otherId);
        if (otherUser == null)
            return NotFound(new { message = "User not found." });

        var recipesCount = await _db.Recipes.AsNoTracking().CountAsync(r => r.UserId == otherId);
        var isChef = recipesCount > 0;
        var now = DateTime.UtcNow;
        var isOnline = otherUser.LastActiveAt.HasValue && (now - otherUser.LastActiveAt.Value).TotalMinutes <= 4;

        var isBlockedByMe = await _db.BlockedUsers.AsNoTracking()
            .AnyAsync(b => b.BlockerUserId == viewerId && b.BlockedUserId == otherId && b.IsActive);
        var hasBlockedMe = await _db.BlockedUsers.AsNoTracking()
            .AnyAsync(b => b.BlockerUserId == otherId && b.BlockedUserId == viewerId && b.IsActive);

        var isPinned = isUser1 ? conv.IsPinnedByUser1 : conv.IsPinnedByUser2;
        var isMuted = isUser1 ? conv.IsMutedByUser1 : conv.IsMutedByUser2;
        var isAccepted = isUser1 ? conv.IsAcceptedByUser1 : conv.IsAcceptedByUser2;
        var isPendingRequest = !isAccepted && conv.LastMessageSenderId.HasValue && conv.LastMessageSenderId.Value != viewerId;

        return Ok(new
        {
            id = conv.Id,
            otherUserId = otherId,
            otherUserName = otherUser.Name,
            otherUserAvatar = otherUser.ProfileImageUrl ?? "",
            otherUserCity = string.IsNullOrWhiteSpace(otherUser.City) ? "India" : otherUser.City,
            otherUserRole = isChef ? "Chef" : "Home Cook",
            recipesCount,
            isChef,
            isOnline,
            lastSeenAt = otherUser.LastActiveAt,
            isPinned,
            isMuted,
            isBlockedByMe,
            hasBlockedMe,
            isPendingRequest
        });
    }

    /// <summary>
    /// Returns all registered chefs and users for starting a new chat (+ button).
    /// </summary>
    [HttpGet("contacts")]
    public async Task<IActionResult> GetContacts([FromQuery] string? q)
    {
        var viewerId = ResolveUserId();
        var query = _db.Users.AsNoTracking().Where(u => u.Id != viewerId);

        if (!string.IsNullOrWhiteSpace(q))
        {
            var term = q.Trim().ToLower();
            query = query.Where(u => u.Name.ToLower().Contains(term) || u.Email.ToLower().Contains(term));
        }

        var users = await query.OrderBy(u => u.Name).ToListAsync();
        var allUserIds = users.Select(u => u.Id).ToList();

        var recipeCounts = await _db.Recipes.AsNoTracking()
            .Where(r => r.UserId.HasValue && allUserIds.Contains(r.UserId.Value))
            .GroupBy(r => r.UserId!.Value)
            .ToDictionaryAsync(g => g.Key, g => g.Count());

        // Blocked relationships
        var blockedByMeIds = viewerId > 0 
            ? await _db.BlockedUsers.AsNoTracking().Where(b => b.BlockerUserId == viewerId && b.IsActive).Select(b => b.BlockedUserId).ToListAsync()
            : new List<int>();

        var blockedMeIds = viewerId > 0 
            ? await _db.BlockedUsers.AsNoTracking().Where(b => b.BlockedUserId == viewerId && b.IsActive).Select(b => b.BlockerUserId).ToListAsync()
            : new List<int>();

        // Subscriptions: Which chefs has viewer subscribed to?
        var subscribedChefIds = viewerId > 0
            ? await _db.ChefSubscriptions.AsNoTracking()
                .Where(s => s.SubscriberUserId == viewerId)
                .Select(s => s.ChefUserId)
                .ToListAsync()
            : new List<int>();

        // Subscribers: Which users have subscribed to the viewer?
        var mySubscriberIds = viewerId > 0
            ? await _db.ChefSubscriptions.AsNoTracking()
                .Where(s => s.ChefUserId == viewerId)
                .Select(s => s.SubscriberUserId)
                .ToListAsync()
            : new List<int>();

        // Check if the viewer themselves is a Chef (has published recipes)
        var viewerRecipesCount = viewerId > 0
            ? await _db.Recipes.AsNoTracking().CountAsync(r => r.UserId == viewerId)
            : 0;
        var viewerIsChef = viewerRecipesCount > 0;

        var now = DateTime.UtcNow;

        var contacts = users
            .Where(u => !blockedMeIds.Contains(u.Id)) // Users who blocked viewer cannot be contacted
            .Select(u =>
            {
                var rCount = recipeCounts.GetValueOrDefault(u.Id, 0);
                var isOnline = u.LastActiveAt.HasValue && (now - u.LastActiveAt.Value).TotalMinutes <= 4;
                var isChef = rCount > 0;
                var isSubscribed = subscribedChefIds.Contains(u.Id);
                return new
                {
                    id = u.Id,
                    name = u.Name,
                    email = u.Email,
                    city = string.IsNullOrWhiteSpace(u.City) ? "India" : u.City,
                    profileImageUrl = u.ProfileImageUrl ?? "",
                    dietaryPreference = u.DietaryPreference ?? "No Preference",
                    recipesCount = rCount,
                    isChef = isChef, // Must have at least 1 active recipe to be a discoverable chef
                    isSubscribed = isSubscribed,
                    isOnline,
                    isBlockedByMe = blockedByMeIds.Contains(u.Id),
                    lastSeenAt = u.LastActiveAt
                };
            })
            // RULE:
            // 1) Chefs can chat with other Chefs freely (Chef-to-Chef networking & collaboration!)
            // 2) Users can chat with Chefs they have subscribed to
            // 3) Chefs can chat with users who subscribed to them
            .Where(c => c.isChef && c.recipesCount > 0 && (
                (viewerIsChef && c.isChef) || // Chef-to-Chef!
                subscribedChefIds.Contains(c.id) || // Subscribed to this chef
                mySubscriberIds.Contains(c.id) // Follower of this chef
            ))
            .ToList();

        return Ok(contacts);
    }

    public record StartChatRequest(int TargetUserId);

    /// <summary>
    /// Starts or retrieves an existing conversation with a target user.
    /// </summary>
    [HttpPost("start")]
    public async Task<IActionResult> StartConversation([FromBody] StartChatRequest request)
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0)
            return Unauthorized(new { message = "Please log in to start a chat." });

        if (request.TargetUserId <= 0 || request.TargetUserId == viewerId)
            return BadRequest(new { message = "Invalid target user." });

        var targetUser = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == request.TargetUserId);
        if (targetUser == null)
            return NotFound(new { message = "Target user not found." });

        var u1 = Math.Min(viewerId, request.TargetUserId);
        var u2 = Math.Max(viewerId, request.TargetUserId);

        var conv = await _db.ChatConversations.FirstOrDefaultAsync(c => c.User1Id == u1 && c.User2Id == u2);

        var now = DateTime.UtcNow;
        var isViewerUser1 = u1 == viewerId;
        if (conv == null)
        {
            conv = new ChatConversation
            {
                User1Id = u1,
                User2Id = u2,
                IsAcceptedByUser1 = isViewerUser1,
                IsAcceptedByUser2 = !isViewerUser1,
                CreatedAt = now,
                UpdatedAt = now
            };
            _db.ChatConversations.Add(conv);
            await _db.SaveChangesAsync();
        }
        else
        {
            // If the viewer had deleted it, revive it for the viewer
            if (conv.User1Id == viewerId)
            {
                conv.DeletedByUser1At = null;
                conv.IsAcceptedByUser1 = true;
            }
            else
            {
                conv.DeletedByUser2At = null;
                conv.IsAcceptedByUser2 = true;
            }
            await _db.SaveChangesAsync();
        }

        var recipesCount = await _db.Recipes.AsNoTracking().CountAsync(r => r.UserId == targetUser.Id);
        var isChef = recipesCount > 0;
        var isOnline = targetUser.LastActiveAt.HasValue && (DateTime.UtcNow - targetUser.LastActiveAt.Value).TotalMinutes <= 4;

        return Ok(new
        {
            conversationId = conv.Id,
            targetUserId = targetUser.Id,
            targetUserName = targetUser.Name,
            targetUserAvatar = targetUser.ProfileImageUrl ?? "",
            targetUserRole = isChef ? "Chef" : "Home Cook",
            isChef = isChef,
            isOnline = isOnline,
            recipesCount = recipesCount
        });
    }

    /// <summary>
    /// Loads messages for an active conversation and marks unread messages as read.
    /// </summary>
    [HttpGet("{conversationId:int}/messages")]
    public async Task<IActionResult> GetMessages(int conversationId)
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0)
            return Unauthorized(new { message = "Please log in to read messages." });

        var conv = await _db.ChatConversations.AsNoTracking().FirstOrDefaultAsync(c => c.Id == conversationId);
        if (conv == null || (conv.User1Id != viewerId && conv.User2Id != viewerId))
            return NotFound(new { message = "Conversation not found." });

        var isUser1 = conv.User1Id == viewerId;
        var clearedAt = isUser1 ? conv.ClearByUser1At : conv.ClearByUser2At;

        var messagesQuery = _db.ChatMessages
            .Where(m => m.ConversationId == conversationId);

        if (clearedAt.HasValue)
        {
            messagesQuery = messagesQuery.Where(m => m.CreatedAt > clearedAt.Value);
        }

        var messages = await messagesQuery
            .OrderBy(m => m.CreatedAt)
            .ToListAsync();

        // Mark unread messages sent to viewer as read
        var unreadMessages = messages.Where(m => m.ReceiverId == viewerId && !m.IsRead).ToList();
        if (unreadMessages.Count > 0)
        {
            var now = DateTime.UtcNow;
            foreach (var m in unreadMessages)
            {
                m.IsRead = true;
                m.ReadAt = now;
            }
            await _db.SaveChangesAsync();
        }

        var result = messages.Select(m => new
        {
            id = m.Id,
            conversationId = m.ConversationId,
            senderId = m.SenderId,
            receiverId = m.ReceiverId,
            isMe = m.SenderId == viewerId,
            messageText = m.MessageText,
            mediaUrl = m.MediaUrl ?? "",
            mediaType = m.MediaType ?? "text",
            isRead = m.IsRead,
            readAt = m.ReadAt,
            createdAt = m.CreatedAt
        });

        return Ok(result);
    }

    public class SendMessageForm
    {
        public string? MessageText { get; set; }
        public IFormFile? File { get; set; }
    }

    /// <summary>
    /// Sends a message (text or image/video attachment) into a conversation.
    /// Supports both multipart/form-data (for file attachments) and application/json.
    /// </summary>
    [HttpPost("{conversationId:int}/messages")]
    public async Task<IActionResult> SendMessage(int conversationId)
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0)
            return Unauthorized(new { message = "Please log in to send messages." });

        var conv = await _db.ChatConversations.FirstOrDefaultAsync(c => c.Id == conversationId);
        if (conv == null || (conv.User1Id != viewerId && conv.User2Id != viewerId))
            return NotFound(new { message = "Conversation not found." });

        var receiverId = conv.User1Id == viewerId ? conv.User2Id : conv.User1Id;
        var now = DateTime.UtcNow;

        string text = "";
        IFormFile? file = null;

        if (Request.HasFormContentType)
        {
            var form = await Request.ReadFormAsync();
            text = (form["MessageText"].ToString() ?? form["messageText"].ToString() ?? "").Trim();
            file = form.Files.GetFile("File") ?? form.Files.GetFile("file");
        }
        else
        {
            using var reader = new StreamReader(Request.Body);
            var bodyStr = await reader.ReadToEndAsync();
            if (!string.IsNullOrWhiteSpace(bodyStr))
            {
                try
                {
                    using var doc = System.Text.Json.JsonDocument.Parse(bodyStr);
                    if (doc.RootElement.TryGetProperty("messageText", out var p) ||
                        doc.RootElement.TryGetProperty("MessageText", out p) ||
                        doc.RootElement.TryGetProperty("content", out p) ||
                        doc.RootElement.TryGetProperty("Content", out p) ||
                        doc.RootElement.TryGetProperty("text", out p) ||
                        doc.RootElement.TryGetProperty("Text", out p))
                    {
                        text = p.GetString()?.Trim() ?? "";
                    }
                }
                catch { }
            }
        }

        string mediaUrl = "";
        string mediaType = "text";

        if (file != null && file.Length > 0)
        {
            try
            {
                var uploaded = await ChatMediaUploadService.SaveAsync(file, _env);
                mediaUrl = uploaded.url;
                mediaType = uploaded.mediaType;
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        if (string.IsNullOrWhiteSpace(text) && string.IsNullOrWhiteSpace(mediaUrl))
        {
            return BadRequest(new { message = "Cannot send an empty message." });
        }

        // Check 1: Harassment / Profanity Filter
        if (!string.IsNullOrWhiteSpace(text) && ProfanityFilter.ContainsAbuse(text, out var detectedWord))
        {
            return BadRequest(new
            {
                message = "Your message violates RasoiCraft Community Guidelines. Please keep culinary discussions polite and respectful.",
                code = "PROFANITY_DETECTED",
                detectedWord
            });
        }

        // Check 2: Block Status
        var isBlockedByOther = await _db.BlockedUsers.AsNoTracking()
            .AnyAsync(b => b.BlockerUserId == receiverId && b.BlockedUserId == viewerId && b.IsActive);
        if (isBlockedByOther)
        {
            return BadRequest(new
            {
                message = "You cannot reply to this conversation because the user has blocked you.",
                code = "BLOCKED_BY_RECIPIENT"
            });
        }

        var isBlockedByViewer = await _db.BlockedUsers.AsNoTracking()
            .AnyAsync(b => b.BlockerUserId == viewerId && b.BlockedUserId == receiverId && b.IsActive);
        if (isBlockedByViewer)
        {
            return BadRequest(new
            {
                message = "You have blocked this user. Please unblock them first to send messages.",
                code = "BLOCKED_BY_SENDER"
            });
        }

        var msg = new ChatMessage
        {
            ConversationId = conversationId,
            SenderId = viewerId,
            ReceiverId = receiverId,
            MessageText = text,
            MediaUrl = string.IsNullOrWhiteSpace(mediaUrl) ? null : mediaUrl,
            MediaType = mediaType,
            IsRead = false,
            CreatedAt = now
        };

        _db.ChatMessages.Add(msg);

        // Update conversation summary
        conv.LastMessageText = !string.IsNullOrWhiteSpace(text) ? text : (mediaType == "image" ? "📷 Photo" : "🎥 Video");
        conv.LastMessageType = mediaType;
        conv.LastMessageSenderId = viewerId;
        conv.LastMessageAt = now;
        conv.UpdatedAt = now;

        // Revive active thread for both parties if either had marked deleted
        conv.DeletedByUser1At = null;
        conv.DeletedByUser2At = null;

        // Sending a message automatically marks acceptance by sender
        if (conv.User1Id == viewerId) conv.IsAcceptedByUser1 = true;
        else conv.IsAcceptedByUser2 = true;

        await _db.SaveChangesAsync();

        return Ok(new
        {
            id = msg.Id,
            conversationId = msg.ConversationId,
            senderId = msg.SenderId,
            receiverId = msg.ReceiverId,
            isMe = true,
            messageText = msg.MessageText,
            mediaUrl = msg.MediaUrl ?? "",
            mediaType = msg.MediaType,
            isRead = false,
            createdAt = msg.CreatedAt
        });
    }

    /// <summary>
    /// Pins or unpins a conversation for the viewer.
    /// </summary>
    [HttpPut("{conversationId:int}/pin")]
    public async Task<IActionResult> TogglePin(int conversationId)
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0) return Unauthorized();

        var conv = await _db.ChatConversations.FirstOrDefaultAsync(c => c.Id == conversationId);
        if (conv == null || (conv.User1Id != viewerId && conv.User2Id != viewerId)) return NotFound();

        bool pinned;
        if (conv.User1Id == viewerId)
        {
            conv.IsPinnedByUser1 = !conv.IsPinnedByUser1;
            pinned = conv.IsPinnedByUser1;
        }
        else
        {
            conv.IsPinnedByUser2 = !conv.IsPinnedByUser2;
            pinned = conv.IsPinnedByUser2;
        }

        await _db.SaveChangesAsync();
        return Ok(new { isPinned = pinned });
    }

    /// <summary>
    /// Mutes or unmutes notification alerts for a conversation.
    /// </summary>
    [HttpPut("{conversationId:int}/mute")]
    public async Task<IActionResult> ToggleMute(int conversationId)
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0) return Unauthorized();

        var conv = await _db.ChatConversations.FirstOrDefaultAsync(c => c.Id == conversationId);
        if (conv == null || (conv.User1Id != viewerId && conv.User2Id != viewerId)) return NotFound();

        bool muted;
        if (conv.User1Id == viewerId)
        {
            conv.IsMutedByUser1 = !conv.IsMutedByUser1;
            muted = conv.IsMutedByUser1;
        }
        else
        {
            conv.IsMutedByUser2 = !conv.IsMutedByUser2;
            muted = conv.IsMutedByUser2;
        }

        await _db.SaveChangesAsync();
        return Ok(new { isMuted = muted });
    }

    /// <summary>
    /// Clears chat message history for the viewer only (keeps contact in conversation list).
    /// </summary>
    [HttpPost("{conversationId:int}/clear")]
    public async Task<IActionResult> ClearChat(int conversationId)
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0) return Unauthorized();

        var conv = await _db.ChatConversations.FirstOrDefaultAsync(c => c.Id == conversationId);
        if (conv == null || (conv.User1Id != viewerId && conv.User2Id != viewerId)) return NotFound();

        var now = DateTime.UtcNow;
        if (conv.User1Id == viewerId) conv.ClearByUser1At = now;
        else conv.ClearByUser2At = now;

        await _db.SaveChangesAsync();
        return Ok(new { success = true, message = "Chat cleared successfully." });
    }

    /// <summary>
    /// Deletes a conversation from the viewer's active list.
    /// </summary>
    [HttpDelete("{conversationId:int}")]
    public async Task<IActionResult> DeleteConversation(int conversationId)
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0) return Unauthorized();

        var conv = await _db.ChatConversations.FirstOrDefaultAsync(c => c.Id == conversationId);
        if (conv == null || (conv.User1Id != viewerId && conv.User2Id != viewerId)) return NotFound();

        var now = DateTime.UtcNow;
        if (conv.User1Id == viewerId) conv.DeletedByUser1At = now;
        else conv.DeletedByUser2At = now;

        await _db.SaveChangesAsync();
        return Ok(new { success = true, message = "Conversation deleted." });
    }

    /// <summary>
    /// Live heartbeat to keep presence online and return unread count for top bar bell/chat icon.
    /// </summary>
    [HttpPost("heartbeat")]
    public async Task<IActionResult> Heartbeat()
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0)
            return Ok(new { unreadCount = 0, isOnline = false });

        var now = DateTime.UtcNow;
        var viewer = await _db.Users.FirstOrDefaultAsync(u => u.Id == viewerId);
        if (viewer != null)
        {
            viewer.LastActiveAt = now;
            await _db.SaveChangesAsync();
        }

        // Count unread messages across conversations that are NOT muted by viewer
        var convs = await _db.ChatConversations
            .AsNoTracking()
            .Where(c => c.User1Id == viewerId || c.User2Id == viewerId)
            .ToListAsync();

        int unreadCount = 0;
        foreach (var c in convs)
        {
            var isUser1 = c.User1Id == viewerId;
            var isMuted = isUser1 ? c.IsMutedByUser1 : c.IsMutedByUser2;
            if (isMuted) continue;

            var clearedAt = isUser1 ? c.ClearByUser1At : c.ClearByUser2At;
            var deletedAt = isUser1 ? c.DeletedByUser1At : c.DeletedByUser2At;

            var cnt = await _db.ChatMessages
                .AsNoTracking()
                .Where(m => m.ConversationId == c.Id &&
                            m.ReceiverId == viewerId &&
                            !m.IsRead &&
                            (!clearedAt.HasValue || m.CreatedAt > clearedAt.Value) &&
                            (!deletedAt.HasValue || m.CreatedAt > deletedAt.Value))
                .CountAsync();

            unreadCount += cnt;
        }

        return Ok(new { unreadCount, isOnline = true });
    }

    /// <summary>
    /// Returns total unread count for top navbar.
    /// </summary>
    [HttpGet("unread-count")]
    public async Task<IActionResult> GetUnreadCount()
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0) return Ok(new { unreadCount = 0 });

        var convs = await _db.ChatConversations
            .AsNoTracking()
            .Where(c => c.User1Id == viewerId || c.User2Id == viewerId)
            .ToListAsync();

        int unreadCount = 0;
        foreach (var c in convs)
        {
            var isUser1 = c.User1Id == viewerId;
            var isMuted = isUser1 ? c.IsMutedByUser1 : c.IsMutedByUser2;
            if (isMuted) continue;

            var clearedAt = isUser1 ? c.ClearByUser1At : c.ClearByUser2At;
            var deletedAt = isUser1 ? c.DeletedByUser1At : c.DeletedByUser2At;

            var cnt = await _db.ChatMessages
                .AsNoTracking()
                .Where(m => m.ConversationId == c.Id &&
                            m.ReceiverId == viewerId &&
                            !m.IsRead &&
                            (!clearedAt.HasValue || m.CreatedAt > clearedAt.Value) &&
                            (!deletedAt.HasValue || m.CreatedAt > deletedAt.Value))
                .CountAsync();

            unreadCount += cnt;
        }

        return Ok(new { unreadCount });
    }

    /// <summary>
    /// Blocks a target user from contacting the viewer.
    /// </summary>
    [HttpPost("block/{targetUserId:int}")]
    public async Task<IActionResult> BlockUser(int targetUserId, [FromQuery] string? reason)
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0) return Unauthorized();
        if (targetUserId <= 0 || targetUserId == viewerId)
            return BadRequest(new { message = "Invalid target user." });

        var targetUser = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == targetUserId);
        if (targetUser == null)
            return NotFound(new { message = "User not found." });

        var existing = await _db.BlockedUsers
            .FirstOrDefaultAsync(b => b.BlockerUserId == viewerId && b.BlockedUserId == targetUserId);

        var now = DateTime.UtcNow;
        if (existing != null)
        {
            existing.IsActive = true;
            existing.UnblockedAt = null;
            existing.Reason = reason ?? existing.Reason ?? "Harassment or unwanted contact";
            existing.CreatedAt = now;
        }
        else
        {
            _db.BlockedUsers.Add(new BlockedUser
            {
                BlockerUserId = viewerId,
                BlockedUserId = targetUserId,
                Reason = reason ?? "Harassment or unwanted contact",
                IsActive = true,
                CreatedAt = now
            });
        }

        await _db.SaveChangesAsync();
        return Ok(new { success = true, isBlocked = true, targetUserId, message = $"You have blocked {targetUser.Name}." });
    }

    /// <summary>
    /// Unblocks a previously blocked user.
    /// </summary>
    [HttpPost("unblock/{targetUserId:int}")]
    public async Task<IActionResult> UnblockUser(int targetUserId)
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0) return Unauthorized();

        var blockedRecord = await _db.BlockedUsers
            .FirstOrDefaultAsync(b => b.BlockerUserId == viewerId && b.BlockedUserId == targetUserId && b.IsActive);

        if (blockedRecord != null)
        {
            blockedRecord.IsActive = false;
            blockedRecord.UnblockedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();
        }

        return Ok(new { success = true, isBlocked = false, targetUserId, message = "User unblocked successfully." });
    }

    /// <summary>
    /// Returns all users blocked by the viewer.
    /// </summary>
    [HttpGet("blocked-list")]
    public async Task<IActionResult> GetBlockedList()
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0) return Unauthorized();

        var records = await _db.BlockedUsers.AsNoTracking()
            .Where(b => b.BlockerUserId == viewerId && b.IsActive)
            .OrderByDescending(b => b.CreatedAt)
            .ToListAsync();

        var blockedIds = records.Select(b => b.BlockedUserId).ToList();
        var usersMap = await _db.Users.AsNoTracking()
            .Where(u => blockedIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id);

        var result = records.Select(b =>
        {
            usersMap.TryGetValue(b.BlockedUserId, out var u);
            return new
            {
                blockedUserId = b.BlockedUserId,
                name = u?.Name ?? "User",
                avatar = u?.ProfileImageUrl ?? "",
                city = u?.City ?? "India",
                role = "User",
                reason = b.Reason,
                blockedAt = b.CreatedAt
            };
        }).ToList();

        return Ok(result);
    }

    /// <summary>
    /// Returns the mutual block status between viewer and target user.
    /// </summary>
    [HttpGet("block-status/{targetUserId:int}")]
    public async Task<IActionResult> GetBlockStatus(int targetUserId)
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0) return Unauthorized();

        var isBlockedByMe = await _db.BlockedUsers.AsNoTracking()
            .AnyAsync(b => b.BlockerUserId == viewerId && b.BlockedUserId == targetUserId && b.IsActive);

        var hasBlockedMe = await _db.BlockedUsers.AsNoTracking()
            .AnyAsync(b => b.BlockerUserId == targetUserId && b.BlockedUserId == viewerId && b.IsActive);

        return Ok(new { isBlockedByMe, hasBlockedMe });
    }

    /// <summary>
    /// Accepts an incoming message request.
    /// </summary>
    [HttpPost("{conversationId:int}/accept")]
    public async Task<IActionResult> AcceptChatRequest(int conversationId)
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0) return Unauthorized();

        var conv = await _db.ChatConversations.FirstOrDefaultAsync(c => c.Id == conversationId);
        if (conv == null || (conv.User1Id != viewerId && conv.User2Id != viewerId))
            return NotFound(new { message = "Conversation not found." });

        if (conv.User1Id == viewerId) conv.IsAcceptedByUser1 = true;
        else conv.IsAcceptedByUser2 = true;

        conv.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return Ok(new { success = true, isAccepted = true, message = "Chat request accepted." });
    }

    /// <summary>
    /// Declines and dismisses an incoming message request without alerting sender.
    /// </summary>
    [HttpPost("{conversationId:int}/decline")]
    public async Task<IActionResult> DeclineChatRequest(int conversationId)
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0) return Unauthorized();

        var conv = await _db.ChatConversations.FirstOrDefaultAsync(c => c.Id == conversationId);
        if (conv == null || (conv.User1Id != viewerId && conv.User2Id != viewerId))
            return NotFound(new { message = "Conversation not found." });

        var now = DateTime.UtcNow;
        if (conv.User1Id == viewerId) conv.DeletedByUser1At = now;
        else conv.DeletedByUser2At = now;

        await _db.SaveChangesAsync();
        return Ok(new { success = true, isDeclined = true, message = "Chat request declined." });
    }

    /// <summary>
    /// Resets all chat messages and conversations (removes dummy/test chat history).
    /// </summary>
    [HttpPost("reset-dummy")]
    public async Task<IActionResult> ResetDummyChats()
    {
        try
        {
            await _db.Database.ExecuteSqlRawAsync("DELETE FROM ChatMessages; DELETE FROM ChatConversations;");
            return Ok(new { success = true, message = "All dummy chat records removed successfully." });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { success = false, message = ex.Message });
        }
    }
}
