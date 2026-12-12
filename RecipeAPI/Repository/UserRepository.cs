using Microsoft.EntityFrameworkCore;
using RecipeAPI.Data;
using RecipeAPI.Models;

namespace RecipeAPI.Repository;

public class UserRepository
{
    private readonly ApplicationDbContext _db;

    public UserRepository(ApplicationDbContext db) => _db = db;

    public Task<List<User>> GetAllAsync()
        => _db.Users.OrderByDescending(x => x.CreatedAt).ToListAsync();

    public Task<User?> GetByEmailAsync(string email)
    {
        var clean = (email ?? string.Empty).Trim().ToLower();
        return _db.Users.FirstOrDefaultAsync(x => x.Email.ToLower() == clean);
    }

    public Task<User?> GetByIdAsync(int id)
        => _db.Users.FindAsync(id).AsTask();

    public async Task<User> AddAsync(User user)
    {
        _db.Users.Add(user);
        await _db.SaveChangesAsync();
        return user;
    }

    /* =========================================================
       FINAL USER SAVE CHANGES
    ========================================================= */
    public async Task SaveChangesAsync()
    {
        await _db.SaveChangesAsync();
    }

    /* =========================================================
       FINAL USER DELETE
    ========================================================= */
    public async Task DeleteAsync(User user)
    {
        _db.Users.Remove(user);
        await _db.SaveChangesAsync();
    }
}