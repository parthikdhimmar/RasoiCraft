using System.Text.Json;
using RecipeAPI.Models;

namespace RecipeAPI.DTOs;

public sealed class UserResponseDto
{
    public int Id { get; init; }
    public string UniqueId { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string? Phone { get; init; }
    public string? City { get; init; }
    public List<string> CookingInterests { get; init; } = new();
    public string? DietaryPreference { get; init; }
    public string? ProfileImageUrl { get; init; }
    public int RecipesCount { get; init; }
    public int FavouritesCount { get; init; }
    public int ViewsCount { get; init; }
    public int SubscribersCount { get; init; }
    public bool TermsAccepted { get; init; }
    public DateTime CreatedAt { get; init; }

    public static UserResponseDto FromUser(
        User user,
        int recipesCount = 0,
        int favouritesCount = 0,
        int viewsCount = 0,
        int subscribersCount = 0)
    {
        List<string> interests;
        try
        {
            interests = JsonSerializer.Deserialize<List<string>>(user.CookingInterestsJson ?? "[]") ?? new();
        }
        catch (JsonException)
        {
            interests = new();
        }

        return new UserResponseDto
        {
            Id = user.Id,
            UniqueId = user.UniqueId,
            Name = user.Name,
            Email = user.Email,
            Phone = user.Phone,
            City = user.City,
            CookingInterests = interests,
            DietaryPreference = user.DietaryPreference,
            ProfileImageUrl = user.ProfileImageUrl,
            RecipesCount = recipesCount,
            FavouritesCount = favouritesCount,
            ViewsCount = viewsCount,
            SubscribersCount = subscribersCount,
            TermsAccepted = user.TermsAccepted,
            CreatedAt = user.CreatedAt
        };
    }
}
