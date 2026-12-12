using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RecipeAPI.Data;
using RecipeAPI.DTOs;
using RecipeAPI.Helpers;
using RecipeAPI.Interfaces;
using RecipeAPI.Models;
using RecipeAPI.Services;
using System.Security.Claims;
using System.Text.Json;

namespace RecipeAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class RecipesController : ControllerBase
{
    private readonly IRecipeService _service;
    private readonly ApplicationDbContext _db;

    public RecipesController(IRecipeService service, ApplicationDbContext db)
    {
        _service = service;
        _db = db;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll() => Ok(await _service.GetAllAsync());

    [HttpGet("{idOrSlug}")]
    public async Task<IActionResult> Get(string idOrSlug)
    {
        var recipe = await _service.GetBySlugAsync(idOrSlug);
        return recipe == null ? NotFound() : Ok(recipe);
    }

    [HttpPost]
    [Authorize]
    public async Task<IActionResult> Add(RecipeDto dto)
    {
        ApplyLoggedInUser(dto);
        if (!RecipeCatalog.IsValid(dto.Type, dto.Category, dto.Section))
            return BadRequest(new { message = "Choose a valid category and section." });
        var created = await _service.AddAsync(dto);
        await DispatchRecipeNotificationsAsync(created);
        return Ok(created);
    }

    [HttpPost("upload")]
    [Authorize]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> AddWithImage([FromForm] RecipeImageUploadRequest request, IWebHostEnvironment environment)
    {
        if (request.ImageFile == null) return BadRequest(new { message = "Please select at least one recipe image." });
        request.Category = ResolveCategory(request);
        if (!RecipeCatalog.IsValid(request.Type, request.Category, request.Section))
            return BadRequest(new { message = "Choose a valid category and section." });
        var urls = await SaveRecipeImages(request, environment);
        var dto = request.ToDto(urls[0], urls.Skip(1).ToList());
        ApplyLoggedInUser(dto);
        var created = await _service.AddAsync(dto);
        await DispatchRecipeNotificationsAsync(created);
        return Ok(created);
    }

    [HttpPut("{idOrSlug}")]
    [Authorize]
    public async Task<IActionResult> Update(string idOrSlug, RecipeDto dto)
    {
        var ownerCheck = await EnsureOwner(idOrSlug);
        if (ownerCheck != null) return ownerCheck;
        ApplyLoggedInUser(dto);
        if (!RecipeCatalog.IsValid(dto.Type, dto.Category, dto.Section))
            return BadRequest(new { message = "Choose a valid category and section." });
        return Ok(await _service.UpdateAsync(idOrSlug, dto));
    }

    [HttpPut("{idOrSlug}/upload")]
    [Authorize]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> UpdateWithImage(string idOrSlug, [FromForm] RecipeImageUploadRequest request, IWebHostEnvironment environment)
    {
        var ownerCheck = await EnsureOwner(idOrSlug);
        if (ownerCheck != null) return ownerCheck;
        var existing = await _service.GetBySlugAsync(idOrSlug);
        if (existing == null) return NotFound();
        request.Category = ResolveCategory(request);
        if (!RecipeCatalog.IsValid(request.Type, request.Category, request.Section))
            return BadRequest(new { message = "Choose a valid category and section." });

        string imageUrl = existing.ImageUrl;
        List<string> gallery = existing.Gallery ?? new List<string>();

        if (request.ReplaceImages == true)
        {
            var savedNewFiles = new Queue<string>(await SaveRecipeImages(request, environment));
            var resolvedImages = new List<string>();

            if (!string.IsNullOrWhiteSpace(request.ExistingImagesJson))
            {
                try
                {
                    var slotList = System.Text.Json.JsonSerializer.Deserialize<List<string>>(request.ExistingImagesJson);
                    if (slotList != null)
                    {
                        foreach (var slot in slotList)
                        {
                            if (string.Equals(slot, "__FILE__", StringComparison.OrdinalIgnoreCase) && savedNewFiles.Count > 0)
                            {
                                resolvedImages.Add(savedNewFiles.Dequeue());
                            }
                            else if (!string.IsNullOrWhiteSpace(slot) && !string.Equals(slot, "__FILE__", StringComparison.OrdinalIgnoreCase))
                            {
                                resolvedImages.Add(slot);
                            }
                        }
                    }
                }
                catch { }
            }

            while (savedNewFiles.Count > 0)
            {
                resolvedImages.Add(savedNewFiles.Dequeue());
            }

            if (resolvedImages.Count == 0)
            {
                return BadRequest(new { message = "Please provide at least one recipe image." });
            }

            imageUrl = resolvedImages[0];
            gallery = resolvedImages.Skip(1).ToList();
        }
        else if (request.ImageFile != null || (request.GalleryFiles != null && request.GalleryFiles.Count > 0))
        {
            var saved = await SaveRecipeImages(request, environment);
            if (saved.Count > 0)
            {
                imageUrl = saved[0];
                gallery = saved.Skip(1).ToList();
            }
        }

        var dto = request.ToDto(imageUrl, gallery);
        ApplyLoggedInUser(dto);
        return Ok(await _service.UpdateAsync(idOrSlug, dto));
    }

    [HttpDelete("{idOrSlug}")]
    public async Task<IActionResult> Delete(string idOrSlug, [FromServices] RecipeAPI.Data.ApplicationDbContext db)
    {
        var existing = await _service.GetBySlugAsync(idOrSlug);
        if (existing == null)
            return NotFound(new { message = "Recipe not found." });

        var views = db.RecipeViews.Where(v => v.RecipeId == existing.Id).ToList();
        if (views.Count > 0) db.RecipeViews.RemoveRange(views);
        var likes = db.RecipeLikes.Where(l => l.RecipeId == existing.Id).ToList();
        if (likes.Count > 0) db.RecipeLikes.RemoveRange(likes);
        var favs = db.Favourites.Where(f => f.RecipeId == existing.Id).ToList();
        if (favs.Count > 0) db.Favourites.RemoveRange(favs);
        var reviews = db.Reviews.Where(r => r.RecipeId == existing.Id).ToList();
        if (reviews.Count > 0) db.Reviews.RemoveRange(reviews);
        var mealPlans = db.MealPlans.Where(m => m.RecipeId == existing.Id).ToList();
        if (mealPlans.Count > 0) db.MealPlans.RemoveRange(mealPlans);
        await db.SaveChangesAsync();

        return await _service.DeleteAsync(idOrSlug) ? NoContent() : NotFound(new { message = "Recipe not found." });
    }

    [HttpPatch("{id:int}/flags")]
    public async Task<IActionResult> UpdateFlags(
        int id,
        [FromBody] RecipeFlagsUpdateDto dto,
        [FromServices] RecipeAPI.Data.ApplicationDbContext db)
    {
        var recipe = db.Recipes.FirstOrDefault(r => r.Id == id);
        if (recipe == null)
            return NotFound(new { message = "Recipe not found." });

        if (dto.IsTrending.HasValue) recipe.IsTrending = dto.IsTrending.Value;
        if (dto.IsHealthy.HasValue) recipe.IsHealthy = dto.IsHealthy.Value;
        if (dto.IsNewPick.HasValue) recipe.IsNewPick = dto.IsNewPick.Value;
        if (!string.IsNullOrWhiteSpace(dto.AccessTier))
        {
            recipe.AccessTier = Services.RecipeService.NormalizeAccessTier(dto.AccessTier, dto.IsVipOnly ?? false);
            recipe.IsVipOnly = recipe.AccessTier != "Free";
        }
        else if (dto.IsVipOnly.HasValue)
        {
            recipe.IsVipOnly = dto.IsVipOnly.Value;
            recipe.AccessTier = dto.IsVipOnly.Value ? (recipe.AccessTier == "Gold" ? "Gold" : "Vip") : "Free";
        }

        await db.SaveChangesAsync();
        return Ok(new
        {
            id = recipe.Id,
            slug = recipe.Slug,
            name = recipe.Name,
            isTrending = recipe.IsTrending,
            isHealthy = recipe.IsHealthy,
            isNewPick = recipe.IsNewPick,
            isVipOnly = recipe.IsVipOnly,
            accessTier = recipe.AccessTier
        });
    }

    private static string ResolveCategory(RecipeImageUploadRequest request)
    {
        var selected = string.Equals(request.Type, "veg", StringComparison.OrdinalIgnoreCase)
            ? request.VegCategory
            : string.Equals(request.Type, "nonveg", StringComparison.OrdinalIgnoreCase)
                ? request.NonVegCategory
                : string.Empty;
        return string.IsNullOrWhiteSpace(selected) ? request.Category ?? string.Empty : selected;
    }

    private async Task<List<string>> SaveRecipeImages(RecipeImageUploadRequest request, IWebHostEnvironment environment)
    {
        var files = new List<IFormFile>();
        if (request.ImageFile != null) files.Add(request.ImageFile);
        files.AddRange(request.GalleryFiles ?? new List<IFormFile>());
        var urls = new List<string>();
        foreach (var file in files)
            urls.Add(await ImageUploadService.SaveAsync(file, environment, Request, "recipes"));
        return urls;
    }

    [HttpPost("{idOrSlug}/view")]
    public async Task<IActionResult> RecordView(
        string idOrSlug,
        [FromBody] RecipeViewRequest? request,
        [FromServices] RecipeAPI.Data.ApplicationDbContext context)
    {
        var recipe = await _service.GetBySlugAsync(idOrSlug);
        if (recipe == null) return NotFound();

        int? viewerUserId = null;
        var claimId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (int.TryParse(claimId, out var parsedUid))
            viewerUserId = parsedUid;
        else if (request?.ViewerUserId is > 0)
            viewerUserId = request.ViewerUserId;

        // Rule: Author viewing their own recipe is never counted towards total views!
        if (recipe.UserId.HasValue && viewerUserId.HasValue && recipe.UserId.Value == viewerUserId.Value)
        {
            var totalViews = await Microsoft.EntityFrameworkCore.EntityFrameworkQueryableExtensions.CountAsync(context.RecipeViews, v => v.RecipeId == recipe.Id);
            return Ok(new { counted = false, reason = "author_self_view", viewsCount = totalViews });
        }

        var sessionKey = !string.IsNullOrWhiteSpace(request?.ViewerSessionKey)
            ? request.ViewerSessionKey.Trim()
            : (viewerUserId.HasValue ? $"user_{viewerUserId.Value}" : (Request.HttpContext.Connection.RemoteIpAddress?.ToString() ?? "anon"));

        var recipeNumericId = recipe.Id;

        // Rule: Only count 1 unique view per user/session for this recipe!
        var alreadyCounted = await Microsoft.EntityFrameworkCore.EntityFrameworkQueryableExtensions.AnyAsync(
            context.RecipeViews,
            v => v.RecipeId == recipeNumericId && (v.ViewerKey == sessionKey || (viewerUserId.HasValue && v.ViewerUserId == viewerUserId.Value))
        );

        if (alreadyCounted)
        {
            var totalViews = await Microsoft.EntityFrameworkCore.EntityFrameworkQueryableExtensions.CountAsync(context.RecipeViews, v => v.RecipeId == recipeNumericId);
            return Ok(new { counted = false, reason = "already_viewed", viewsCount = totalViews });
        }

        context.RecipeViews.Add(new RecipeView
        {
            RecipeId = recipeNumericId,
            ViewerUserId = viewerUserId,
            ViewerKey = sessionKey,
            ViewedAt = DateTime.UtcNow
        });

        await context.SaveChangesAsync();
        var updatedTotalViews = await Microsoft.EntityFrameworkCore.EntityFrameworkQueryableExtensions.CountAsync(context.RecipeViews, v => v.RecipeId == recipeNumericId);
        return Ok(new { counted = true, viewsCount = updatedTotalViews });
    }

    [HttpGet("{idOrSlug}/likes")]
    public async Task<IActionResult> GetLikes(string idOrSlug)
    {
        var recipe = await _service.GetBySlugAsync(idOrSlug);
        if (recipe == null) return NotFound();

        int? userId = null;
        var claimId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (int.TryParse(claimId, out var parsedClaim))
            userId = parsedClaim;
        else if (Request.Headers.TryGetValue("X-User-Id", out var hVal) && int.TryParse(hVal, out var headerUid) && headerUid > 0)
            userId = headerUid;

        var likes = await _db.RecipeLikes
            .AsNoTracking()
            .Where(l => l.RecipeId == recipe.Id)
            .OrderByDescending(l => l.LikedAt)
            .ToListAsync();

        return Ok(new
        {
            recipeId = recipe.Id,
            likesCount = likes.Count,
            isLiked = userId.HasValue && likes.Any(l => l.UserId == userId.Value),
            likedBy = likes.Select(l => new
            {
                l.UserId,
                l.UserName,
                l.LikedAt
            })
        });
    }

    [HttpPost("{idOrSlug}/like")]
    public async Task<IActionResult> ToggleLike(
        string idOrSlug,
        [FromBody] RecipeLikeRequest? request)
    {
        var recipe = await _service.GetBySlugAsync(idOrSlug);
        if (recipe == null) return NotFound();

        int userId = 0;
        var claimId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (int.TryParse(claimId, out var parsedClaim) && parsedClaim > 0)
            userId = parsedClaim;
        else if (Request.Headers.TryGetValue("X-User-Id", out var hVal) && int.TryParse(hVal, out var headerUid) && headerUid > 0)
            userId = headerUid;
        else if (request?.UserId is > 0)
            userId = request.UserId.Value;

        if (userId <= 0)
            return Unauthorized(new { message = "Please log in to like this recipe." });

        var existing = await _db.RecipeLikes
            .FirstOrDefaultAsync(l => l.RecipeId == recipe.Id && l.UserId == userId);

        bool liked;
        if (existing != null)
        {
            _db.RecipeLikes.Remove(existing);
            liked = false;
        }
        else
        {
            var userName = User.FindFirstValue(ClaimTypes.Name);
            if (string.IsNullOrWhiteSpace(userName))
            {
                userName = await _db.Users
                    .AsNoTracking()
                    .Where(u => u.Id == userId)
                    .Select(u => u.Name)
                    .FirstOrDefaultAsync();
            }

            _db.RecipeLikes.Add(new RecipeLike
            {
                RecipeId = recipe.Id,
                UserId = userId,
                UserName = userName,
                LikedAt = DateTime.UtcNow
            });
            liked = true;
        }

        await _db.SaveChangesAsync();
        var updatedCount = await _db.RecipeLikes.CountAsync(l => l.RecipeId == recipe.Id);

        return Ok(new
        {
            recipeId = recipe.Id,
            liked,
            likesCount = updatedCount
        });
    }

    private async Task<IActionResult?> EnsureOwner(string idOrSlug)
    {
        var existing = await _service.GetBySlugAsync(idOrSlug);
        if (existing == null) return NotFound();
        var claimId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(claimId, out var userId) || existing.UserId != userId) return Forbid();
        return null;
    }

