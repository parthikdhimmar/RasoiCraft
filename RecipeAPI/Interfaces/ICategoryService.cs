using RecipeAPI.DTOs;
namespace RecipeAPI.Interfaces;
public interface ICategoryService { Task<List<CategoryDto>> GetAllAsync(); }
