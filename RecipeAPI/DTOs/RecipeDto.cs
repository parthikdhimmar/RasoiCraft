namespace RecipeAPI.DTOs;

public class RecipeDto
{
    // Database numeric id. Useful for Swagger/admin screens.
    public int Id { get; set; }

    // Stable URL id used by frontend route: #/recipe/butter-chicken
    public string Slug { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Type { get; set; } = "veg";
    public string Section { get; set; } = "Main Course";

    // These flags are managed from Swagger/admin and control homepage sections.
    public bool IsTrending { get; set; }
    public bool IsHealthy { get; set; }
    public string HealthyStatus { get; set; } = "None"; // "None" | "Pending" | "Approved" | "Rejected"
    public string? HealthyReviewNote { get; set; }
    public DateTime? HealthyReviewedAt { get; set; }
    public bool? RequestHealthy { get; set; }
    public bool IsNewPick { get; set; }
    public bool IsVipOnly { get; set; }
    public string AccessTier { get; set; } = "Free";
    public string ImageUrl { get; set; } = string.Empty;

    // Owner details: Swagger will show which user added this recipe.
    public int? UserId { get; set; }
    public string? UserName { get; set; }
    public string? UserEmail { get; set; }
    public string? UserProfileImageUrl { get; set; }

    public int ViewsCount { get; set; }
    public int LikesCount { get; set; }
    public int FavoritesCount { get; set; }

    public List<string> Gallery { get; set; } = new();
    public int Minutes { get; set; }
    public int PrepMinutes { get; set; }
    public string Difficulty { get; set; } = "Easy";
    public int Servings { get; set; }
    public int Calories { get; set; }
    public int Protein { get; set; }
    public int Fat { get; set; }
    public int Carbs { get; set; }
    public List<string> Badges { get; set; } = new();
    public List<IngredientDto> Ingredients { get; set; } = new();
    public List<string> Instructions { get; set; } = new();
    public string? Tips { get; set; }
    public string? Chef { get; set; }
    public DateTime CreatedAt { get; set; }
}
