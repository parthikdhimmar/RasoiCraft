namespace RecipeAPI.Models;

public class Notification
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public int ChefUserId { get; set; }
    public int RecipeId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string Link { get; set; } = string.Empty;
    public string Type { get; set; } = "free_recipe"; // free_recipe | exclusive_recipe | membership
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
