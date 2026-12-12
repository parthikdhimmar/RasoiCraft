namespace RecipeAPI.Models;

public class RecipeLike
{
    public int Id { get; set; }
    public int RecipeId { get; set; }
    public int UserId { get; set; }
    public string? UserName { get; set; }
    public DateTime LikedAt { get; set; } = DateTime.UtcNow;
}
