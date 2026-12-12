using Microsoft.AspNetCore.Mvc;
using RecipeAPI.DTOs;
using RecipeAPI.Interfaces;
using RecipeAPI.Repository;
using System.Security.Claims;

namespace RecipeAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _service;
    private readonly UserRepository _users;

    public AuthController(IAuthService service, UserRepository users)
    {
        _service = service;
        _users = users;
    }

    /* =========================================================
       FINAL AUTH POST SIGNUP
    ========================================================= */
    [HttpPost("signup")]
    public async Task<IActionResult> Signup(SignupDto dto)
        => Ok(await _service.SignupAsync(dto));

    /* =========================================================
       FINAL AUTH POST LOGIN
    ========================================================= */
    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginDto dto)
    {
        try
        {
            var res = await _service.LoginAsync(dto);
            return Ok(res);
        }
        catch (Exception ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /* =========================================================
       FINAL AUTH GET ALL USERS (NO LOGIN NEEDED)
    ========================================================= */
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var users = await _users.GetAllAsync();
        return Ok(users.Select(u => UserResponseDto.FromUser(u)));
    }

    /* =========================================================
       FINAL AUTH GET ONE USER BY ID
    ========================================================= */
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var user = await _users.GetByIdAsync(id);
        if (user == null) return NotFound();
        return Ok(UserResponseDto.FromUser(user));
    }

    /* =========================================================
       FINAL AUTH PUT UPDATE USER
    ========================================================= */
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateUserDto dto)
    {
        var user = await _users.GetByIdAsync(id);
        if (user == null) return NotFound();

        if (!string.IsNullOrWhiteSpace(dto.Name)) user.Name = dto.Name;
        if (!string.IsNullOrWhiteSpace(dto.Email) && !string.Equals(user.Email, dto.Email, StringComparison.OrdinalIgnoreCase))
        {
            if (await _users.GetByEmailAsync(dto.Email) != null)
                return BadRequest(new { message = "Email already exists" });
            user.Email = dto.Email.Trim().ToLowerInvariant();
        }
        user.Phone = dto.Phone ?? user.Phone;
        user.City = dto.City ?? user.City;
        if (dto.CookingInterests != null)
            user.CookingInterestsJson = System.Text.Json.JsonSerializer.Serialize(dto.CookingInterests);
        user.DietaryPreference = dto.DietaryPreference ?? user.DietaryPreference;

        await _users.SaveChangesAsync();
        return Ok(UserResponseDto.FromUser(user));
    }

    /* =========================================================
       FINAL AUTH DELETE USER
    ========================================================= */
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var user = await _users.GetByIdAsync(id);
        if (user == null) return NotFound();

        await _users.DeleteAsync(user);
        return NoContent();
    }
}
