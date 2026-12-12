namespace RecipeAPI.Models;

public class Recipe
{
    public int Id { get; set; }
    public string Slug { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Type { get; set; } = "veg";
    public string Section { get; set; } = "Main Course";
    public bool IsTrending { get; set; }
    public bool IsHealthy { get; set; }
    public string HealthyStatus { get; set; } = "None"; // "None" | "Pending" | "Approved" | "Rejected"
    public string? HealthyReviewNote { get; set; }
    public DateTime? HealthyReviewedAt { get; set; }
    public bool IsNewPick { get; set; }
    public bool IsVipOnly { get; set; }
    public string AccessTier { get; set; } = "Free";
    public string ImageUrl { get; set; } = string.Empty;
    public int? UserId { get; set; }
    public string? UserName { get; set; }
    public string? UserEmail { get; set; }
    public User? User { get; set; }
    public int Minutes { get; set; }
    public int PrepMinutes { get; set; }
    public string Difficulty { get; set; } = "Easy";
    public int Servings { get; set; }
    public int Calories { get; set; }
    public int Protein { get; set; }
    public int Fat { get; set; }
    public int Carbs { get; set; }
    public string BadgesJson { get; set; } = "[]";
    public string GalleryJson { get; set; } = "[]";
    public string IngredientsJson { get; set; } = "[]";
    public string InstructionsJson { get; set; } = "[]";
    public string? Tips { get; set; }
    public string? Chef { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<Review> Reviews { get; set; } = new();
    public List<Favourite> Favourites { get; set; } = new();
    public List<RecipeImage> Images { get; set; } = new();
}
