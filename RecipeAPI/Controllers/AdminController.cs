using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RecipeAPI.Data;
using RecipeAPI.Interfaces;
using RecipeAPI.Models;
using RecipeAPI.Services;
using System.Text.Json;

namespace RecipeAPI.Controllers;

public class RecipeFlagsUpdateDto
{
    public bool? IsTrending { get; set; }
    public bool? IsHealthy { get; set; }
    public string? HealthyStatus { get; set; }
    public string? HealthyReviewNote { get; set; }
    public bool? IsNewPick { get; set; }
    public bool? IsVipOnly { get; set; }
    public string? AccessTier { get; set; }
}

public class HealthyDecisionDto
{
    public string Decision { get; set; } = "Approved"; // "Approved" | "Rejected"
    public string? Note { get; set; }
}

public class PayoutDecisionDto
{
    public string Status { get; set; } = "Paid"; // Paid | Rejected
    public string? TransactionRef { get; set; }
    public string? AdminNote { get; set; }
}

public class AdminAdUploadRequest
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string? ImageUrl { get; set; }
    public IFormFile? ImageFile { get; set; }
    public string TargetUrl { get; set; } = string.Empty;
    public string CtaText { get; set; } = "Visit Sponsor";
    public string Placement { get; set; } = "HomeBanner";
    public decimal ChargeAmount { get; set; }
    public int DurationDays { get; set; } = 30;
    public bool IsPublished { get; set; } = true;
}

public class AdminAdPatchDto
{
    public bool? IsPublished { get; set; }
    public string? Title { get; set; }
    public string? Description { get; set; }
    public string? TargetUrl { get; set; }
    public string? CtaText { get; set; }
    public string? Placement { get; set; }
    public decimal? ChargeAmount { get; set; }
    public int? DurationDays { get; set; }
}

public class ContactReadUpdateDto
{
    public bool IsRead { get; set; } = true;
}

