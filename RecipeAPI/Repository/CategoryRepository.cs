using Microsoft.EntityFrameworkCore;
using RecipeAPI.Data;
using RecipeAPI.Models;

namespace RecipeAPI.Repository;

public class CategoryRepository
{
    private readonly ApplicationDbContext _db;

    public CategoryRepository(ApplicationDbContext db) => _db = db;

    public Task<List<Category>> GetAllAsync()
        => _db.Categories.ToListAsync();

    public Task<Category?> GetBySlugAsync(string slug)
        => _db.Categories.FirstOrDefaultAsync(x => x.Slug == slug);

    /* =========================================================
       FINAL CATEGORY ADD
    ========================================================= */
    public async Task<Category> AddAsync(Category category)
    {
        _db.Categories.Add(category);
        await _db.SaveChangesAsync();
        return category;
    }

    /* =========================================================
       FINAL CATEGORY SAVE
    ========================================================= */
    public async Task SaveChangesAsync()
    {
        await _db.SaveChangesAsync();
    }

    /* =========================================================
       FINAL CATEGORY DELETE
    ========================================================= */
    public async Task DeleteAsync(Category category)
    {
        _db.Categories.Remove(category);
        await _db.SaveChangesAsync();
    }
}