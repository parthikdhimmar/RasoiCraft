using System.ComponentModel.DataAnnotations;

namespace RecipeAPI.DTOs;

public sealed class UpdateUserDto
{
    [StringLength(100)]
    public string? Name { get; set; }

    [EmailAddress, StringLength(200)]
    public string? Email { get; set; }

    [StringLength(30)]
    public string? Phone { get; set; }

    [StringLength(100)]
    public string? City { get; set; }

    public List<string>? CookingInterests { get; set; }

    [StringLength(50)]
    public string? DietaryPreference { get; set; }

    public string? ProfileImageUrl { get; set; }
}
