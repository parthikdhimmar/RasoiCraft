using RecipeAPI.DTOs;
namespace RecipeAPI.Interfaces;
public interface IAuthService
{
    Task<object> SignupAsync(SignupDto dto);
    Task<object> LoginAsync(LoginDto dto);
}
