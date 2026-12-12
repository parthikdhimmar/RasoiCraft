namespace RecipeAPI.Models;
public class RecipeImage
{
    public int Id { get; set; }
    public string ImageUrl { get; set; } = string.Empty;
    public int RecipeId { get; set; }
    public Recipe? Recipe { get; set; }
}
