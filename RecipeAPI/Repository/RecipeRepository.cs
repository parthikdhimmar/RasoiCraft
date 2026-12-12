using Microsoft.EntityFrameworkCore;
using RecipeAPI.Data;
using RecipeAPI.Models;

namespace RecipeAPI.Repository;

public class RecipeRepository
{
    private readonly ApplicationDbContext _db;

    public RecipeRepository(ApplicationDbContext db)
    {
        _db = db;
        DatabaseSchemaFixer.Apply(_db);
    }

    public Task<List<Recipe>> GetAllAsync()
    {
        return _db.Recipes
            .Include(x => x.User)
            .OrderBy(x => x.Id)
            .ToListAsync();
    }

    // Supports both numeric database id and slug.
    public Task<Recipe?> GetByIdOrSlugAsync(string idOrSlug)
    {
        if (string.IsNullOrWhiteSpace(idOrSlug)) return Task.FromResult<Recipe?>(null);
        var key = idOrSlug.Trim();

        if (int.TryParse(key, out var numberId))
        {
            return _db.Recipes
                .Include(x => x.User)
                .FirstOrDefaultAsync(x => x.Id == numberId);
        }

        var lower = key.ToLower();
        return _db.Recipes
            .Include(x => x.User)
            .FirstOrDefaultAsync(x => x.Slug == key || x.Slug.ToLower() == lower);
    }

    public async Task<Dictionary<int, int>> GetViewsCountMapAsync()
    {
        return await _db.RecipeViews
            .GroupBy(v => v.RecipeId)
            .Select(g => new { RecipeId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.RecipeId, x => x.Count);
    }

    public async Task<Dictionary<int, int>> GetLikesCountMapAsync()
    {
        return await _db.RecipeLikes
            .GroupBy(l => l.RecipeId)
            .Select(g => new { RecipeId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.RecipeId, x => x.Count);
    }

    public async Task<Dictionary<int, int>> GetFavoritesCountMapAsync()
    {
        return await _db.Favourites
            .GroupBy(f => f.RecipeId)
            .Select(g => new { RecipeId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.RecipeId, x => x.Count);
    }

    public async Task<int> GetViewsCountAsync(int recipeId)
    {
        return await _db.RecipeViews.CountAsync(v => v.RecipeId == recipeId);
    }

    public async Task<int> GetLikesCountAsync(int recipeId)
    {
        return await _db.RecipeLikes.CountAsync(l => l.RecipeId == recipeId);
    }

    public async Task<int> GetFavoritesCountAsync(int recipeId)
    {
        return await _db.Favourites.CountAsync(f => f.RecipeId == recipeId);
    }

    // Old name kept so old code still compiles.
    public Task<Recipe?> GetBySlugAsync(string slug)
    {
        return GetByIdOrSlugAsync(slug);
    }

    public async Task<Recipe> AddAsync(Recipe recipe)
    {
        _db.Recipes.Add(recipe);
        await _db.SaveChangesAsync();
        return recipe;
    }

    public async Task SaveChangesAsync()
    {
        await _db.SaveChangesAsync();
    }

    public async Task DeleteAsync(Recipe recipe)
    {
        _db.Recipes.Remove(recipe);
        await _db.SaveChangesAsync();
    }
}
