using System.ComponentModel.DataAnnotations;

namespace RecipeAPI.DTOs;

public sealed class SignupDto
{
    [Required, StringLength(100)]
    public string Name { get; set; } = string.Empty;

    [Required, EmailAddress, StringLength(200)]
    public string Email { get; set; } = string.Empty;

    [Required, StringLength(200, MinimumLength = 6)]
    public string Password { get; set; } = string.Empty;

    [StringLength(30)]
    public string? Phone { get; set; }

    [StringLength(100)]
    public string? City { get; set; }

    public List<string> CookingInterests { get; set; } = new();

    [StringLength(50)]
    public string? DietaryPreference { get; set; }

    [Range(typeof(bool), "true", "true", ErrorMessage = "You must accept the Terms & Privacy Agreement.")]
    public bool TermsAccepted { get; set; }
}
