using RecipeAPI.DTOs;
using RecipeAPI.Interfaces;
using RecipeAPI.Models;
using RecipeAPI.Repository;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace RecipeAPI.Services;

public class RecipeService : IRecipeService
{
    private readonly RecipeRepository _repo;

    public RecipeService(RecipeRepository repo)
    {
        _repo = repo;
    }

    public async Task<List<RecipeDto>> GetAllAsync()
    {
        var recipes = await _repo.GetAllAsync();
        var viewsMap = await _repo.GetViewsCountMapAsync();
        var likesMap = await _repo.GetLikesCountMapAsync();
        var favsMap = await _repo.GetFavoritesCountMapAsync();

        return recipes.Select(r =>
        {
            var dto = ToDto(r);
            dto.ViewsCount = viewsMap.TryGetValue(r.Id, out var vc) ? vc : 0;
            dto.LikesCount = likesMap.TryGetValue(r.Id, out var lc) ? lc : 0;
            dto.FavoritesCount = favsMap.TryGetValue(r.Id, out var fc) ? fc : 0;
            return dto;
        }).ToList();
    }

    // Supports both /api/Recipes/1 and /api/Recipes/butter-chicken
    public async Task<RecipeDto?> GetBySlugAsync(string idOrSlug)
    {
        var recipe = await _repo.GetBySlugAsync(idOrSlug);
        if (recipe == null) return null;
        var dto = ToDto(recipe);
        dto.ViewsCount = await _repo.GetViewsCountAsync(recipe.Id);
        dto.LikesCount = await _repo.GetLikesCountAsync(recipe.Id);
        dto.FavoritesCount = await _repo.GetFavoritesCountAsync(recipe.Id);
        return dto;
    }

    public static string NormalizeAccessTier(string? tier, bool isVipOnly)
    {
        if (!string.IsNullOrWhiteSpace(tier))
        {
            var t = tier.Trim().ToLowerInvariant();
            if (t == "gold") return "Gold";
            if (t == "vip" || t == "exclusive" || t == "subscription") return "Vip";
            if (t == "free") return "Free";
        }
        return isVipOnly ? "Vip" : "Free";
    }

    public async Task<RecipeDto> AddAsync(RecipeDto dto)
    {
        var slug = !string.IsNullOrWhiteSpace(dto.Slug) ? dto.Slug : Slug(dto.Name);
        var tier = NormalizeAccessTier(dto.AccessTier, dto.IsVipOnly);

        var status = !string.IsNullOrWhiteSpace(dto.HealthyStatus)
            ? dto.HealthyStatus
            : (dto.RequestHealthy == true || dto.IsHealthy ? "Pending" : "None");
        var isHealthy = string.Equals(status, "Approved", StringComparison.OrdinalIgnoreCase);

        var badges = dto.Badges ?? new List<string>();
        if (!isHealthy)
        {
            badges = badges.Where(b => !string.Equals(b, "healthy", StringComparison.OrdinalIgnoreCase)).ToList();
        }
        else if (!badges.Any(b => string.Equals(b, "healthy", StringComparison.OrdinalIgnoreCase)))
        {
            badges.Add("healthy");
        }

        var recipe = new Recipe
        {
            Slug = slug,
            Name = dto.Name,
            Category = dto.Category,
            Type = dto.Type,
            Section = dto.Section,
            IsTrending = dto.IsTrending,
            IsHealthy = isHealthy,
            HealthyStatus = status,
            HealthyReviewNote = dto.HealthyReviewNote,
            HealthyReviewedAt = dto.HealthyReviewedAt,
            IsNewPick = dto.IsNewPick,
            AccessTier = tier,
            IsVipOnly = tier != "Free",
            ImageUrl = ImageUploadService.ToPublicPath(dto.ImageUrl),
            UserId = dto.UserId,
            UserName = dto.UserName,
            UserEmail = dto.UserEmail,
            Minutes = dto.Minutes,
            PrepMinutes = dto.PrepMinutes,
            Difficulty = dto.Difficulty,
            Servings = dto.Servings,
            Calories = dto.Calories,
            Protein = dto.Protein,
            Fat = dto.Fat,
            Carbs = dto.Carbs,
            GalleryJson = JsonSerializer.Serialize(dto.Gallery),
            BadgesJson = JsonSerializer.Serialize(badges),
            IngredientsJson = JsonSerializer.Serialize(dto.Ingredients),
            InstructionsJson = JsonSerializer.Serialize(dto.Instructions),
            Tips = dto.Tips,
            Chef = dto.Chef
        };

        await _repo.AddAsync(recipe);
        return ToDto(recipe);
    }

