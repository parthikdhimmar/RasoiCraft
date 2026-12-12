using RecipeAPI.DTOs;
using RecipeAPI.Interfaces;
using RecipeAPI.Repository;
namespace RecipeAPI.Services;
public class CategoryService : ICategoryService
{
    private readonly CategoryRepository _repo;
    public CategoryService(CategoryRepository repo)=>_repo=repo;
    public async Task<List<CategoryDto>> GetAllAsync() => (await _repo.GetAllAsync()).Select(c => new CategoryDto{ Id=c.Slug, Name=c.Name, Veg=c.Veg, Img=ImageUploadService.ToPublicPath(c.Img), Desc=c.Desc }).ToList();
}
