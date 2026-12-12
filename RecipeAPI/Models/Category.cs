namespace RecipeAPI.Models;

public class Category
{
    public int Id { get; set; }
    public string Slug { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public bool Veg { get; set; }
    public string Img { get; set; } = string.Empty;
    public string? Desc { get; set; }
    public List<Recipe> Recipes { get; set; } = new();
}
