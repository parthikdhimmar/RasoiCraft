using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RecipeAPI.Data;
using RecipeAPI.Models;
using RecipeAPI.Services;
using System.Security.Claims;

namespace RecipeAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class StatusController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly IWebHostEnvironment _env;

    public StatusController(ApplicationDbContext db, IWebHostEnvironment env)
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
    /// Chef uploads a new 24-hour kitchen status (photo or short video + caption + optional recipe link).
    /// </summary>
    [HttpPost]
    public async Task<IActionResult> CreateStatus([FromForm] IFormFile? file, [FromForm] string? caption, [FromForm] int? recipeId)
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0)
            return Unauthorized(new { message = "Please log in to publish a status." });

        if (file == null || file.Length == 0)
            return BadRequest(new { message = "Please select an image or short cooking video to attach." });

        // Verify that the creator has at least 1 published recipe (Chef privilege)
        var recipeCount = await _db.Recipes.AsNoTracking().CountAsync(r => r.UserId == viewerId);
        if (recipeCount <= 0)
            return StatusCode(403, new { message = "Only verified chefs with at least 1 recipe can publish kitchen stories." });

        // Save media using ChatMediaUploadService
        string mediaUrl;
        string mediaType;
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

        // Verify linked recipe if provided
        Recipe? linkedRecipe = null;
        if (recipeId.HasValue && recipeId.Value > 0)
        {
            linkedRecipe = await _db.Recipes.AsNoTracking().FirstOrDefaultAsync(r => r.Id == recipeId.Value && r.UserId == viewerId);
        }

        var now = DateTime.UtcNow;
        var status = new ChefStatus
        {
            ChefUserId = viewerId,
            MediaUrl = mediaUrl,
            MediaType = mediaType,
            Caption = (caption ?? "").Trim(),
            RecipeId = linkedRecipe?.Id,
            CreatedAt = now,
            ExpiresAt = now.AddHours(24),
            IsDeleted = false
        };

        _db.ChefStatuses.Add(status);
        await _db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetMyStatuses), new { id = status.Id }, new
        {
            ok = true,
            success = true,
            statusId = status.Id,
            id = status.Id,
            chefUserId = status.ChefUserId,
            mediaUrl = status.MediaUrl,
            mediaType = status.MediaType,
            caption = status.Caption,
            recipeId = status.RecipeId,
            recipeTitle = linkedRecipe?.Name,
            createdAt = status.CreatedAt,
            expiresAt = status.ExpiresAt,
            viewsCount = 0
        });
    }

    /// <summary>
    /// Returns active 24-hour kitchen stories grouped by Chef.
    /// </summary>
    [HttpGet("feed")]
    public async Task<IActionResult> GetFeed()
    {
        var viewerId = ResolveUserId();
        var now = DateTime.UtcNow;

        var activeStatuses = await _db.ChefStatuses
            .AsNoTracking()
            .Include(s => s.Recipe)
            .Where(s => !s.IsDeleted && s.ExpiresAt > now)
            .OrderBy(s => s.CreatedAt)
            .ToListAsync();

        if (activeStatuses.Count == 0)
            return Ok(new List<object>());

        var chefIds = activeStatuses.Select(s => s.ChefUserId).Distinct().ToList();

        var chefsMap = await _db.Users
            .AsNoTracking()
            .Where(u => chefIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id);

        var recipesMap = await _db.Recipes
            .AsNoTracking()
            .Where(r => r.UserId.HasValue && chefIds.Contains(r.UserId.Value))
            .GroupBy(r => r.UserId!.Value)
            .ToDictionaryAsync(g => g.Key, g => g.Count());

        var viewedStatusIds = new HashSet<int>();
        if (viewerId > 0)
        {
            var views = await _db.ChefStatusViews
                .AsNoTracking()
                .Where(v => v.ViewerUserId == viewerId)
                .Select(v => v.StatusId)
                .ToListAsync();
            viewedStatusIds = new HashSet<int>(views);
        }

        var blockedByMeIds = new HashSet<int>();
        if (viewerId > 0)
        {
            var blocked = await _db.BlockedUsers
                .AsNoTracking()
                .Where(b => b.BlockerUserId == viewerId && b.IsActive)
                .Select(b => b.BlockedUserId)
                .ToListAsync();
            blockedByMeIds = new HashSet<int>(blocked);
        }

        var result = new List<object>();

        var grouped = activeStatuses.GroupBy(s => s.ChefUserId);
        foreach (var group in grouped)
        {
            var chefId = group.Key;
            if (blockedByMeIds.Contains(chefId))
                continue;

            chefsMap.TryGetValue(chefId, out var chefUser);
            if (chefUser == null)
                continue;

            // Business rule: Chef must have at least 1 active recipe
            var rCount = recipesMap.GetValueOrDefault(chefId, 0);
            if (rCount <= 0)
                continue;

            var isOnline = chefUser.LastActiveAt.HasValue && (now - chefUser.LastActiveAt.Value).TotalMinutes <= 4;
            var isMySelf = chefId == viewerId;
            if (isMySelf)
                continue; // Own stories are displayed in "My Kitchen Story", not in other chefs' Recent Updates

            var items = group.Select(s => new
            {
                id = s.Id,
                mediaUrl = s.MediaUrl,
                mediaType = s.MediaType,
                caption = s.Caption,
                recipeId = s.RecipeId,
                recipeTitle = s.Recipe?.Name,
                createdAt = s.CreatedAt,
                expiresAt = s.ExpiresAt,
                isViewed = viewedStatusIds.Contains(s.Id)
            }).ToList();

            var hasUnseen = !isMySelf && items.Any(i => !i.isViewed);
            var latestAt = items.Max(i => i.createdAt);

            result.Add(new
            {
                chefId,
                chefName = chefUser.Name,
                chefAvatar = chefUser.ProfileImageUrl ?? "",
                chefCity = string.IsNullOrWhiteSpace(chefUser.City) ? "India" : chefUser.City,
                chefRole = "Chef",
                recipesCount = rCount,
                isOnline,
                isMySelf,
                hasUnseen,
                latestStatusAt = latestAt,
                statusesCount = items.Count,
                statuses = items
            });
        }

        // Sort: Unseen stories first, then newest status
        var sorted = result
            .OrderByDescending(x => (bool)((dynamic)x).hasUnseen)
            .ThenByDescending(x => (DateTime)((dynamic)x).latestStatusAt)
            .ToList();

        return Ok(sorted);
    }

    /// <summary>
    /// Returns the logged-in chef's active stories with viewer counts.
    /// </summary>
    [HttpGet("my")]
    public async Task<IActionResult> GetMyStatuses()
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0)
            return Unauthorized(new { message = "Please log in." });

        var rCount = await _db.Recipes.AsNoTracking().CountAsync(r => r.UserId == viewerId);
        var isChef = rCount > 0;

        var now = DateTime.UtcNow;
        var myStatuses = await _db.ChefStatuses
            .AsNoTracking()
            .Include(s => s.Recipe)
            .Include(s => s.Views)
            .Where(s => s.ChefUserId == viewerId && !s.IsDeleted && s.ExpiresAt > now)
            .OrderByDescending(s => s.CreatedAt)
            .ToListAsync();

        var items = myStatuses.Select(s => new
        {
            id = s.Id,
            mediaUrl = s.MediaUrl,
            mediaType = s.MediaType,
            caption = s.Caption,
            recipeId = s.RecipeId,
            recipeTitle = s.Recipe?.Name,
            createdAt = s.CreatedAt,
            expiresAt = s.ExpiresAt,
            viewsCount = s.Views.Count
        }).ToList();

        return Ok(new
        {
            isChef,
            recipesCount = rCount,
            activeCount = items.Count,
            statuses = items
        });
    }

    /// <summary>
    /// Returns list of users who viewed a specific story (only accessible by creator).
    /// </summary>
    [HttpGet("{statusId:int}/viewers")]
    public async Task<IActionResult> GetStatusViewers(int statusId)
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0)
            return Unauthorized(new { message = "Please log in." });

        var status = await _db.ChefStatuses.AsNoTracking().FirstOrDefaultAsync(s => s.Id == statusId);
        if (status == null || status.IsDeleted)
            return NotFound(new { message = "Status not found." });

        if (status.ChefUserId != viewerId)
            return Forbid();

        var views = await _db.ChefStatusViews
            .AsNoTracking()
            .Include(v => v.ViewerUser)
            .Where(v => v.StatusId == statusId)
            .OrderByDescending(v => v.ViewedAt)
            .ToListAsync();

        var viewers = views.Select(v => new
        {
            userId = v.ViewerUserId,
            userName = v.ViewerUser?.Name ?? "Food Lover",
            userAvatar = v.ViewerUser?.ProfileImageUrl ?? "",
            userCity = string.IsNullOrWhiteSpace(v.ViewerUser?.City) ? "India" : v.ViewerUser.City,
            viewedAt = v.ViewedAt
        }).ToList();

        return Ok(new
        {
            statusId,
            totalViews = viewers.Count,
            viewers
        });
    }

    /// <summary>
    /// Marks a status as viewed by the logged-in user.
    /// </summary>
    [HttpPost("{statusId:int}/view")]
    public async Task<IActionResult> MarkViewed(int statusId)
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0)
            return Ok(new { success = false, message = "Anonymous view not recorded." });

        var status = await _db.ChefStatuses.FirstOrDefaultAsync(s => s.Id == statusId && !s.IsDeleted);
        if (status == null)
            return NotFound(new { message = "Status not found." });

        // Don't record view if the creator is viewing their own story
        if (status.ChefUserId == viewerId)
            return Ok(new { success = true, isSelf = true });

        var alreadyViewed = await _db.ChefStatusViews.AnyAsync(v => v.StatusId == statusId && v.ViewerUserId == viewerId);
        if (!alreadyViewed)
        {
            _db.ChefStatusViews.Add(new ChefStatusView
            {
                StatusId = statusId,
                ViewerUserId = viewerId,
                ViewedAt = DateTime.UtcNow
            });
            await _db.SaveChangesAsync();
        }

        return Ok(new { success = true });
    }

    /// <summary>
    /// Deletes a status immediately before its 24-hour expiration.
    /// </summary>
    [HttpDelete("{statusId:int}")]
    public async Task<IActionResult> DeleteStatus(int statusId)
    {
        var viewerId = ResolveUserId();
        if (viewerId <= 0)
            return Unauthorized(new { message = "Please log in." });

        var status = await _db.ChefStatuses.FirstOrDefaultAsync(s => s.Id == statusId);
        if (status == null)
            return NotFound(new { message = "Status not found." });

        if (status.ChefUserId != viewerId)
            return Forbid();

        status.IsDeleted = true;
        await _db.SaveChangesAsync();

        return Ok(new { success = true, message = "Status removed." });
    }
}
