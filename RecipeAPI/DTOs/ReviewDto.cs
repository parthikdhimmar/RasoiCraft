namespace RecipeAPI.DTOs;

public class ReviewDto
{
    public int Id { get; set; }
    public int RecipeId { get; set; }
    public string? RecipeSlug { get; set; }
    public int Rating { get; set; }
    public string Comment { get; set; } = string.Empty;
    public int UserId { get; set; }
    public string? UserName { get; set; }
    public string? UserEmail { get; set; }
    public DateTime CreatedAt { get; set; }
}
