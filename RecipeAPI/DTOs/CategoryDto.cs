namespace RecipeAPI.DTOs;
public class CategoryDto
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public bool Veg { get; set; }
    public string Img { get; set; } = string.Empty;
    public string? Desc { get; set; }
}
