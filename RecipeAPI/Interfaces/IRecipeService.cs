using RecipeAPI.DTOs;

namespace RecipeAPI.Interfaces;

public interface IRecipeService
{
    Task<List<RecipeDto>> GetAllAsync();
    Task<RecipeDto?> GetBySlugAsync(string idOrSlug);
    Task<RecipeDto> AddAsync(RecipeDto dto);
    Task<RecipeDto?> UpdateAsync(string idOrSlug, RecipeDto dto);
    Task<bool> DeleteAsync(string idOrSlug);
}