    private void ApplyLoggedInUser(RecipeDto dto)
    {
        var id = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var name = User.FindFirstValue(ClaimTypes.Name);
        var email = User.FindFirstValue(ClaimTypes.Email);
        if (int.TryParse(id, out var userId)) dto.UserId = userId;
        if (!string.IsNullOrWhiteSpace(name)) dto.UserName = name;
        if (!string.IsNullOrWhiteSpace(email)) dto.UserEmail = email;
        if (!string.IsNullOrWhiteSpace(name)) dto.Chef = name;
    }

    private async Task DispatchRecipeNotificationsAsync(RecipeDto recipe)
    {
        try
        {
            if (recipe == null || !recipe.UserId.HasValue || recipe.UserId.Value <= 0) return;
            var chefId = recipe.UserId.Value;
            var chefName = !string.IsNullOrWhiteSpace(recipe.UserName)
                ? recipe.UserName
                : (!string.IsNullOrWhiteSpace(recipe.Chef) ? recipe.Chef : "Chef");

            var isExclusive = !string.Equals(recipe.AccessTier, "Free", StringComparison.OrdinalIgnoreCase) || recipe.IsVipOnly;
            var now = DateTime.UtcNow;

            var followerUserIds = await _db.ChefSubscriptions
                .AsNoTracking()
                .Where(s => s.ChefUserId == chefId && s.SubscriberUserId != chefId)
                .Select(s => s.SubscriberUserId)
                .Distinct()
                .ToListAsync();

            if (isExclusive)
            {
                var activePasses = await _db.MembershipPasses
                    .AsNoTracking()
                    .Where(p => p.Status == "Active" && p.ExpiresAt > now && p.BuyerUserId != chefId)
                    .ToListAsync();

                var memberUserIds = activePasses
                    .Where(p => string.Equals(p.PassType, "Gold", StringComparison.OrdinalIgnoreCase) ||
                                MonetizationService.ParseChefIds(p.TargetChefIdsJson).Contains(chefId))
                    .Select(p => p.BuyerUserId)
                    .Distinct()
                    .ToList();

                var allTargetUids = followerUserIds.Union(memberUserIds).Distinct().ToList();

                foreach (var uid in allTargetUids)
                {
                    _db.Notifications.Add(new Notification
                    {
                        UserId = uid,
                        ChefUserId = chefId,
                        RecipeId = recipe.Id,
                        Title = $"New Exclusive: {recipe.Name}",
                        Message = $"Chef {chefName} added a subscriber exclusive dish: \"{recipe.Name}\".",
                        Link = $"#/chef/{chefId}",
                        Type = "exclusive_recipe",
                        IsRead = false,
                        CreatedAt = now
                    });
                }
            }
            else
            {
                foreach (var uid in followerUserIds)
                {
                    _db.Notifications.Add(new Notification
                    {
                        UserId = uid,
                        ChefUserId = chefId,
                        RecipeId = recipe.Id,
                        Title = $"New Recipe: {recipe.Name}",
                        Message = $"Chef {chefName} added a new dish: \"{recipe.Name}\".",
                        Link = $"#/chef/{chefId}",
                        Type = "free_recipe",
                        IsRead = false,
                        CreatedAt = now
                    });
                }
            }

            await _db.SaveChangesAsync();
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error dispatching recipe notifications: {ex.Message}");
        }
    }
}
