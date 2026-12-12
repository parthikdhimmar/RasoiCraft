using RecipeAPI.DTOs;
using RecipeAPI.Helpers;
using RecipeAPI.Interfaces;
using RecipeAPI.Models;
using RecipeAPI.Repository;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace RecipeAPI.Services;
public class AuthService : IAuthService
{
    private readonly UserRepository _users;
    private readonly IConfiguration _config;
    public AuthService(UserRepository users, IConfiguration config){ _users = users; _config = config; }
    public async Task<object> SignupAsync(SignupDto dto)
    {
        if (!dto.TermsAccepted) throw new ArgumentException("You must accept the Terms & Privacy Agreement.");
        if (await _users.GetByEmailAsync(dto.Email) != null) throw new Exception("Email already exists");
        var user = await _users.AddAsync(new User
        {
            Name = dto.Name.Trim(),
            Email = dto.Email.Trim().ToLowerInvariant(),
            PasswordHash = Hash(dto.Password),
            Phone = dto.Phone?.Trim(),
            City = dto.City?.Trim(),
            CookingInterestsJson = JsonSerializer.Serialize(dto.CookingInterests ?? new()),
            DietaryPreference = dto.DietaryPreference?.Trim(),
            TermsAccepted = dto.TermsAccepted
        });
        var token = new JwtHelper(_config).GenerateToken(user);
        return new { token, user = UserResponseDto.FromUser(user) };
    }
    public async Task<object> LoginAsync(LoginDto dto)
    {
        var rawEmail = (dto.Email ?? "").Trim().ToLowerInvariant();
        var user = await _users.GetByEmailAsync(rawEmail);
        if (user == null)
        {
            var match = System.Text.RegularExpressions.Regex.Match(rawEmail, @"^([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})");
            if (match.Success)
            {
                user = await _users.GetByEmailAsync(match.Groups[1].Value);
            }
        }
        if (user == null) throw new Exception("Invalid email or password");
        var enteredHash = Hash(dto.Password ?? "");
        Console.WriteLine($"[AUTH LOGIN] User: {user.Email}, StoredHash: {user.PasswordHash}, EnteredHash: {enteredHash}");
        if (user.PasswordHash != enteredHash) throw new Exception("Invalid email or password");
        var token = new JwtHelper(_config).GenerateToken(user);
        return new { token, user = UserResponseDto.FromUser(user) };
    }
    private static string Hash(string value)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(value));
        return Convert.ToHexString(bytes);
    }
}
