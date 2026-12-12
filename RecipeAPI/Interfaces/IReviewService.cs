using RecipeAPI.DTOs;

namespace RecipeAPI.Interfaces;

public interface IReviewService
{
    Task<List<ReviewDto>> GetAllAsync();
    Task<List<ReviewDto>> GetByRecipeAsync(int recipeId);
    Task<List<ReviewDto>> GetByRecipeSlugAsync(string slug);
    Task<ReviewDto> AddAsync(int userId, ReviewDto dto);
    Task<ReviewDto?> UpdateAsync(int id, ReviewDto dto);
    Task<bool> DeleteAsync(int id);
}
