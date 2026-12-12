using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RecipeAPI.Data;
using RecipeAPI.DTOs;
using RecipeAPI.Models;
using RecipeAPI.Repository;
using RecipeAPI.Services;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;

namespace RecipeAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class UsersController : ControllerBase
{
    private readonly UserRepository _users;
    private readonly ApplicationDbContext _db;

    public UsersController(UserRepository users, ApplicationDbContext db)
    {
        _users = users;
        _db = db;
    }

    private int ResolveUserId()
    {
        var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!string.IsNullOrWhiteSpace(idStr) && int.TryParse(idStr, out var id) && id > 0)
            return id;

        if (Request.Headers.TryGetValue("X-User-Id", out var headerId) && int.TryParse(headerId, out var hid) && hid > 0)
            return hid;

        return 0;
    }

    private async Task<UserResponseDto> BuildUserResponseAsync(User user)
    {
        var recipeIds = await _db.Recipes
            .Where(r => r.UserId == user.Id)
            .Select(r => r.Id)
            .ToListAsync();

        var recipesCount = recipeIds.Count;

        // Favourites on this author's recipes by other users (exclude author self-favourites!)
        var favouritesCount = 0;
        if (recipeIds.Count > 0)
        {
            favouritesCount = await _db.Favourites
                .Where(f => recipeIds.Contains(f.RecipeId) && f.UserId != user.Id)
                .CountAsync();
        }

        // Views on this author's recipes by other users (exclude author self-views!)
        var viewsCount = 0;
        if (recipeIds.Count > 0)
        {
            viewsCount = await _db.RecipeViews
                .Where(v => recipeIds.Contains(v.RecipeId) && (v.ViewerUserId == null || v.ViewerUserId != user.Id))
                .CountAsync();
        }

        var subscribersCount = await _db.ChefSubscriptions
            .CountAsync(s => s.ChefUserId == user.Id);

        return UserResponseDto.FromUser(user, recipesCount, favouritesCount, viewsCount, subscribersCount);
    }

    /* =========================================================
       GET ALL USERS
    ========================================================= */
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var users = await _users.GetAllAsync();
        var list = new List<UserResponseDto>();
        foreach (var u in users)
        {
            list.Add(await BuildUserResponseAsync(u));
        }
        return Ok(list);
    }

    /* =========================================================
       GET PROFILE
    ========================================================= */
    [HttpGet("profile")]
    public async Task<IActionResult> Profile()
    {
        var id = ResolveUserId();
        if (id <= 0) return Unauthorized(new { message = "Please login first." });

        var u = await _users.GetByIdAsync(id);
        return u == null ? NotFound("User not found.") : Ok(await BuildUserResponseAsync(u));
    }

    /* =========================================================
       GET ONE USER BY ID
    ========================================================= */
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var u = await _users.GetByIdAsync(id);
        return u == null ? NotFound("User not found.") : Ok(await BuildUserResponseAsync(u));
    }

    /* =========================================================
       PUT UPDATE PROFILE
    ========================================================= */
    [HttpPut("profile")]
    public async Task<IActionResult> UpdateProfile([FromBody] UpdateUserDto dto)
    {
        var id = ResolveUserId();
        if (id <= 0) return Unauthorized(new { message = "Please login first." });

        var user = await _users.GetByIdAsync(id);
        if (user == null) return NotFound("User not found.");

        return await ApplyUserUpdatesAsync(user, dto);
    }

    /* =========================================================
       PUT UPDATE USER BY ID
    ========================================================= */
    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateById(int id, [FromBody] UpdateUserDto dto)
    {
        var user = await _users.GetByIdAsync(id);
        if (user == null) return NotFound("User not found.");

        return await ApplyUserUpdatesAsync(user, dto);
    }

    private async Task<IActionResult> ApplyUserUpdatesAsync(User user, UpdateUserDto dto)
    {
        if (!string.IsNullOrWhiteSpace(dto.Name)) user.Name = dto.Name.Trim();
        if (!string.IsNullOrWhiteSpace(dto.Email) && !string.Equals(user.Email, dto.Email, StringComparison.OrdinalIgnoreCase))
        {
            var existing = await _users.GetByEmailAsync(dto.Email.Trim().ToLowerInvariant());
            if (existing != null && existing.Id != user.Id)
                return BadRequest(new { message = "Email already exists" });
            user.Email = dto.Email.Trim().ToLowerInvariant();
        }
        if (dto.Phone != null) user.Phone = string.IsNullOrWhiteSpace(dto.Phone) ? null : dto.Phone.Trim();
        if (dto.City != null) user.City = string.IsNullOrWhiteSpace(dto.City) ? null : dto.City.Trim();
        if (dto.CookingInterests != null)
            user.CookingInterestsJson = System.Text.Json.JsonSerializer.Serialize(dto.CookingInterests);
        if (dto.DietaryPreference != null)
            user.DietaryPreference = string.IsNullOrWhiteSpace(dto.DietaryPreference) ? "No Preference" : dto.DietaryPreference.Trim();
        if (!string.IsNullOrWhiteSpace(dto.ProfileImageUrl))
            user.ProfileImageUrl = ImageUploadService.ToPublicPath(dto.ProfileImageUrl);

        await _users.SaveChangesAsync();
        return Ok(await BuildUserResponseAsync(user));
    }

    /* =========================================================
       POST UPLOAD PROFILE PHOTO (PROFILE ROUTE)
    ========================================================= */
    [HttpPost("profile/photo")]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> UploadProfilePhoto([FromForm] IFormFile? file, [FromServices] IWebHostEnvironment env)
    {
        var id = ResolveUserId();
        if (id <= 0) return Unauthorized(new { message = "Please login first." });

        var user = await _users.GetByIdAsync(id);
        if (user == null) return NotFound("User not found.");

        file ??= Request.Form.Files.FirstOrDefault();
        if (file == null || file.Length == 0)
            return BadRequest(new { message = "No photo file provided." });

        var savedPath = await ImageUploadService.SaveAsync(file, env, Request, "avatars");
        user.ProfileImageUrl = ImageUploadService.ToPublicPath(savedPath);
        await _users.SaveChangesAsync();

        return Ok(await BuildUserResponseAsync(user));
    }

    /* =========================================================
       POST UPLOAD PHOTO BY USER ID
    ========================================================= */
    [HttpPost("{id:int}/photo")]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> UploadPhotoById(int id, [FromForm] IFormFile? file, [FromServices] IWebHostEnvironment env)
    {
        var user = await _users.GetByIdAsync(id);
        if (user == null) return NotFound("User not found.");

        file ??= Request.Form.Files.FirstOrDefault();
        if (file == null || file.Length == 0)
            return BadRequest(new { message = "No photo file provided." });

        var savedPath = await ImageUploadService.SaveAsync(file, env, Request, "avatars");
        user.ProfileImageUrl = ImageUploadService.ToPublicPath(savedPath);
        await _users.SaveChangesAsync();

        return Ok(await BuildUserResponseAsync(user));
    }

    /* =========================================================
       POST CREATE USER
    ========================================================= */
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] SignupDto dto)
    {
        if (await _users.GetByEmailAsync(dto.Email) != null)
            return BadRequest(new { message = "Email already exists" });
        if (!dto.TermsAccepted)
            return BadRequest(new { message = "You must accept the Terms & Privacy Agreement." });

        var user = await _users.AddAsync(new User
        {
            Name = dto.Name,
            Email = dto.Email,
            PasswordHash = Hash(dto.Password),
            Phone = dto.Phone,
            City = dto.City,
            CookingInterestsJson = System.Text.Json.JsonSerializer.Serialize(dto.CookingInterests ?? new()),
            DietaryPreference = dto.DietaryPreference,
            TermsAccepted = dto.TermsAccepted
        });

        return Ok(await BuildUserResponseAsync(user));
    }

    /* =========================================================
       DELETE USER
    ========================================================= */
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var user = await _users.GetByIdAsync(id);
        if (user == null) return NotFound();

        await _users.DeleteAsync(user);
        return NoContent();
    }

    private static string Hash(string value)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(value));
        return Convert.ToHexString(bytes);
    }
}
