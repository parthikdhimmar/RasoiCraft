using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RecipeAPI.Data;
using RecipeAPI.DTOs;
using RecipeAPI.Models;

namespace RecipeAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
[Route("api/Favorites")]
public sealed class FavouritesController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public FavouritesController(
        ApplicationDbContext context)
    {
        _context = context;
    }

    // GET: api/Favourites?userId=1
    [HttpGet]
    public async Task<ActionResult<List<Favourite>>> GetAll([FromQuery] int? userId)
    {
        var query = _context.Favourites.AsNoTracking();
        if (userId.HasValue && userId.Value > 0)
        {
            query = query.Where(f => f.UserId == userId.Value);
        }

        var favourites = await query
            .OrderBy(favourite => favourite.Id)
            .ToListAsync();

        return Ok(favourites);
    }

    // GET: api/Favourites/user/1
    [HttpGet("user/{userId:int}")]
    public async Task<ActionResult<List<Favourite>>>
        GetByUser(int userId)
    {
        if (userId <= 0)
        {
            return BadRequest(
                "A valid user ID is required.");
        }

        var favourites = await _context.Favourites
            .AsNoTracking()
            .Where(favourite =>
                favourite.UserId == userId)
            .OrderBy(favourite =>
                favourite.Id)
            .ToListAsync();

        return Ok(favourites);
    }

    // DELETE: api/Favourites/30
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteById(int id)
    {
        var favourite = await _context.Favourites.FindAsync(id);
        if (favourite == null)
        {
            return NotFound("Favourite record was not found.");
        }

        _context.Favourites.Remove(favourite);
        await _context.SaveChangesAsync();
        return NoContent();
    }

    // POST: api/Favourites
    [HttpPost]
    public async Task<ActionResult<Favourite>>
        Add(FavouriteCreateDto dto)
    {
        if (!ModelState.IsValid)
        {
            return ValidationProblem(ModelState);
        }

        var userExists = await _context.Users
            .AnyAsync(user =>
                user.Id == dto.UserId);

        if (!userExists)
        {
            return NotFound(
                "User record was not found.");
        }

        var recipeExists = await _context.Recipes
            .AnyAsync(recipe =>
                recipe.Id == dto.RecipeId);

        if (!recipeExists)
        {
            return NotFound(
                "Recipe record was not found.");
        }

        var existing = await _context.Favourites
            .FirstOrDefaultAsync(favourite =>
                favourite.UserId == dto.UserId &&
                favourite.RecipeId == dto.RecipeId);

        // Avoid duplicate favourite records.
        if (existing is not null)
        {
            return Ok(existing);
        }

        var favourite = new Favourite
        {
            UserId = dto.UserId,
            RecipeId = dto.RecipeId
        };

        _context.Favourites.Add(favourite);

        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetByUser),
            new
            {
                userId = favourite.UserId
            },
            favourite);
    }

    // DELETE:
    // api/Favourites/user/1/recipe/10
    [HttpDelete(
        "user/{userId:int}/recipe/{recipeId:int}")]
    public async Task<IActionResult> Remove(
        int userId,
        int recipeId)
    {
        var favourite = await _context.Favourites
            .FirstOrDefaultAsync(item =>
                item.UserId == userId &&
                item.RecipeId == recipeId);

        if (favourite is null)
        {
            return NotFound(
                "Favourite record was not found.");
        }

        _context.Favourites.Remove(favourite);

        await _context.SaveChangesAsync();

        return NoContent();
    }
}