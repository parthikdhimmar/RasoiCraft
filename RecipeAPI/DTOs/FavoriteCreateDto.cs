using System.ComponentModel.DataAnnotations;

namespace RecipeAPI.DTOs;

public sealed class FavouriteCreateDto
{
    [Range(1, int.MaxValue)]
    public int UserId { get; set; }

    [Range(1, int.MaxValue)]
    public int RecipeId { get; set; }
}