    public async Task<RecipeDto?> UpdateAsync(string idOrSlug, RecipeDto dto)
    {
        var recipe = await _repo.GetBySlugAsync(idOrSlug);
        if (recipe == null) return null;

        var tier = NormalizeAccessTier(dto.AccessTier, dto.IsVipOnly);
        recipe.Slug = !string.IsNullOrWhiteSpace(dto.Slug) ? dto.Slug : recipe.Slug;
        recipe.Name = dto.Name;
        recipe.Category = dto.Category;
        recipe.Type = dto.Type;
        recipe.Section = dto.Section;
        recipe.IsTrending = dto.IsTrending;

        if (!string.IsNullOrWhiteSpace(dto.HealthyStatus))
        {
            if (string.Equals(dto.HealthyStatus, "OptedOut", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(dto.HealthyStatus, "None", StringComparison.OrdinalIgnoreCase) || 
                dto.RequestHealthy == false)
            {
                bool wasReviewable = recipe.IsHealthy || 
                                     string.Equals(recipe.HealthyStatus, "Approved", StringComparison.OrdinalIgnoreCase) || 
                                     string.Equals(recipe.HealthyStatus, "Pending", StringComparison.OrdinalIgnoreCase) ||
                                     string.Equals(recipe.HealthyStatus, "OptedOut", StringComparison.OrdinalIgnoreCase);

                if (wasReviewable || string.Equals(dto.HealthyStatus, "OptedOut", StringComparison.OrdinalIgnoreCase))
                {
                    recipe.HealthyStatus = "OptedOut";
                    recipe.HealthyReviewNote = "Healthy Choice certification turned off by author during recipe update.";
                    recipe.HealthyReviewedAt = DateTime.UtcNow;
                }
                else
                {
                    recipe.HealthyStatus = "None";
                    recipe.HealthyReviewNote = null;
                }
                recipe.IsHealthy = false;
            }
            else if (string.Equals(dto.HealthyStatus, "Approved", StringComparison.OrdinalIgnoreCase))
            {
                recipe.HealthyStatus = "Approved";
                recipe.IsHealthy = true;
            }
            else if (string.Equals(dto.HealthyStatus, "Pending", StringComparison.OrdinalIgnoreCase) || dto.RequestHealthy == true)
            {
                if (!string.Equals(recipe.HealthyStatus, "Approved", StringComparison.OrdinalIgnoreCase))
                {
                    recipe.HealthyStatus = "Pending";
                    recipe.IsHealthy = false;
                }
            }
            else
            {
                recipe.HealthyStatus = dto.HealthyStatus;
                recipe.IsHealthy = string.Equals(dto.HealthyStatus, "Approved", StringComparison.OrdinalIgnoreCase);
            }
        }
        else if (dto.RequestHealthy.HasValue)
        {
            if (!dto.RequestHealthy.Value)
            {
                bool wasReviewable = recipe.IsHealthy || 
                                     string.Equals(recipe.HealthyStatus, "Approved", StringComparison.OrdinalIgnoreCase) || 
                                     string.Equals(recipe.HealthyStatus, "Pending", StringComparison.OrdinalIgnoreCase) ||
                                     string.Equals(recipe.HealthyStatus, "OptedOut", StringComparison.OrdinalIgnoreCase);

                if (wasReviewable)
                {
                    recipe.HealthyStatus = "OptedOut";
                    recipe.HealthyReviewNote = "Healthy Choice certification turned off by author during recipe update.";
                    recipe.HealthyReviewedAt = DateTime.UtcNow;
                }
                else
                {
                    recipe.HealthyStatus = "None";
                    recipe.HealthyReviewNote = null;
                }
                recipe.IsHealthy = false;
            }
            else if (!string.Equals(recipe.HealthyStatus, "Approved", StringComparison.OrdinalIgnoreCase))
            {
                recipe.HealthyStatus = "Pending";
                recipe.IsHealthy = false;
            }
        }

        if (!string.IsNullOrWhiteSpace(dto.HealthyReviewNote) && !string.Equals(recipe.HealthyStatus, "OptedOut", StringComparison.OrdinalIgnoreCase))
        {
            recipe.HealthyReviewNote = dto.HealthyReviewNote;
        }

        recipe.IsNewPick = dto.IsNewPick;
        recipe.AccessTier = tier;
        recipe.IsVipOnly = tier != "Free";
        recipe.ImageUrl = ImageUploadService.ToPublicPath(dto.ImageUrl);
        recipe.UserName = string.IsNullOrWhiteSpace(dto.UserName) ? recipe.UserName : dto.UserName;
        recipe.UserEmail = string.IsNullOrWhiteSpace(dto.UserEmail) ? recipe.UserEmail : dto.UserEmail;
        recipe.Minutes = dto.Minutes;
        recipe.PrepMinutes = dto.PrepMinutes;
        recipe.Difficulty = dto.Difficulty;
        recipe.Servings = dto.Servings;
        recipe.Calories = dto.Calories;
        recipe.Protein = dto.Protein;
        recipe.Fat = dto.Fat;
        recipe.Carbs = dto.Carbs;
        recipe.GalleryJson = JsonSerializer.Serialize(dto.Gallery);

        var badges = dto.Badges ?? new List<string>();
        if (!recipe.IsHealthy)
        {
            badges = badges.Where(b => !string.Equals(b, "healthy", StringComparison.OrdinalIgnoreCase)).ToList();
        }
        else if (!badges.Any(b => string.Equals(b, "healthy", StringComparison.OrdinalIgnoreCase)))
        {
            badges.Add("healthy");
        }
        recipe.BadgesJson = JsonSerializer.Serialize(badges);
        recipe.IngredientsJson = JsonSerializer.Serialize(dto.Ingredients);
        recipe.InstructionsJson = JsonSerializer.Serialize(dto.Instructions);
        recipe.Tips = dto.Tips;
        recipe.Chef = dto.Chef;

        await _repo.SaveChangesAsync();
        return ToDto(recipe);
    }

    public async Task<bool> DeleteAsync(string idOrSlug)
    {
        var recipe = await _repo.GetBySlugAsync(idOrSlug);
        if (recipe == null) return false;

        await _repo.DeleteAsync(recipe);
        return true;
    }

    private static RecipeDto ToDto(Recipe recipe)
    {
        var tier = NormalizeAccessTier(recipe.AccessTier, recipe.IsVipOnly);
        return new RecipeDto
        {
            Id = recipe.Id,
            Slug = recipe.Slug,
            Name = recipe.Name,
            Category = recipe.Category,
            Type = recipe.Type,
            Section = recipe.Section,
            IsTrending = recipe.IsTrending,
            IsHealthy = recipe.IsHealthy,
            HealthyStatus = !string.IsNullOrWhiteSpace(recipe.HealthyStatus) ? recipe.HealthyStatus : (recipe.IsHealthy ? "Approved" : "None"),
            HealthyReviewNote = recipe.HealthyReviewNote,
            HealthyReviewedAt = recipe.HealthyReviewedAt,
            RequestHealthy = string.Equals(recipe.HealthyStatus, "Pending", StringComparison.OrdinalIgnoreCase) || recipe.IsHealthy,
            IsNewPick = recipe.IsNewPick,
            AccessTier = tier,
            IsVipOnly = tier != "Free",
            ImageUrl = ImageUploadService.ToPublicPath(recipe.ImageUrl),
            UserId = recipe.UserId,
            UserName = recipe.UserName ?? recipe.User?.Name,
            UserEmail = recipe.UserEmail ?? recipe.User?.Email,
            UserProfileImageUrl = recipe.User?.ProfileImageUrl != null ? ImageUploadService.ToPublicPath(recipe.User.ProfileImageUrl) : null,
            Gallery = (Read<List<string>>(recipe.GalleryJson) ?? new()).Select(ImageUploadService.ToPublicPath).ToList(),
            Minutes = recipe.Minutes,
            PrepMinutes = recipe.PrepMinutes,
            Difficulty = recipe.Difficulty,
            Servings = recipe.Servings,
            Calories = recipe.Calories,
            Protein = recipe.Protein,
            Fat = recipe.Fat,
            Carbs = recipe.Carbs,
            Badges = Read<List<string>>(recipe.BadgesJson) ?? new(),
            Ingredients = Read<List<IngredientDto>>(recipe.IngredientsJson) ?? new(),
            Instructions = Read<List<string>>(recipe.InstructionsJson) ?? new(),
            Tips = recipe.Tips,
            Chef = recipe.Chef,
            CreatedAt = recipe.CreatedAt
        };
    }

    private static T? Read<T>(string json)
    {
        try
        {
            return JsonSerializer.Deserialize<T>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
        }
        catch
        {
            return default;
        }
    }

    private static string Slug(string text)
    {
        return Regex.Replace(text.ToLower().Trim(), "[^a-z0-9]+", "-").Trim('-');
    }
}