[ApiController]
[Route("api/[controller]")]
public class AdminController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly IRecipeService _recipeService;

    public AdminController(ApplicationDbContext db, IRecipeService recipeService)
    {
        _db = db;
        _recipeService = recipeService;
    }

    [HttpGet("stats")]
    public async Task<IActionResult> GetStats()
    {
        var usersCount = await _db.Users.CountAsync();
        var recipesCount = await _db.Recipes.CountAsync();
        var categoriesCount = await _db.Categories.CountAsync();
        var favouritesCount = await _db.Favourites.CountAsync();
        var reviewsCount = await _db.Reviews.CountAsync();
        var trendingCount = await _db.Recipes.CountAsync(r => r.IsTrending);
        var healthyCount = await _db.Recipes.CountAsync(r => r.IsHealthy);
        var contactCount = await _db.ContactMessages.CountAsync();
        var unreadContactCount = await _db.ContactMessages.CountAsync(m => !m.IsRead);
        var subscribersCount = await _db.ChefSubscriptions.CountAsync();
        var viewsCount = await _db.RecipeViews.CountAsync();

        var now = DateTime.UtcNow;
        var chefCreatorPlansCount = await _db.ChefCreatorPlans.CountAsync();
        var activeChefCreatorPlansCount = await _db.ChefCreatorPlans.CountAsync(p => p.ExpiresAt > now);
        var userPassesCount = await _db.MembershipPasses.CountAsync();
        var activeUserPassesCount = await _db.MembershipPasses.CountAsync(p => p.ExpiresAt > now);
        var totalMembershipsCount = chefCreatorPlansCount + userPassesCount;
        var activeMembershipsCount = activeChefCreatorPlansCount + activeUserPassesCount;
        var pendingWithdrawalsCount = await _db.ChefWithdrawalRequests.CountAsync(w => w.Status == "Pending");
        var publishedAdsCount = await _db.SponsoredAds.CountAsync(a => a.IsPublished && a.EndsAt >= now);
        var healthyRequestsCount = await _db.Recipes.CountAsync(r => r.HealthyStatus == "Pending");

        var topViewedRaw = await _db.RecipeViews
            .AsNoTracking()
            .GroupBy(v => v.RecipeId)
            .Select(g => new { RecipeId = g.Key, Views = g.Count() })
            .OrderByDescending(x => x.Views)
            .Take(5)
            .ToListAsync();

        var topViewedIds = topViewedRaw.Select(x => x.RecipeId).ToList();
        var topRecipeEntities = await _db.Recipes
            .AsNoTracking()
            .Where(r => topViewedIds.Contains(r.Id))
            .ToDictionaryAsync(r => r.Id);

        var topViewedRecipes = topViewedRaw
            .Where(x => topRecipeEntities.ContainsKey(x.RecipeId))
            .Select(x =>
            {
                var r = topRecipeEntities[x.RecipeId];
                return new
                {
                    id = r.Id,
                    name = r.Name,
                    slug = r.Slug,
                    category = r.Category,
                    type = r.Type,
                    imageUrl = r.ImageUrl,
                    userName = r.UserName,
                    viewsCount = x.Views
                };
            })
            .ToList();

        var topChefsRaw = await _db.ChefSubscriptions
            .AsNoTracking()
            .GroupBy(s => s.ChefUserId)
            .Select(g => new { ChefId = g.Key, Subscribers = g.Count() })
            .OrderByDescending(x => x.Subscribers)
            .Take(5)
            .ToListAsync();

        var topChefIds = topChefsRaw.Select(x => x.ChefId).ToList();
        var topChefUsers = await _db.Users
            .AsNoTracking()
            .Where(u => topChefIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id);

        var topSubscribedChefs = topChefsRaw
            .Where(x => topChefUsers.ContainsKey(x.ChefId))
            .Select(x =>
            {
                var u = topChefUsers[x.ChefId];
                return new
                {
                    id = u.Id,
                    name = u.Name,
                    email = u.Email,
                    city = u.City,
                    profileImageUrl = u.ProfileImageUrl,
                    subscriberCount = x.Subscribers
                };
            })
            .ToList();

        var recentContacts = await _db.ContactMessages
            .AsNoTracking()
            .OrderByDescending(c => c.CreatedAt)
            .Take(5)
            .ToListAsync();

        return Ok(new
        {
            usersCount,
            recipesCount,
            categoriesCount,
            favouritesCount,
            reviewsCount,
            trendingCount,
            healthyCount,
            contactCount,
            unreadContactCount,
            subscribersCount,
            viewsCount,
            chefCreatorPlansCount,
            activeChefCreatorPlansCount,
            userPassesCount,
            activeUserPassesCount,
            totalMembershipsCount,
            activeMembershipsCount,
            pendingWithdrawalsCount,
            publishedAdsCount,
            healthyRequestsCount,
            topViewedRecipes,
            topSubscribedChefs,
            recentContacts
        });
    }

    [HttpGet("recipes")]
    public async Task<IActionResult> GetRecipes()
    {
        var recipes = await _recipeService.GetAllAsync();

        var viewCounts = await _db.RecipeViews
            .AsNoTracking()
            .GroupBy(v => v.RecipeId)
            .Select(g => new { RecipeId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.RecipeId, x => x.Count);

        var favCounts = await _db.Favourites
            .AsNoTracking()
            .GroupBy(f => f.RecipeId)
            .Select(g => new { RecipeId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.RecipeId, x => x.Count);

        var reviewCounts = await _db.Reviews
            .AsNoTracking()
            .GroupBy(r => r.RecipeId)
            .Select(g => new { RecipeId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.RecipeId, x => x.Count);

        var enriched = recipes
            .OrderByDescending(r => r.Id)
            .Select(r => new
            {
                r.Id,
                r.Slug,
                r.Name,
                r.Category,
                r.Type,
                r.Section,
                r.IsTrending,
                r.IsHealthy,
                r.HealthyStatus,
                r.HealthyReviewNote,
                r.HealthyReviewedAt,
                r.IsNewPick,
                r.IsVipOnly,
                r.AccessTier,
                r.ImageUrl,
                r.UserId,
                r.UserName,
                r.UserEmail,
                r.Gallery,
                r.Minutes,
                r.PrepMinutes,
                r.Difficulty,
                r.Servings,
                r.Calories,
                r.Protein,
                r.Fat,
                r.Carbs,
                r.Badges,
                r.Ingredients,
                r.Instructions,
                r.Tips,
                r.Chef,
                r.CreatedAt,
                viewsCount = viewCounts.GetValueOrDefault(r.Id, 0),
                favouritesCount = favCounts.GetValueOrDefault(r.Id, 0),
                reviewsCount = reviewCounts.GetValueOrDefault(r.Id, 0)
            });

        return Ok(enriched);
    }

    [HttpPatch("recipes/{id:int}/flags")]
    public async Task<IActionResult> UpdateRecipeFlags(int id, [FromBody] RecipeFlagsUpdateDto dto)
    {
        var recipe = await _db.Recipes.FirstOrDefaultAsync(r => r.Id == id);
        if (recipe == null)
            return NotFound(new { message = "Recipe not found." });

        if (dto.IsTrending.HasValue)
            recipe.IsTrending = dto.IsTrending.Value;
        bool healthyChanged = false;
        bool isHealthyDecisionApproved = false;

        if (dto.IsHealthy.HasValue)
        {
            recipe.IsHealthy = dto.IsHealthy.Value;
            recipe.HealthyStatus = dto.IsHealthy.Value ? "Approved" : "None";
            if (dto.IsHealthy.Value) recipe.HealthyReviewedAt = DateTime.UtcNow;
            healthyChanged = true;
            isHealthyDecisionApproved = dto.IsHealthy.Value;
        }
        if (!string.IsNullOrWhiteSpace(dto.HealthyStatus))
        {
            recipe.HealthyStatus = dto.HealthyStatus;
            recipe.IsHealthy = string.Equals(dto.HealthyStatus, "Approved", StringComparison.OrdinalIgnoreCase);
            recipe.HealthyReviewedAt = DateTime.UtcNow;
            healthyChanged = true;
            isHealthyDecisionApproved = recipe.IsHealthy;
        }
        if (dto.HealthyReviewNote != null)
        {
            recipe.HealthyReviewNote = dto.HealthyReviewNote;
        }

        if (healthyChanged)
        {
            var badges = new List<string>();
            try
            {
                if (!string.IsNullOrWhiteSpace(recipe.BadgesJson))
                    badges = JsonSerializer.Deserialize<List<string>>(recipe.BadgesJson) ?? new();
            }
            catch {}

            if (recipe.IsHealthy)
            {
                if (!badges.Any(b => string.Equals(b, "healthy", StringComparison.OrdinalIgnoreCase)))
                    badges.Add("healthy");
            }
            else
            {
                badges = badges.Where(b => !string.Equals(b, "healthy", StringComparison.OrdinalIgnoreCase)).ToList();
            }
            recipe.BadgesJson = JsonSerializer.Serialize(badges);

            if (string.Equals(recipe.HealthyStatus, "Approved", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(recipe.HealthyStatus, "Rejected", StringComparison.OrdinalIgnoreCase))
            {
                await DispatchHealthyStatusNotificationAsync(recipe, recipe.IsHealthy, recipe.HealthyReviewNote);
            }
        }

        if (dto.IsNewPick.HasValue)
            recipe.IsNewPick = dto.IsNewPick.Value;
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

        await _db.SaveChangesAsync();

        return Ok(new
        {
            id = recipe.Id,
            slug = recipe.Slug,
            name = recipe.Name,
            isTrending = recipe.IsTrending,
            isHealthy = recipe.IsHealthy,
            healthyStatus = recipe.HealthyStatus,
            healthyReviewNote = recipe.HealthyReviewNote,
            healthyReviewedAt = recipe.HealthyReviewedAt,
            isNewPick = recipe.IsNewPick,
            isVipOnly = recipe.IsVipOnly,
            accessTier = recipe.AccessTier
        });
    }

    [HttpPatch("recipes/{id:int}/healthy-decision")]
    public async Task<IActionResult> UpdateHealthyDecision(int id, [FromBody] HealthyDecisionDto dto)
    {
        var recipe = await _db.Recipes.FirstOrDefaultAsync(r => r.Id == id);
        if (recipe == null)
            return NotFound(new { message = "Recipe not found." });

        var badges = new List<string>();
        try
        {
            if (!string.IsNullOrWhiteSpace(recipe.BadgesJson))
                badges = JsonSerializer.Deserialize<List<string>>(recipe.BadgesJson) ?? new();
        }
        catch {}

        var isPending = string.Equals(dto.Decision, "Pending", StringComparison.OrdinalIgnoreCase);
        if (isPending)
        {
            recipe.IsHealthy = false;
            recipe.HealthyStatus = "Pending";
            recipe.HealthyReviewNote = null;
            recipe.HealthyReviewedAt = null;

            badges = badges.Where(b => !string.Equals(b, "healthy", StringComparison.OrdinalIgnoreCase)).ToList();
            recipe.BadgesJson = JsonSerializer.Serialize(badges);

            await _db.SaveChangesAsync();
            return Ok(new
            {
                id = recipe.Id,
                slug = recipe.Slug,
                name = recipe.Name,
                isHealthy = recipe.IsHealthy,
                healthyStatus = recipe.HealthyStatus,
                healthyReviewNote = recipe.HealthyReviewNote,
                healthyReviewedAt = recipe.HealthyReviewedAt
            });
        }

        var isApproved = string.Equals(dto.Decision, "Approved", StringComparison.OrdinalIgnoreCase);
        recipe.IsHealthy = isApproved;
        recipe.HealthyStatus = isApproved ? "Approved" : "Rejected";
        recipe.HealthyReviewNote = dto.Note;
        recipe.HealthyReviewedAt = DateTime.UtcNow;

        if (isApproved)
        {
            if (!badges.Any(b => string.Equals(b, "healthy", StringComparison.OrdinalIgnoreCase)))
                badges.Add("healthy");
        }
        else
        {
            badges = badges.Where(b => !string.Equals(b, "healthy", StringComparison.OrdinalIgnoreCase)).ToList();
        }
        recipe.BadgesJson = JsonSerializer.Serialize(badges);

        await DispatchHealthyStatusNotificationAsync(recipe, isApproved, dto.Note);

        await _db.SaveChangesAsync();
        return Ok(new
        {
            id = recipe.Id,
            slug = recipe.Slug,
            name = recipe.Name,
            isHealthy = recipe.IsHealthy,
            healthyStatus = recipe.HealthyStatus,
            healthyReviewNote = recipe.HealthyReviewNote,
            healthyReviewedAt = recipe.HealthyReviewedAt
        });
    }

    private async Task DispatchHealthyStatusNotificationAsync(Recipe recipe, bool isApproved, string? note)
    {
        try
        {
            int targetUserId = recipe.UserId ?? 0;
            if (targetUserId <= 0 && !string.IsNullOrWhiteSpace(recipe.UserEmail))
            {
                var u = await _db.Users.FirstOrDefaultAsync(x => x.Email == recipe.UserEmail);
                if (u != null) targetUserId = u.Id;
            }
            if (targetUserId <= 0 && !string.IsNullOrWhiteSpace(recipe.UserName))
            {
                var u = await _db.Users.FirstOrDefaultAsync(x => x.Name == recipe.UserName);
                if (u != null) targetUserId = u.Id;
            }

            if (targetUserId <= 0) return;

            var now = DateTime.UtcNow;
            var istTime = now.AddMinutes(330);
            var timeFormatted = istTime.ToString("dd MMM yyyy, hh:mm tt");

            if (isApproved)
            {
                var noteSuffix = !string.IsNullOrWhiteSpace(note) ? $" Note: {note}." : "";
                _db.Notifications.Add(new Notification
                {
                    UserId = targetUserId,
                    ChefUserId = targetUserId,
                    RecipeId = recipe.Id,
                    Title = $"Healthy Choice Approved: {recipe.Name}",
                    Message = $"Approved by Admin as an official Healthy Choice.{noteSuffix} Now live in Healthy section.",
                    Link = "#/healthy-recipes",
                    Type = "healthy_approved",
                    IsRead = false,
                    CreatedAt = now
                });
            }
            else
            {
                var reason = !string.IsNullOrWhiteSpace(note)
                    ? note
                    : "Did not meet healthy nutrition criteria";
                _db.Notifications.Add(new Notification
                {
                    UserId = targetUserId,
                    ChefUserId = targetUserId,
                    RecipeId = recipe.Id,
                    Title = $"Healthy Request Rejected: {recipe.Name}",
                    Message = $"Healthy section request was rejected by Admin. Reason: {reason}.",
                    Link = "",
                    Type = "healthy_rejected",
                    IsRead = false,
                    CreatedAt = now
                });
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error dispatching healthy notification: {ex.Message}");
        }
    }

    [HttpDelete("recipes/{id:int}")]
    public async Task<IActionResult> DeleteRecipeCascade(int id)
    {
        var recipe = await _db.Recipes.FirstOrDefaultAsync(r => r.Id == id);
        if (recipe == null)
            return NotFound(new { message = "Recipe not found." });

        var views = await _db.RecipeViews.Where(v => v.RecipeId == id).ToListAsync();
        if (views.Count > 0) _db.RecipeViews.RemoveRange(views);

        var favs = await _db.Favourites.Where(f => f.RecipeId == id).ToListAsync();
        if (favs.Count > 0) _db.Favourites.RemoveRange(favs);

        var reviews = await _db.Reviews.Where(r => r.RecipeId == id).ToListAsync();
        if (reviews.Count > 0) _db.Reviews.RemoveRange(reviews);

        var mealPlans = await _db.MealPlans.Where(m => m.RecipeId == id).ToListAsync();
        if (mealPlans.Count > 0) _db.MealPlans.RemoveRange(mealPlans);

        var images = await _db.RecipeImages.Where(i => i.RecipeId == id).ToListAsync();
        if (images.Count > 0) _db.RecipeImages.RemoveRange(images);

        _db.Recipes.Remove(recipe);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("users")]
    public async Task<IActionResult> GetUsers()
    {
        var users = await _db.Users.AsNoTracking().OrderByDescending(u => u.Id).ToListAsync();

        var recipeCounts = await _db.Recipes
            .AsNoTracking()
            .Where(r => r.UserId.HasValue)
            .GroupBy(r => r.UserId!.Value)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.UserId, x => x.Count);

        var favCounts = await _db.Favourites
            .AsNoTracking()
            .GroupBy(f => f.UserId)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.UserId, x => x.Count);

        var subscriberCounts = await _db.ChefSubscriptions
            .AsNoTracking()
            .GroupBy(s => s.ChefUserId)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.UserId, x => x.Count);

        var subscribingCounts = await _db.ChefSubscriptions
            .AsNoTracking()
            .GroupBy(s => s.SubscriberUserId)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.UserId, x => x.Count);

        var recipeOwnerMap = await _db.Recipes
            .AsNoTracking()
            .Where(r => r.UserId.HasValue)
            .Select(r => new { r.Id, UserId = r.UserId!.Value })
            .ToListAsync();

        var viewsByRecipe = await _db.RecipeViews
            .AsNoTracking()
            .GroupBy(v => v.RecipeId)
            .Select(g => new { RecipeId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.RecipeId, x => x.Count);

        var viewsByUser = recipeOwnerMap
            .GroupBy(r => r.UserId)
            .ToDictionary(
                g => g.Key,
                g => g.Sum(r => viewsByRecipe.GetValueOrDefault(r.Id, 0))
            );

        var result = users.Select(u => new
        {
            u.Id,
            u.UniqueId,
            u.Name,
            u.Email,
            u.Phone,
            u.City,
            u.DietaryPreference,
            u.ProfileImageUrl,
            u.TermsAccepted,
            u.CreatedAt,
            recipesCount = recipeCounts.GetValueOrDefault(u.Id, 0),
            favouritesCount = favCounts.GetValueOrDefault(u.Id, 0),
            subscribersCount = subscriberCounts.GetValueOrDefault(u.Id, 0),
            subscribingCount = subscribingCounts.GetValueOrDefault(u.Id, 0),
            viewsCount = viewsByUser.GetValueOrDefault(u.Id, 0)
        });

        return Ok(result);
    }

    [HttpGet("users/{id:int}")]
    public async Task<IActionResult> GetUserDetail(int id)
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == id);
        if (user == null)
            return NotFound(new { message = "User not found." });

        var allRecipes = await _recipeService.GetAllAsync();
        var userRecipes = allRecipes.Where(r => r.UserId == id).ToList();

        var favRecipeIds = await _db.Favourites
            .AsNoTracking()
            .Where(f => f.UserId == id)
            .Select(f => f.RecipeId)
            .ToListAsync();

        var favRecipes = allRecipes.Where(r => favRecipeIds.Contains(r.Id)).ToList();

        var reviews = await _db.Reviews
            .AsNoTracking()
            .Where(r => r.UserId == id)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();

        var followers = await _db.ChefSubscriptions
            .AsNoTracking()
            .Where(s => s.ChefUserId == id)
            .Join(
                _db.Users.AsNoTracking(),
                s => s.SubscriberUserId,
                u => u.Id,
                (s, u) => new
                {
                    subscriptionId = s.Id,
                    id = u.Id,
                    name = u.Name,
                    email = u.Email,
                    city = u.City,
                    profileImageUrl = u.ProfileImageUrl,
                    subscribedAt = s.CreatedAt
                }
            )
            .OrderByDescending(x => x.subscribedAt)
            .ToListAsync();

        var following = await _db.ChefSubscriptions
            .AsNoTracking()
            .Where(s => s.SubscriberUserId == id)
            .Join(
                _db.Users.AsNoTracking(),
                s => s.ChefUserId,
                u => u.Id,
                (s, u) => new
                {
                    subscriptionId = s.Id,
                    id = u.Id,
                    name = u.Name,
                    email = u.Email,
                    city = u.City,
                    profileImageUrl = u.ProfileImageUrl,
                    subscribedAt = s.CreatedAt
                }
            )
            .OrderByDescending(x => x.subscribedAt)
            .ToListAsync();

        var ownedIds = userRecipes.Select(r => r.Id).ToList();
        var totalViews = ownedIds.Count > 0
            ? await _db.RecipeViews.CountAsync(v => ownedIds.Contains(v.RecipeId))
            : 0;

        return Ok(new
        {
            user = new
            {
                user.Id,
                user.UniqueId,
                user.Name,
                user.Email,
                user.Phone,
                user.City,
                user.DietaryPreference,
                user.ProfileImageUrl,
                user.TermsAccepted,
                user.CreatedAt,
                recipesCount = userRecipes.Count,
                favouritesCount = favRecipes.Count,
                subscribersCount = followers.Count,
                subscribingCount = following.Count,
                viewsCount = totalViews
            },
            recipes = userRecipes,
            favourites = favRecipes,
            reviews,
            followers,
            following
        });
    }

    [HttpDelete("users/{id:int}")]
    public async Task<IActionResult> DeleteUserCascade(int id)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == id);
        if (user == null)
            return NotFound(new { message = "User not found." });

        var subs = await _db.ChefSubscriptions
            .Where(s => s.SubscriberUserId == id || s.ChefUserId == id)
            .ToListAsync();
        if (subs.Count > 0) _db.ChefSubscriptions.RemoveRange(subs);

        var favs = await _db.Favourites.Where(f => f.UserId == id).ToListAsync();
        if (favs.Count > 0) _db.Favourites.RemoveRange(favs);

        var reviews = await _db.Reviews.Where(r => r.UserId == id).ToListAsync();
        if (reviews.Count > 0) _db.Reviews.RemoveRange(reviews);

        var mealPlans = await _db.MealPlans.Where(m => m.UserId == id).ToListAsync();
        if (mealPlans.Count > 0) _db.MealPlans.RemoveRange(mealPlans);

        var views = await _db.RecipeViews.Where(v => v.ViewerUserId == id).ToListAsync();
        if (views.Count > 0) _db.RecipeViews.RemoveRange(views);

        var ownedRecipes = await _db.Recipes.Where(r => r.UserId == id).ToListAsync();
        foreach (var r in ownedRecipes)
        {
            r.UserId = null;
        }

        _db.Users.Remove(user);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("favourites")]
    public async Task<IActionResult> GetFavourites()
    {
        var favs = await _db.Favourites.AsNoTracking().OrderByDescending(f => f.Id).ToListAsync();
        var users = await _db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
        var recipes = await _db.Recipes.AsNoTracking().ToDictionaryAsync(r => r.Id);

        var result = favs.Select(f =>
        {
            users.TryGetValue(f.UserId, out var u);
            recipes.TryGetValue(f.RecipeId, out var r);
            return new
            {
                id = f.Id,
                userId = f.UserId,
                userName = u?.Name ?? "Unknown User",
                userEmail = u?.Email ?? "",
                userProfileImageUrl = u?.ProfileImageUrl,
                recipeId = f.RecipeId,
                recipeName = r?.Name ?? "Unknown Recipe",
                recipeSlug = r?.Slug ?? "",
                recipeCategory = r?.Category ?? "",
                recipeType = r?.Type ?? "veg",
                recipeImageUrl = r?.ImageUrl ?? ""
            };
        });

        return Ok(result);
    }

    [HttpGet("reviews")]
    public async Task<IActionResult> GetReviews()
    {
        var reviews = await _db.Reviews.AsNoTracking().OrderByDescending(r => r.CreatedAt).ToListAsync();
        var users = await _db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
        var recipes = await _db.Recipes.AsNoTracking().ToDictionaryAsync(r => r.Id);

        var result = reviews.Select(rv =>
        {
            var u = users.TryGetValue(rv.UserId, out var usr) ? usr : null;
            recipes.TryGetValue(rv.RecipeId, out var rec);
            return new
            {
                id = rv.Id,
                recipeId = rv.RecipeId,
                recipeName = rec?.Name ?? "Unknown Recipe",
                recipeSlug = rec?.Slug ?? "",
                recipeImageUrl = rec?.ImageUrl ?? "",
                userId = rv.UserId,
                userName = u?.Name ?? rv.UserName ?? "Home Chef",
                userEmail = u?.Email ?? rv.UserEmail ?? "",
                rating = rv.Rating,
                comment = rv.Comment,
                createdAt = rv.CreatedAt
            };
        });

        return Ok(result);
    }

    [HttpGet("subscribers")]
    public async Task<IActionResult> GetSubscribersOverview()
    {
        var subs = await _db.ChefSubscriptions
            .AsNoTracking()
            .OrderByDescending(s => s.CreatedAt)
            .ToListAsync();

        var users = await _db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
        var recipeCounts = await _db.Recipes
            .AsNoTracking()
            .Where(r => r.UserId.HasValue)
            .GroupBy(r => r.UserId!.Value)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.UserId, x => x.Count);

        var viewCountsByRecipe = await _db.RecipeViews
            .AsNoTracking()
            .GroupBy(v => v.RecipeId)
            .Select(g => new { RecipeId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.RecipeId, x => x.Count);

        var recipeOwners = await _db.Recipes
            .AsNoTracking()
            .Where(r => r.UserId.HasValue)
            .Select(r => new { r.Id, UserId = r.UserId!.Value })
            .ToListAsync();

        var viewsByChef = recipeOwners
            .GroupBy(r => r.UserId)
            .ToDictionary(g => g.Key, g => g.Sum(r => viewCountsByRecipe.GetValueOrDefault(r.Id, 0)));

        var subsGrouped = subs.GroupBy(s => s.ChefUserId).ToDictionary(g => g.Key, g => g.ToList());

        var channels = users.Values
            .Where(u => recipeCounts.GetValueOrDefault(u.Id, 0) > 0 || subsGrouped.ContainsKey(u.Id))
            .Select(u =>
            {
                var chefSubs = subsGrouped.GetValueOrDefault(u.Id, new());
                return new
                {
                    id = u.Id,
                    name = u.Name,
                    email = u.Email,
                    city = u.City,
                    profileImageUrl = u.ProfileImageUrl,
                    recipesCount = recipeCounts.GetValueOrDefault(u.Id, 0),
                    subscriberCount = chefSubs.Count,
                    totalViews = viewsByChef.GetValueOrDefault(u.Id, 0),
                    followers = chefSubs.Select(s =>
                    {
                        users.TryGetValue(s.SubscriberUserId, out var subUser);
                        return new
                        {
                            subscriptionId = s.Id,
                            id = s.SubscriberUserId,
                            name = subUser?.Name ?? "Unknown User",
                            email = subUser?.Email ?? "",
                            city = subUser?.City ?? "",
                            subscribedAt = s.CreatedAt
                        };
                    }).ToList()
                };
            })
            .OrderByDescending(c => c.subscriberCount)
            .ThenByDescending(c => c.recipesCount)
            .ToList();

        var subscriptionRows = subs.Select(s =>
        {
            users.TryGetValue(s.SubscriberUserId, out var subUser);
            users.TryGetValue(s.ChefUserId, out var chefUser);
            return new
            {
                id = s.Id,
                subscriberUserId = s.SubscriberUserId,
                subscriberName = subUser?.Name ?? "Unknown User",
                subscriberEmail = subUser?.Email ?? "",
                chefUserId = s.ChefUserId,
                chefName = chefUser?.Name ?? "Unknown Chef",
                chefEmail = chefUser?.Email ?? "",
                createdAt = s.CreatedAt
            };
        }).ToList();

        return Ok(new
        {
            totalSubscriptions = subs.Count,
            channels,
            subscriptions = subscriptionRows
        });
    }

    [HttpDelete("subscribers/{id:int}")]
    public async Task<IActionResult> DeleteSubscription(int id)
    {
        var sub = await _db.ChefSubscriptions.FirstOrDefaultAsync(s => s.Id == id);
        if (sub == null)
            return NotFound(new { message = "Subscription not found." });

        _db.ChefSubscriptions.Remove(sub);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("views")]
    public async Task<IActionResult> GetViewsAnalytics()
    {
        var viewRows = await _db.RecipeViews
            .AsNoTracking()
            .OrderByDescending(v => v.ViewedAt)
            .ToListAsync();

        var recipes = await _db.Recipes.AsNoTracking().ToDictionaryAsync(r => r.Id);
        var users = await _db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);

        var byRecipe = viewRows
            .GroupBy(v => v.RecipeId)
            .Select(g =>
            {
                recipes.TryGetValue(g.Key, out var r);
                return new
                {
                    recipeId = g.Key,
                    recipeName = r?.Name ?? "Deleted Recipe",
                    recipeSlug = r?.Slug ?? "",
                    recipeCategory = r?.Category ?? "",
                    recipeType = r?.Type ?? "veg",
                    recipeImageUrl = r?.ImageUrl ?? "",
                    chefName = r?.UserName ?? r?.Chef ?? "Moon Dhimmar",
                    viewsCount = g.Count(),
                    lastViewedAt = g.Max(v => v.ViewedAt)
                };
            })
            .OrderByDescending(x => x.viewsCount)
            .ThenByDescending(x => x.lastViewedAt)
            .ToList();

        var recentLogs = viewRows.Take(100).Select(v =>
        {
            recipes.TryGetValue(v.RecipeId, out var r);
            var viewer = v.ViewerUserId.HasValue && users.TryGetValue(v.ViewerUserId.Value, out var u) ? u : null;
            return new
            {
                id = v.Id,
                recipeId = v.RecipeId,
                recipeName = r?.Name ?? "Unknown Recipe",
                recipeSlug = r?.Slug ?? "",
                recipeImageUrl = r?.ImageUrl ?? "",
                viewerUserId = v.ViewerUserId,
                viewerName = viewer?.Name ?? "Guest Visitor",
                viewerEmail = viewer?.Email ?? "",
                viewerKey = v.ViewerKey,
                viewedAt = v.ViewedAt
            };
        }).ToList();

        return Ok(new
        {
            totalViews = viewRows.Count,
            uniqueRecipesViewed = byRecipe.Count,
            byRecipe,
            recentLogs
        });
    }

    [HttpDelete("views/{id:int}")]
    public async Task<IActionResult> DeleteViewLog(int id)
    {
        var view = await _db.RecipeViews.FirstOrDefaultAsync(v => v.Id == id);
        if (view == null)
            return NotFound(new { message = "View record not found." });

        _db.RecipeViews.Remove(view);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpDelete("views/recipe/{recipeId:int}")]
    public async Task<IActionResult> ResetRecipeViews(int recipeId)
    {
        var rows = await _db.RecipeViews.Where(v => v.RecipeId == recipeId).ToListAsync();
        if (rows.Count > 0)
        {
            _db.RecipeViews.RemoveRange(rows);
            await _db.SaveChangesAsync();
        }
        return NoContent();
    }

    [HttpGet("monetization")]
    public async Task<IActionResult> GetMonetizationOverview()
    {
        var ledger = await MonetizationService.BuildChefLedgerAsync(_db);
        var users = await _db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
        var passes = await _db.MembershipPasses.AsNoTracking().OrderByDescending(p => p.PurchasedAt).ToListAsync();
        var creatorPlans = await _db.ChefCreatorPlans.AsNoTracking().OrderByDescending(p => p.PurchasedAt).ToListAsync();
        var withdrawals = await _db.ChefWithdrawalRequests.AsNoTracking().OrderByDescending(w => w.RequestedAt).ToListAsync();
        var ads = await _db.SponsoredAds.AsNoTracking().OrderByDescending(a => a.CreatedAt).ToListAsync();
        var now = DateTime.UtcNow;

        return Ok(new
        {
            companySummary = new
            {
                grossPassRevenue = ledger.GrossPassRevenue,
                companyPassShare = ledger.CompanyPassShare,
                creatorPassPool = ledger.TotalCreatorPassPool,
                goldPoolTotal = ledger.GoldPoolTotal,
                adsRevenue = ledger.AdsRevenue,
                creatorPlansRevenue = ledger.CreatorPlansRevenue,
                companyGrossInflow = ledger.CompanyGrossInflow,
                totalViewRewards = ledger.TotalViewRewards,
                totalSubBonuses = ledger.TotalSubBonuses,
                totalChefEarningsLiability = ledger.TotalChefEarningsLiability,
                netCompanyProfit = ledger.NetCompanyProfit,
                totalPaidOut = ledger.TotalPaidOut,
                totalPendingPayouts = ledger.TotalPendingPayouts,
                activePassesCount = passes.Count(p => p.ExpiresAt > now),
                totalPassesCount = passes.Count,
                userPassesCount = passes.Count,
                activeUserPassesCount = passes.Count(p => p.ExpiresAt > now),
                chefCreatorPlansCount = creatorPlans.Count,
                activeChefCreatorPlansCount = creatorPlans.Count(cp => cp.ExpiresAt > now),
                publishedAdsCount = ads.Count(a => a.IsPublished && a.EndsAt >= now),
                pendingWithdrawalsCount = withdrawals.Count(w => w.Status == "Pending")
            },
            rates = MonetizationService.GetOfficialPlansPayload(),
            chefLeaderboard = ledger.Chefs,
            creatorPlans = creatorPlans.Select(cp =>
            {
                users.TryGetValue(cp.ChefUserId, out var chef);
                return new
                {
                    cp.Id,
                    cp.ChefUserId,
                    chefName = chef?.Name ?? $"Chef #{cp.ChefUserId}",
                    chefEmail = chef?.Email ?? "",
                    chefCity = chef?.City ?? "",
                    chefProfileImageUrl = chef?.ProfileImageUrl ?? "",
                    cp.PlanTier,
                    cp.DurationDays,
                    cp.AmountPaid,
                    cp.PaymentMethod,
                    cp.PaymentRef,
                    cp.PurchasedAt,
                    cp.ExpiresAt,
                    status = cp.ExpiresAt > now ? "Active" : "Expired",
                    daysLeft = Math.Max(0, (int)Math.Ceiling((cp.ExpiresAt - now).TotalDays))
                };
            }),
            passes = passes.Select(p =>
            {
                users.TryGetValue(p.BuyerUserId, out var buyer);
                return new
                {
                    p.Id,
                    p.BuyerUserId,
                    buyerName = buyer?.Name ?? $"User #{p.BuyerUserId}",
                    buyerEmail = buyer?.Email ?? "",
                    p.PassType,
                    chefIds = MonetizationService.ParseChefIds(p.TargetChefIdsJson),
                    p.TargetChefNames,
                    p.DurationDays,
                    p.AmountPaid,
                    p.CompanyShare,
                    p.CreatorShare,
                    p.PaymentMethod,
                    p.PaymentRef,
                    p.PurchasedAt,
                    p.ExpiresAt,
                    status = p.ExpiresAt > now ? "Active" : "Expired"
                };
            }),
            payoutRequests = withdrawals.Select(w =>
            {
                users.TryGetValue(w.ChefUserId, out var chef);
                return new
                {
                    w.Id,
                    w.ChefUserId,
                    chefName = chef?.Name ?? $"Chef #{w.ChefUserId}",
                    chefEmail = chef?.Email ?? "",
                    w.Amount,
                    w.PayoutMethod,
                    w.UpiOrAccountDetails,
                    w.Status,
                    w.TransactionRef,
                    w.AdminNote,
                    w.RequestedAt,
                    w.ProcessedAt
                };
            })
        });
    }

    [HttpGet("chef-memberships")]
    public async Task<IActionResult> GetChefMemberships()
    {
        var users = await _db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
        var creatorPlans = await _db.ChefCreatorPlans.AsNoTracking().OrderByDescending(p => p.PurchasedAt).ToListAsync();
        var passes = await _db.MembershipPasses.AsNoTracking().OrderByDescending(p => p.PurchasedAt).ToListAsync();
        var now = DateTime.UtcNow;

        var creatorList = creatorPlans.Select(cp =>
        {
            users.TryGetValue(cp.ChefUserId, out var chef);
            return new
            {
                id = cp.Id,
                membershipType = "Chef Creator Exclusive License",
                planName = "👑 Chef Exclusive Membership (₹49)",
                planTier = cp.PlanTier ?? "Creator License",
                buyerUserId = cp.ChefUserId,
                buyerName = chef?.Name ?? $"Chef #{cp.ChefUserId}",
                buyerEmail = chef?.Email ?? "",
                chefUserId = cp.ChefUserId,
                chefName = chef?.Name ?? $"Chef #{cp.ChefUserId}",
                targetChefNames = $"{chef?.Name ?? $"Chef #{cp.ChefUserId}"} (Creator License)",
                durationDays = cp.DurationDays,
                amountPaid = cp.AmountPaid,
                companyShare = cp.AmountPaid,
                creatorShare = 0m,
                paymentMethod = cp.PaymentMethod ?? "UPI",
                paymentRef = cp.PaymentRef ?? "CREATOR_PLAN",
                purchasedAt = cp.PurchasedAt,
                expiresAt = cp.ExpiresAt,
                status = cp.ExpiresAt > now ? "Active" : "Expired",
                daysLeft = Math.Max(0, (int)Math.Ceiling((cp.ExpiresAt - now).TotalDays)),
                isChefCreatorPlan = true
            };
        });

        var userPassList = passes.Select(p =>
        {
            users.TryGetValue(p.BuyerUserId, out var buyer);
            return new
            {
                id = p.Id,
                membershipType = "User Channel Pass",
                planName = "👑 Channel Membership (₹49)",
                planTier = p.PassType ?? "VIP",
                buyerUserId = p.BuyerUserId,
                buyerName = buyer?.Name ?? $"User #{p.BuyerUserId}",
                buyerEmail = buyer?.Email ?? "",
                chefUserId = 0,
                chefName = p.TargetChefNames ?? "Assigned Chef",
                targetChefNames = p.TargetChefNames ?? "Assigned Chef",
                durationDays = p.DurationDays,
                amountPaid = p.AmountPaid,
                companyShare = p.CompanyShare,
                creatorShare = p.CreatorShare,
                paymentMethod = p.PaymentMethod ?? "UPI",
                paymentRef = p.PaymentRef ?? "DEMO_PAY",
                purchasedAt = p.PurchasedAt,
                expiresAt = p.ExpiresAt,
                status = p.ExpiresAt > now ? "Active" : "Expired",
                daysLeft = Math.Max(0, (int)Math.Ceiling((p.ExpiresAt - now).TotalDays)),
                isChefCreatorPlan = false
            };
        });

        var combined = creatorList.Concat(userPassList).OrderByDescending(x => x.purchasedAt).ToList();
        return Ok(combined);
    }

    [ApiExplorerSettings(IgnoreApi = true)]
    [HttpGet("chef-passes")]
    public async Task<IActionResult> GetChefPasses()
    {
        var users = await _db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
        var creatorPlans = await _db.ChefCreatorPlans.AsNoTracking().OrderByDescending(p => p.PurchasedAt).ToListAsync();
        var now = DateTime.UtcNow;

        var list = creatorPlans.Select(cp =>
        {
            users.TryGetValue(cp.ChefUserId, out var chef);
            return new
            {
                cp.Id,
                cp.ChefUserId,
                chefName = chef?.Name ?? $"Chef #{cp.ChefUserId}",
                chefEmail = chef?.Email ?? "",
                chefCity = chef?.City ?? "",
                chefProfileImageUrl = chef?.ProfileImageUrl ?? "",
                cp.PlanTier,
                cp.DurationDays,
                cp.AmountPaid,
                cp.PaymentMethod,
                cp.PaymentRef,
                cp.PurchasedAt,
                cp.ExpiresAt,
                status = cp.ExpiresAt > now ? "Active" : "Expired",
                daysLeft = Math.Max(0, (int)Math.Ceiling((cp.ExpiresAt - now).TotalDays))
            };
        });

        return Ok(list);
    }

    [ApiExplorerSettings(IgnoreApi = true)]
    [HttpGet("user-passes")]
    public async Task<IActionResult> GetUserPasses()
    {
        var users = await _db.Users.AsNoTracking().ToDictionaryAsync(u => u.Id);
        var passes = await _db.MembershipPasses.AsNoTracking().OrderByDescending(p => p.PurchasedAt).ToListAsync();
        var now = DateTime.UtcNow;

        var list = passes.Select(p =>
        {
            users.TryGetValue(p.BuyerUserId, out var buyer);
            return new
            {
                p.Id,
                p.BuyerUserId,
                buyerName = buyer?.Name ?? $"User #{p.BuyerUserId}",
                buyerEmail = buyer?.Email ?? "",
                p.PassType,
                chefIds = MonetizationService.ParseChefIds(p.TargetChefIdsJson),
                p.TargetChefNames,
                p.DurationDays,
                p.AmountPaid,
                p.CompanyShare,
                p.CreatorShare,
                p.PaymentMethod,
                p.PaymentRef,
                p.PurchasedAt,
                p.ExpiresAt,
                status = p.ExpiresAt > now ? "Active" : "Expired"
            };
        });

        return Ok(list);
    }

    [HttpDelete("user-passes/{id:int}")]
    public async Task<IActionResult> DeleteUserPass(int id)
    {
        var pass = await _db.MembershipPasses.FirstOrDefaultAsync(p => p.Id == id);
        if (pass == null) return NotFound(new { message = "Pass not found." });
        _db.MembershipPasses.Remove(pass);
        await _db.SaveChangesAsync();
        return Ok(new { success = true, message = $"Pass #{id} successfully deleted." });
    }

    [HttpPatch("payouts/{id:int}")]
    public async Task<IActionResult> ProcessPayout(int id, [FromBody] PayoutDecisionDto dto)
    {
        var req = await _db.ChefWithdrawalRequests.FirstOrDefaultAsync(w => w.Id == id);
        if (req == null) return NotFound(new { message = "Withdrawal request not found." });

        var decision = string.Equals(dto.Status, "Rejected", StringComparison.OrdinalIgnoreCase) ? "Rejected" : "Paid";
        req.Status = decision;
        req.TransactionRef = string.IsNullOrWhiteSpace(dto.TransactionRef) ? req.TransactionRef : dto.TransactionRef.Trim();
        req.AdminNote = string.IsNullOrWhiteSpace(dto.AdminNote) ? req.AdminNote : dto.AdminNote.Trim();
        req.ProcessedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return Ok(req);
    }

    [ApiExplorerSettings(IgnoreApi = true)]
    [HttpGet("ads")]
    public async Task<IActionResult> GetAllAds()
    {
        var ads = await _db.SponsoredAds
            .AsNoTracking()
            .OrderByDescending(a => a.CreatedAt)
            .Select(a => new
            {
                a.Id,
                a.Title,
                a.Description,
                imageUrl = ImageUploadService.ToPublicPath(a.ImageUrl),
                a.TargetUrl,
                a.CtaText,
                a.Placement,
                a.ChargeAmount,
                a.DurationDays,
                a.ImpressionsCount,
                a.ClicksCount,
                a.IsPublished,
                a.StartsAt,
                a.EndsAt,
                a.CreatedAt
            })
            .ToListAsync();

        return Ok(ads);
    }

    [ApiExplorerSettings(IgnoreApi = true)]
    [HttpPost("ads")]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> CreateAd([FromForm] AdminAdUploadRequest request, IWebHostEnvironment environment)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
            return BadRequest(new { message = "Ad title is required." });

        string imageUrl = request.ImageUrl ?? string.Empty;
        if (request.ImageFile != null)
            imageUrl = await ImageUploadService.SaveAsync(request.ImageFile, environment, Request, "ads");

        if (string.IsNullOrWhiteSpace(imageUrl))
            return BadRequest(new { message = "Please upload an Ad image or provide an image URL." });

        var days = Math.Clamp(request.DurationDays <= 0 ? 30 : request.DurationDays, 1, 365);
        var now = DateTime.UtcNow;
        var ad = new SponsoredAd
        {
            Title = request.Title.Trim(),
            Description = (request.Description ?? string.Empty).Trim(),
            ImageUrl = ImageUploadService.ToPublicPath(imageUrl),
            TargetUrl = (request.TargetUrl ?? string.Empty).Trim(),
            CtaText = string.IsNullOrWhiteSpace(request.CtaText) ? "Visit Sponsor" : request.CtaText.Trim(),
            Placement = string.IsNullOrWhiteSpace(request.Placement) ? "HomeBanner" : request.Placement.Trim(),
            ChargeAmount = Math.Max(0m, request.ChargeAmount),
            DurationDays = days,
            IsPublished = request.IsPublished,
            StartsAt = now,
            EndsAt = now.AddDays(days),
            CreatedAt = now
        };

        _db.SponsoredAds.Add(ad);
        await _db.SaveChangesAsync();

        return Ok(ad);
    }

    [ApiExplorerSettings(IgnoreApi = true)]
    [HttpPatch("ads/{id:int}")]
    public async Task<IActionResult> UpdateAd(int id, [FromBody] AdminAdPatchDto dto)
    {
        var ad = await _db.SponsoredAds.FirstOrDefaultAsync(a => a.Id == id);
        if (ad == null) return NotFound(new { message = "Ad not found." });

        if (dto.IsPublished.HasValue) ad.IsPublished = dto.IsPublished.Value;
        if (!string.IsNullOrWhiteSpace(dto.Title)) ad.Title = dto.Title.Trim();
        if (dto.Description != null) ad.Description = dto.Description.Trim();
        if (dto.TargetUrl != null) ad.TargetUrl = dto.TargetUrl.Trim();
        if (!string.IsNullOrWhiteSpace(dto.CtaText)) ad.CtaText = dto.CtaText.Trim();
        if (!string.IsNullOrWhiteSpace(dto.Placement)) ad.Placement = dto.Placement.Trim();
        if (dto.ChargeAmount.HasValue) ad.ChargeAmount = Math.Max(0m, dto.ChargeAmount.Value);
        if (dto.DurationDays.HasValue && dto.DurationDays.Value > 0)
        {
            ad.DurationDays = Math.Clamp(dto.DurationDays.Value, 1, 365);
            ad.EndsAt = ad.StartsAt.AddDays(ad.DurationDays);
        }

        await _db.SaveChangesAsync();
        return Ok(ad);
    }

    [ApiExplorerSettings(IgnoreApi = true)]
    [HttpDelete("ads/{id:int}")]
    public async Task<IActionResult> DeleteAd(int id)
    {
        var ad = await _db.SponsoredAds.FirstOrDefaultAsync(a => a.Id == id);
        if (ad == null) return NotFound(new { message = "Ad not found." });

        _db.SponsoredAds.Remove(ad);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    /// <summary>
    /// Returns all blocked user telemetry for admin audit and harassment monitoring.
    /// </summary>
    [HttpGet("moderation/blocked-users")]
    public async Task<IActionResult> GetBlockedUsersModeration()
    {
        var records = await _db.BlockedUsers.AsNoTracking()
            .OrderByDescending(b => b.CreatedAt)
            .ToListAsync();

        var userIds = records.Select(b => b.BlockerUserId).Concat(records.Select(b => b.BlockedUserId)).Distinct().ToList();
        var usersMap = await _db.Users.AsNoTracking()
            .Where(u => userIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id);

        var result = records.Select(b =>
        {
            usersMap.TryGetValue(b.BlockerUserId, out var blocker);
            usersMap.TryGetValue(b.BlockedUserId, out var blocked);
            return new
            {
                id = b.Id,
                blockerUserId = b.BlockerUserId,
                blockerName = blocker?.Name ?? "Unknown",
                blockerEmail = blocker?.Email ?? "",
                blockerRole = "User",
                blockedUserId = b.BlockedUserId,
                blockedName = blocked?.Name ?? "Unknown",
                blockedEmail = blocked?.Email ?? "",
                blockedRole = "User",
                reason = b.Reason,
                isActive = b.IsActive,
                createdAt = b.CreatedAt,
                unblockedAt = b.UnblockedAt
            };
        });

        return Ok(result);
    }
}
