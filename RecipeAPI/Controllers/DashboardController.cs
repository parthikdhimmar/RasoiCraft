using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RecipeAPI.Data;
namespace RecipeAPI.Controllers;
[ApiController]
[Route("api/[controller]")]
public class DashboardController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    public DashboardController(ApplicationDbContext db)=>_db=db;
    [HttpGet]
    public async Task<IActionResult> Get() => Ok(new
    {
        recipes = await _db.Recipes.CountAsync(),
        categories = await _db.Categories.CountAsync(),
        users = await _db.Users.CountAsync(),
        reviews = await _db.Reviews.CountAsync(),
        favourites = await _db.Favourites.CountAsync(),
        trending = await _db.Recipes.CountAsync(r => r.IsTrending),
        healthy = await _db.Recipes.CountAsync(r => r.IsHealthy),
        contact = await _db.ContactMessages.CountAsync(),
        unreadContact = await _db.ContactMessages.CountAsync(m => !m.IsRead),
        subscribers = await _db.ChefSubscriptions.CountAsync(),
        views = await _db.RecipeViews.CountAsync()
    });
}
