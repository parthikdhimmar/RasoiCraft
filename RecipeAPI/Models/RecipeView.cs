namespace RecipeAPI.Models;

public class RecipeView
{
    public int Id { get; set; }
    public int RecipeId { get; set; }
    public int? ViewerUserId { get; set; }
    public string ViewerKey { get; set; } = string.Empty;
    public DateTime ViewedAt { get; set; } = DateTime.UtcNow;
}

