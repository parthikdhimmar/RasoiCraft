namespace RecipeAPI.DTOs;

public class RecipeViewRequest
{
    public int? ViewerUserId { get; set; }
    public string? ViewerSessionKey { get; set; }
}

