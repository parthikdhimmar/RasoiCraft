using System.Text.Json;

namespace RecipeAPI.DTOs;

public class CategoryImageUploadRequest
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public bool Veg { get; set; }
    public string? Desc { get; set; }
    public IFormFile? ImageFile { get; set; }
}

public class RecipeImageUploadRequest
{
    public string Slug { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Type { get; set; } = "";
    public string? VegCategory { get; set; }
    public string? NonVegCategory { get; set; }
    public string? Category { get; set; }
    public string Section { get; set; } = "Main Course";
    public bool? IsTrending { get; set; }
    public bool? IsHealthy { get; set; }
    public string? HealthyStatus { get; set; }
    public string? HealthyReviewNote { get; set; }
    public bool? RequestHealthy { get; set; }
    public bool? IsNewPick { get; set; }
    public bool? IsVipOnly { get; set; }
    public string? AccessTier { get; set; }
    public IFormFile? ImageFile { get; set; }
    public List<IFormFile> GalleryFiles { get; set; } = new();
    public string? UniqueId { get; set; }
    public int Minutes { get; set; }
    public int PrepMinutes { get; set; }
    public string Difficulty { get; set; } = "Easy";
    public int Servings { get; set; }
    public int Calories { get; set; }
    public int Protein { get; set; }
    public int Fat { get; set; }
    public int Carbs { get; set; }
    public string? BadgesJson { get; set; }
    public string IngredientsJson { get; set; } = "[]";
    public string InstructionsJson { get; set; } = "[]";
    public string? Tips { get; set; }
    public string? ExistingImagesJson { get; set; }
    public bool? ReplaceImages { get; set; }

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public RecipeDto ToDto(string imageUrl, List<string>? galleryUrls = null)
    {
        var reqHealthy = RequestHealthy ?? (IsHealthy == true || string.Equals(HealthyStatus, "Pending", StringComparison.OrdinalIgnoreCase));
        var status = !string.IsNullOrWhiteSpace(HealthyStatus)
            ? HealthyStatus
            : (reqHealthy ? "Pending" : (IsHealthy == true ? "Approved" : "None"));
        var isHealthyApproved = string.Equals(status, "Approved", StringComparison.OrdinalIgnoreCase);

        return new RecipeDto
        {
            Slug = Slug,
            Name = Name,
            Category = !string.IsNullOrWhiteSpace(Category)
                ? Category
                : (!string.IsNullOrWhiteSpace(VegCategory) ? VegCategory : NonVegCategory ?? string.Empty),
            Type = Type,
            Section = Section,
            IsTrending = IsTrending ?? false,
            IsHealthy = isHealthyApproved,
            HealthyStatus = status,
            HealthyReviewNote = HealthyReviewNote,
            RequestHealthy = reqHealthy,
            IsNewPick = IsNewPick ?? false,
            AccessTier = Services.RecipeService.NormalizeAccessTier(AccessTier, IsVipOnly ?? false),
            IsVipOnly = (IsVipOnly ?? false) || !string.Equals(Services.RecipeService.NormalizeAccessTier(AccessTier, IsVipOnly ?? false), "Free", StringComparison.OrdinalIgnoreCase),
            ImageUrl = imageUrl,
            Minutes = Minutes,
            PrepMinutes = PrepMinutes,
            Difficulty = Difficulty,
            Servings = Servings,
            Calories = Calories,
            Protein = Protein,
            Fat = Fat,
            Carbs = Carbs,
            Gallery = galleryUrls ?? new List<string>(),
            Badges = ParseBadges(BadgesJson),
            Ingredients = Read<List<IngredientDto>>(IngredientsJson)
                            .Where(i => !string.IsNullOrWhiteSpace(i.Name) || !string.IsNullOrWhiteSpace(i.Qty))
                            .ToList(),
            Instructions = Read<List<string>>(InstructionsJson),
            Tips = Tips,
        };
    }

    public static List<string> ParseBadges(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return new List<string>();
        value = value.Trim();
        if (value.StartsWith("[") && value.EndsWith("]"))
        {
            try
            {
                var list = JsonSerializer.Deserialize<List<string>>(value, JsonOptions);
                if (list != null && list.Count > 0)
                    return list.Where(s => !string.IsNullOrWhiteSpace(s)).Select(s => s.Trim()).ToList();
            }
            catch { }
        }
        return value.Split(new[] { ',', '\n', '\r', '|' }, StringSplitOptions.RemoveEmptyEntries)
                    .Select(s => s.Trim().Trim('"', '\''))
                    .Where(s => !string.IsNullOrWhiteSpace(s))
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .ToList();
    }

    private static T Read<T>(string? value) where T : new()
    {
        if (string.IsNullOrWhiteSpace(value)) return new T();
        try { return JsonSerializer.Deserialize<T>(value, JsonOptions) ?? new T(); }
        catch (JsonException) { return new T(); }
    }
}
