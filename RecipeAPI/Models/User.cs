namespace RecipeAPI.Models;

public class User
{
    public int Id { get; set; }
    public string UniqueId { get; set; } = Guid.NewGuid().ToString("N");
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? City { get; set; }
    public string CookingInterestsJson { get; set; } = "[]";
    public string? DietaryPreference { get; set; }
    public string? ProfileImageUrl { get; set; }
    public bool TermsAccepted { get; set; }
    public DateTime? LastActiveAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<Recipe> Recipes { get; set; } = new();
    public List<Review> Reviews { get; set; } = new();
    public List<Favourite> Favourites { get; set; } = new();
    public List<MealPlan> MealPlans { get; set; } = new();
}
