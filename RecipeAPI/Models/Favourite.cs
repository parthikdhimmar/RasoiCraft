namespace RecipeAPI.Models;
public class Favourite
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User? User { get; set; }
    public int RecipeId { get; set; }
    public Recipe? Recipe { get; set; }
}
