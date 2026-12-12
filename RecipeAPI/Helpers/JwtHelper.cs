using Microsoft.IdentityModel.Tokens;
using RecipeAPI.Models;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;

namespace RecipeAPI.Helpers;

public class JwtHelper
{
    private const string FallbackKey = "THIS_IS_MY_SECRET_KEY_FOR_RECIPE_PROJECT_123456789";
    private readonly IConfiguration _config;
    public JwtHelper(IConfiguration config) => _config = config;

    public string GenerateToken(User user)
    {
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Name, user.Name ?? string.Empty),
            new Claim(ClaimTypes.Email, user.Email ?? string.Empty)
        };
        var secret = _config["Jwt:Key"];
        if (string.IsNullOrWhiteSpace(secret)) secret = FallbackKey;
        var issuer = _config["Jwt:Issuer"] ?? "RecipeAPI";
        var audience = _config["Jwt:Audience"] ?? "RecipeFrontend";

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(issuer, audience, claims,
            expires: DateTime.UtcNow.AddDays(7), signingCredentials: creds);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
