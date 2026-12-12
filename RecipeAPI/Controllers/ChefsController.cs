using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RecipeAPI.Data;
using RecipeAPI.Interfaces;
using RecipeAPI.Models;
using RecipeAPI.Services;
using System.Security.Claims;
using System.Text.Json;

namespace RecipeAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ChefsController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly IRecipeService _recipes;

    public ChefsController(ApplicationDbContext db, IRecipeService recipes)
    {
        _db = db;
        _recipes = recipes;
    }

    private int ResolveViewerUserId()
    {
        var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!string.IsNullOrWhiteSpace(idStr) && int.TryParse(idStr, out var id) && id > 0)
            return id;

        if (Request.Headers.TryGetValue("X-User-Id", out var headerId) && int.TryParse(headerId, out var hid) && hid > 0)
            return hid;

        return 0;
    }

    /// <summary>
    /// Public endpoint: Returns a chef's channel profile, subscriber count, membership access state, and strictly ONLY recipes created by that chef.
    /// Works both when logged out and logged in.
    /// </summary>
    [HttpGet("{chefId:int}")]
    public async Task<IActionResult> GetChannel(int chefId)
    {
        var chef = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == chefId);
        if (chef == null) return NotFound(new { message = "Chef channel not found." });

        var allRecipes = await _recipes.GetAllAsync();
        var chefRecipes = allRecipes
            .Where(r => r.UserId == chefId)
            .OrderByDescending(r => r.CreatedAt)
            .ThenByDescending(r => r.Id)
            .ToList();

        var recipeIds = chefRecipes.Select(r => r.Id).ToList();

        var subscriberCount = await _db.ChefSubscriptions
            .CountAsync(s => s.ChefUserId == chefId);

        var recipeViews = recipeIds.Count > 0
            ? await _db.RecipeViews
                .AsNoTracking()
                .Where(v => recipeIds.Contains(v.RecipeId) && (v.ViewerUserId == null || v.ViewerUserId != chefId))
                .GroupBy(v => v.RecipeId)
                .Select(g => new { RecipeId = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.RecipeId, x => x.Count)
            : new Dictionary<int, int>();

        var totalViews = recipeViews.Values.Sum();

        var totalFavourites = recipeIds.Count > 0
            ? await _db.Favourites.CountAsync(f => recipeIds.Contains(f.RecipeId) && f.UserId != chefId)
            : 0;

        var viewerId = ResolveViewerUserId();
        var isSelf = viewerId > 0 && viewerId == chefId;
        var isSubscribed = viewerId > 0 && viewerId != chefId &&
            await _db.ChefSubscriptions.AnyAsync(s => s.SubscriberUserId == viewerId && s.ChefUserId == chefId);

        var now = DateTime.UtcNow;
        var activePasses = viewerId > 0
            ? await _db.MembershipPasses
                .AsNoTracking()
                .Where(p => p.BuyerUserId == viewerId && p.Status == "Active" && p.ExpiresAt > now)
                .ToListAsync()
            : new List<MembershipPass>();

        var isPaidMember = isSelf || activePasses.Any(p =>
            string.Equals(p.PassType, "Gold", StringComparison.OrdinalIgnoreCase) ||
            MonetizationService.ParseChefIds(p.TargetChefIdsJson).Contains(chefId));

        var memberPass = activePasses
            .Where(p => string.Equals(p.PassType, "Gold", StringComparison.OrdinalIgnoreCase) ||
                        MonetizationService.ParseChefIds(p.TargetChefIdsJson).Contains(chefId))
            .OrderByDescending(p => p.ExpiresAt)
            .FirstOrDefault();

        var mappedRecipes = chefRecipes.Select(r =>
        {
            var isExclusive = !string.Equals(r.AccessTier, "Free", StringComparison.OrdinalIgnoreCase) || r.IsVipOnly;
            var hasAccess = !isExclusive || isSelf || isPaidMember;
            return new
            {
                r.Id,
                r.Slug,
                r.Name,
                r.Category,
                r.Type,
                r.Section,
                r.ImageUrl,
                r.Gallery,
                r.PrepMinutes,
                r.Minutes,
                r.Servings,
                r.Difficulty,
                r.Calories,
                r.IsTrending,
                r.IsHealthy,
                r.IsVipOnly,
                r.AccessTier,
                r.HealthyStatus,
                r.CreatedAt,
                r.UserId,
                r.UserName,
                r.UserEmail,
                isExclusive,
                hasAccess
            };
        }).ToList();

        var exclusiveCount = mappedRecipes.Count(r => r.isExclusive);
        var freeCount = mappedRecipes.Count(r => !r.isExclusive);

        return Ok(new
        {
            id = chef.Id,
            name = chef.Name,
            city = chef.City,
            dietaryPreference = chef.DietaryPreference,
            profileImageUrl = chef.ProfileImageUrl,
            createdAt = chef.CreatedAt,
            recipesCount = chefRecipes.Count,
            subscriberCount,
            exclusiveRecipesCount = exclusiveCount,
            freeRecipesCount = freeCount,
            totalViews,
            totalFavourites,
            isSubscribed,
            isPaidMember,
            memberExpiresAt = memberPass?.ExpiresAt,
            isSelf,
            recipeViews,
            recipes = mappedRecipes
        });
    }

    /// <summary>
    /// Join a chef's channel membership for ₹49/month with rolling 30-day validity.
    /// Unlocks all exclusive recipes and grants member benefits.
    /// </summary>
    [HttpPost("{chefId:int}/join-membership")]
    public async Task<IActionResult> JoinMembership(int chefId)
    {
        var buyerId = ResolveViewerUserId();
        if (buyerId <= 0)
            return Unauthorized(new { message = "Please sign in to join channel membership." });

        if (buyerId == chefId)
            return BadRequest(new { message = "You cannot purchase membership for your own channel." });

        var chef = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == chefId);
        if (chef == null)
            return NotFound(new { message = "Chef channel not found." });

        var now = DateTime.UtcNow;
        const decimal amount = 49.00m;
        const decimal companyShare = 9.80m;
        const decimal creatorShare = 39.20m;
        const int durationDays = 30;

        var existingActive = await _db.MembershipPasses
            .Where(p => p.BuyerUserId == buyerId && p.Status == "Active" && p.ExpiresAt > now)
            .OrderByDescending(p => p.ExpiresAt)
            .ToListAsync();

        var existingChefPass = existingActive.FirstOrDefault(p =>
            MonetizationService.ParseChefIds(p.TargetChefIdsJson).Contains(chefId));

        var validTill = (existingChefPass != null && existingChefPass.ExpiresAt > now)
            ? existingChefPass.ExpiresAt.AddDays(durationDays)
            : now.AddDays(durationDays);

        var pass = new MembershipPass
        {
            BuyerUserId = buyerId,
            PassType = "ChefMembership",
            TargetChefIdsJson = JsonSerializer.Serialize(new List<int> { chefId }),
            TargetChefNames = chef.Name,
            DurationDays = durationDays,
            AmountPaid = amount,
            CompanyShare = companyShare,
            CreatorShare = creatorShare,
            PaymentMethod = "UPI",
            PaymentRef = $"RC-UPI-{now:yyyyMMddHHmmss}",
            PurchasedAt = now,
            ExpiresAt = validTill,
            Status = "Active"
        };

        _db.MembershipPasses.Add(pass);

        var alreadySubscribed = await _db.ChefSubscriptions.AnyAsync(s => s.SubscriberUserId == buyerId && s.ChefUserId == chefId);
        if (!alreadySubscribed)
        {
            _db.ChefSubscriptions.Add(new ChefSubscription
            {
                SubscriberUserId = buyerId,
                ChefUserId = chefId,
                CreatedAt = now
            });
        }

        _db.Notifications.Add(new Notification
        {
            UserId = buyerId,
            ChefUserId = chefId,
            RecipeId = 0,
            Title = $"👑 Joined {chef.Name}'s Channel Membership",
            Message = $"You now have full access to all exclusive subscriber recipes by {chef.Name} until {validTill.ToLocalTime():dd MMM yyyy, hh:mm tt}. Ref: {pass.PaymentRef}.",
            Link = $"#/chef/{chefId}",
            Type = "membership",
            IsRead = false,
            CreatedAt = now
        });

        // Also notify the Chef that they gained a new paying VIP member!
        var buyerUser = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == buyerId);
        var buyerName = !string.IsNullOrWhiteSpace(buyerUser?.Name) ? buyerUser.Name.Trim() : "A food lover";

        _db.Notifications.Add(new Notification
        {
            UserId = chefId,
            ChefUserId = buyerId,
            RecipeId = 0,
            Title = "👑 New VIP Channel Member!",
            Message = $"{buyerName} joined your Channel Membership (₹49/mo)! Check your community and subscriber ledger.",
            Link = "#/my-subscribers",
            Type = "new_member",
            IsRead = false,
            CreatedAt = now
        });

        await _db.SaveChangesAsync();

        var subscriberCount = await _db.ChefSubscriptions.CountAsync(s => s.ChefUserId == chefId);

        return Ok(new
        {
            message = $"Successfully joined {chef.Name}'s Channel Membership!",
            isPaidMember = true,
            isSubscribed = true,
            subscriberCount,
            expiresAt = validTill,
            passId = pass.Id
        });
    }

    /// <summary>
    /// Subscribe to a chef's channel (requires login).
    /// </summary>
    [HttpPost("{chefId:int}/subscribe")]
    public async Task<IActionResult> Subscribe(int chefId)
    {
        var subscriberId = ResolveViewerUserId();
        if (subscriberId <= 0)
            return Unauthorized(new { message = "Please log in to subscribe." });

        if (subscriberId == chefId)
            return BadRequest(new { message = "You cannot subscribe to your own chef channel." });

        var chefExists = await _db.Users.AnyAsync(u => u.Id == chefId);
        if (!chefExists)
            return NotFound(new { message = "Chef channel not found." });

        var exists = await _db.ChefSubscriptions
            .AnyAsync(s => s.SubscriberUserId == subscriberId && s.ChefUserId == chefId);

        if (!exists)
        {
            var now = DateTime.UtcNow;
            _db.ChefSubscriptions.Add(new ChefSubscription
            {
                SubscriberUserId = subscriberId,
                ChefUserId = chefId,
                CreatedAt = now
            });

            // Get subscriber user's name for a personalized, professional notification
            var subscriberUser = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == subscriberId);
            var subName = !string.IsNullOrWhiteSpace(subscriberUser?.Name) ? subscriberUser.Name.Trim() : "A food lover";

            _db.Notifications.Add(new Notification
            {
                UserId = chefId,
                ChefUserId = subscriberId,
                RecipeId = 0,
                Title = "🎉 New Channel Subscriber!",
                Message = $"{subName} has subscribed to your kitchen channel! Check your community telemetry and followers.",
                Link = "#/my-subscribers",
                Type = "new_subscriber",
                IsRead = false,
                CreatedAt = now
            });

            await _db.SaveChangesAsync();
        }

        var subscriberCount = await _db.ChefSubscriptions.CountAsync(s => s.ChefUserId == chefId);
        return Ok(new { isSubscribed = true, subscriberCount });
    }

    /// <summary>
    /// Unsubscribe from a chef's channel (requires login).
    /// </summary>
    [HttpDelete("{chefId:int}/subscribe")]
    public async Task<IActionResult> Unsubscribe(int chefId)
    {
        var subscriberId = ResolveViewerUserId();
        if (subscriberId <= 0)
            return Unauthorized(new { message = "Please log in first." });

        var sub = await _db.ChefSubscriptions
            .FirstOrDefaultAsync(s => s.SubscriberUserId == subscriberId && s.ChefUserId == chefId);

        if (sub != null)
        {
            _db.ChefSubscriptions.Remove(sub);
            await _db.SaveChangesAsync();
        }

        var subscriberCount = await _db.ChefSubscriptions.CountAsync(s => s.ChefUserId == chefId);
        return Ok(new { isSubscribed = false, subscriberCount });
    }

    /// <summary>
    /// Returns all chefs the logged-in user subscribes to and the newest recipes added by them.
    /// </summary>
    [HttpGet("subscriptions")]
    public async Task<IActionResult> GetSubscriptions()
    {
        var subscriberId = ResolveViewerUserId();
        if (subscriberId <= 0)
            return Unauthorized(new { message = "Please log in first." });

        var subs = await _db.ChefSubscriptions
            .AsNoTracking()
            .Where(s => s.SubscriberUserId == subscriberId)
            .OrderByDescending(s => s.CreatedAt)
            .ToListAsync();

        var now = DateTime.UtcNow;
        var allMyPasses = await _db.MembershipPasses
            .Where(p => p.BuyerUserId == subscriberId)
            .OrderByDescending(p => p.PurchasedAt)
            .ToListAsync();

        bool dirtyPasses = false;
        foreach (var p in allMyPasses.Where(p => p.Status == "Active" && p.ExpiresAt <= now))
        {
            p.Status = "Expired";
            dirtyPasses = true;
        }
        if (dirtyPasses) await _db.SaveChangesAsync();

        var activePasses = allMyPasses
            .Where(p => p.Status == "Active" && p.ExpiresAt > now)
            .ToList();

        var subscriptionHistory = allMyPasses.Select(p =>
        {
            var isExp = p.ExpiresAt <= now || string.Equals(p.Status, "Expired", StringComparison.OrdinalIgnoreCase);
            var dLeft = Math.Max(0, (int)Math.Ceiling((p.ExpiresAt - now).TotalDays));
            var hLeft = Math.Max(0, (int)Math.Ceiling((p.ExpiresAt - now).TotalHours));
            return new
            {
                p.Id,
                p.PassType,
                chefIds = MonetizationService.ParseChefIds(p.TargetChefIdsJson),
                p.TargetChefNames,
                p.DurationDays,
                p.AmountPaid,
                p.PaymentMethod,
                p.PaymentRef,
                p.PurchasedAt,
                p.ExpiresAt,
                status = isExp ? "Expired" : "Active",
                daysLeft = dLeft,
                hoursLeft = hLeft,
                isExpiringSoon = !isExp && hLeft <= 72
            };
        }).ToList();

        var passChefIds = new HashSet<int>();
        foreach (var p in activePasses)
        {
            if (!string.Equals(p.PassType, "Gold", StringComparison.OrdinalIgnoreCase))
            {
                foreach (var cid in MonetizationService.ParseChefIds(p.TargetChefIdsJson))
                {
                    passChefIds.Add(cid);
                }
            }
        }

        var chefIdSet = new HashSet<int>(subs.Select(s => s.ChefUserId));
        foreach (var cid in passChefIds)
        {
            chefIdSet.Add(cid);
        }

        var chefIds = chefIdSet.ToList();
        if (chefIds.Count == 0)
        {
            return Ok(new { chefs = Array.Empty<object>(), recipes = Array.Empty<object>(), subscriptionHistory });
        }

        var users = await _db.Users
            .AsNoTracking()
            .Where(u => chefIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id);

        var subCounts = await _db.ChefSubscriptions
            .AsNoTracking()
            .Where(s => chefIds.Contains(s.ChefUserId))
            .GroupBy(s => s.ChefUserId)
            .Select(g => new { ChefId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.ChefId, x => x.Count);

        var allRecipes = await _recipes.GetAllAsync();
        var rawFeedRecipes = allRecipes
            .Where(r => r.UserId.HasValue && chefIds.Contains(r.UserId.Value))
            .OrderByDescending(r => r.CreatedAt)
            .ThenByDescending(r => r.Id)
            .ToList();

        var recipeCountsByChef = rawFeedRecipes
            .Where(r => r.UserId.HasValue)
            .GroupBy(r => r.UserId!.Value)
            .ToDictionary(g => g.Key, g => g.Count());

        var chefsList = chefIds
            .Where(id => users.ContainsKey(id))
            .Select(id =>
            {
                var u = users[id];
                var sub = subs.FirstOrDefault(s => s.ChefUserId == id);
                var chefPass = activePasses.FirstOrDefault(p =>
                    string.Equals(p.PassType, "Gold", StringComparison.OrdinalIgnoreCase) ||
                    MonetizationService.ParseChefIds(p.TargetChefIdsJson).Contains(id));

                var isPaidMember = chefPass != null;
                var membershipTier = isPaidMember
                    ? (string.Equals(chefPass!.PassType, "Gold", StringComparison.OrdinalIgnoreCase) ? "Gold Pass" : "VIP Pass")
                    : "Free Follower";

                return new
                {
                    id = u.Id,
                    name = u.Name,
                    city = u.City,
                    dietaryPreference = u.DietaryPreference,
                    profileImageUrl = u.ProfileImageUrl,
                    subscribedAt = sub?.CreatedAt ?? chefPass?.PurchasedAt ?? now,
                    subscriberCount = subCounts.GetValueOrDefault(u.Id, 0),
                    recipesCount = recipeCountsByChef.GetValueOrDefault(u.Id, 0),
                    isPaidMember,
                    membershipTier,
                    membershipExpiresAt = chefPass?.ExpiresAt
                };
            })
            .OrderByDescending(c => c.isPaidMember)
            .ThenBy(c => c.name)
            .ToList();

        var feedRecipes = rawFeedRecipes.Select(r =>
        {
            var authorId = r.UserId ?? 0;
            var chefPass = activePasses.FirstOrDefault(p =>
                string.Equals(p.PassType, "Gold", StringComparison.OrdinalIgnoreCase) ||
                MonetizationService.ParseChefIds(p.TargetChefIdsJson).Contains(authorId));

            var isExclusive = !string.Equals(r.AccessTier, "Free", StringComparison.OrdinalIgnoreCase) || r.IsVipOnly;
            var hasAccess = !isExclusive || (authorId == subscriberId) || (chefPass != null);

            return new
            {
                r.Id,
                r.Slug,
                r.Name,
                r.Category,
                r.Type,
                r.Section,
                r.ImageUrl,
                r.Gallery,
                r.PrepMinutes,
                r.Minutes,
                r.Servings,
                r.Difficulty,
                r.Calories,
                r.Protein,
                r.Fat,
                r.Carbs,
                r.IsTrending,
                r.IsHealthy,
                r.IsVipOnly,
                r.AccessTier,
                r.UserId,
                r.UserName,
                r.CreatedAt,
                isExclusive,
                hasAccess,
                isPaidMember = chefPass != null,
                memberExpiresAt = chefPass?.ExpiresAt
            };
        }).ToList();

        return Ok(new { chefs = chefsList, recipes = feedRecipes, subscriptionHistory });
    }

    /// <summary>
    /// Returns all subscribers and channel members for the logged-in chef with full profile info.
    /// </summary>
    [HttpGet("my-subscribers")]
    public async Task<IActionResult> GetMySubscribers()
    {
        var chefId = ResolveViewerUserId();
        if (chefId <= 0)
            return Unauthorized(new { message = "Please log in first." });

        var now = DateTime.UtcNow;

        var subs = await _db.ChefSubscriptions
            .AsNoTracking()
            .Where(s => s.ChefUserId == chefId)
            .OrderByDescending(s => s.CreatedAt)
            .ToListAsync();

        var paidPasses = await _db.MembershipPasses
            .AsNoTracking()
            .Where(p => p.Status == "Active" && p.ExpiresAt > now)
            .ToListAsync();

        var memberPassesByBuyer = paidPasses
            .Where(p => MonetizationService.ParseChefIds(p.TargetChefIdsJson).Contains(chefId) ||
                        string.Equals(p.PassType, "Gold", StringComparison.OrdinalIgnoreCase))
            .GroupBy(p => p.BuyerUserId)
            .ToDictionary(g => g.Key, g => g.OrderByDescending(p => p.ExpiresAt).First());

        var subscriberUserIds = subs.Select(s => s.SubscriberUserId)
            .Union(memberPassesByBuyer.Keys)
            .Distinct()
            .ToList();

        if (subscriberUserIds.Count == 0)
        {
            return Ok(new
            {
                chefId,
                subscribersCount = 0,
                paidMembersCount = 0,
                freeSubscribersCount = 0,
                subscribers = Array.Empty<object>()
            });
        }

        var users = await _db.Users
            .AsNoTracking()
            .Where(u => subscriberUserIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id);

        var allRecipes = await _recipes.GetAllAsync();
        var recipeCountsByUser = allRecipes
            .Where(r => r.UserId.HasValue)
            .GroupBy(r => r.UserId!.Value)
            .ToDictionary(g => g.Key, g => g.Count());

        var list = subscriberUserIds
            .Where(id => users.ContainsKey(id))
            .Select(id =>
            {
                var u = users[id];
                var subRecord = subs.FirstOrDefault(s => s.SubscriberUserId == id);
                var hasPaidPass = memberPassesByBuyer.TryGetValue(id, out var pass);
                return new
                {
                    id = u.Id,
                    name = u.Name,
                    email = u.Email,
                    city = string.IsNullOrWhiteSpace(u.City) ? "India" : u.City,
                    dietaryPreference = string.IsNullOrWhiteSpace(u.DietaryPreference) ? "No Preference" : u.DietaryPreference,
                    profileImageUrl = u.ProfileImageUrl,
                    subscribedAt = subRecord != null ? subRecord.CreatedAt : (pass != null ? pass.PurchasedAt : now),
                    isPaidMember = hasPaidPass,
                    membershipPlan = hasPaidPass ? (string.Equals(pass?.PassType, "Gold", StringComparison.OrdinalIgnoreCase) ? "Gold Pass Member" : "Channel VIP Member") : "Free Subscriber",
                    membershipExpiresAt = hasPaidPass ? pass?.ExpiresAt : null,
                    recipesCount = recipeCountsByUser.GetValueOrDefault(id, 0)
                };
            })
            .OrderByDescending(s => s.isPaidMember)
            .ThenByDescending(s => s.subscribedAt)
            .ToList();

        return Ok(new
        {
            chefId,
            subscribersCount = list.Count,
            paidMembersCount = list.Count(s => s.isPaidMember),
            freeSubscribersCount = list.Count(s => !s.isPaidMember),
            subscribers = list
        });
    }
}

