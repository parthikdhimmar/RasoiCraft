using Microsoft.EntityFrameworkCore;
using RecipeAPI.Data;
using RecipeAPI.DTOs;
using RecipeAPI.Interfaces;
using RecipeAPI.Models;

namespace RecipeAPI.Services;

public class ReviewService : IReviewService
{
    private readonly ApplicationDbContext _db;

    public ReviewService(ApplicationDbContext db)
    {
        _db = db;
        DatabaseSchemaFixer.Apply(_db);
    }

    public async Task<List<ReviewDto>> GetAllAsync()
    {
        return await _db.Reviews
            .Include(x => x.User)
            .Include(x => x.Recipe)
            .OrderByDescending(x => x.CreatedAt)
            .Select(x => ToDto(x))
            .ToListAsync();
    }

    public async Task<List<ReviewDto>> GetByRecipeAsync(int recipeId)
    {
        return await _db.Reviews
            .Include(x => x.User)
            .Include(x => x.Recipe)
            .Where(x => x.RecipeId == recipeId)
            .OrderByDescending(x => x.CreatedAt)
            .Select(x => ToDto(x))
            .ToListAsync();
    }

    public async Task<List<ReviewDto>> GetByRecipeSlugAsync(string slug)
    {
        var recipe = await _db.Recipes.FirstOrDefaultAsync(r => r.Slug == slug);
        if (recipe == null) return new List<ReviewDto>();
        return await GetByRecipeAsync(recipe.Id);
    }

    public async Task<ReviewDto> AddAsync(int userId, ReviewDto dto)
    {
        var recipeId = dto.RecipeId;

        if (recipeId <= 0 && !string.IsNullOrWhiteSpace(dto.RecipeSlug))
        {
            var recipe = await _db.Recipes.FirstOrDefaultAsync(r => r.Slug == dto.RecipeSlug);
            if (recipe == null) throw new Exception("Recipe not found");
            recipeId = recipe.Id;
        }

        if (recipeId <= 0)
        {
            throw new Exception("RecipeId or RecipeSlug is required");
        }

        var review = new Review
        {
            UserId = userId,
            RecipeId = recipeId,
            Rating = dto.Rating,
            Comment = dto.Comment,
            UserName = dto.UserName,
            UserEmail = dto.UserEmail
        };

        _db.Reviews.Add(review);
        await _db.SaveChangesAsync();

        await _db.Entry(review).Reference(x => x.User).LoadAsync();
        await _db.Entry(review).Reference(x => x.Recipe).LoadAsync();

        return ToDto(review);
    }

    public async Task<ReviewDto?> UpdateAsync(int id, ReviewDto dto)
    {
        var review = await _db.Reviews
            .Include(x => x.User)
            .Include(x => x.Recipe)
            .FirstOrDefaultAsync(x => x.Id == id);

        if (review == null) return null;

        if (dto.Rating > 0) review.Rating = dto.Rating;
        if (!string.IsNullOrWhiteSpace(dto.Comment)) review.Comment = dto.Comment;
        if (!string.IsNullOrWhiteSpace(dto.UserName)) review.UserName = dto.UserName;
        if (!string.IsNullOrWhiteSpace(dto.UserEmail)) review.UserEmail = dto.UserEmail;

        await _db.SaveChangesAsync();
        return ToDto(review);
    }

    public async Task<bool> DeleteAsync(int id)
    {
        var review = await _db.Reviews.FirstOrDefaultAsync(x => x.Id == id);
        if (review == null) return false;

        _db.Reviews.Remove(review);
        await _db.SaveChangesAsync();
        return true;
    }

    private static ReviewDto ToDto(Review review)
    {
        return new ReviewDto
        {
            Id = review.Id,
            RecipeId = review.RecipeId,
            RecipeSlug = review.Recipe?.Slug,
            Rating = review.Rating,
            UserId = review.UserId,
            Comment = review.Comment,
            UserName = review.UserName ?? (review.User == null ? "User" : review.User.Name),
            UserEmail = review.UserEmail ?? review.User?.Email,
            CreatedAt = review.CreatedAt
        };
    }
}
