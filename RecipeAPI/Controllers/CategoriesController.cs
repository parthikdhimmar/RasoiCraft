using Microsoft.AspNetCore.Mvc;
using RecipeAPI.DTOs;
using RecipeAPI.Interfaces;
using RecipeAPI.Models;
using RecipeAPI.Repository;
using RecipeAPI.Services;

namespace RecipeAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CategoriesController : ControllerBase
{
    private readonly ICategoryService _service;
    private readonly CategoryRepository _repo;

    public CategoriesController(ICategoryService service, CategoryRepository repo)
    {
        _service = service;
        _repo = repo;
    }

    /* =========================================================
       FINAL CATEGORIES GET ALL
    ========================================================= */
    [HttpGet]
    public async Task<IActionResult> GetAll()
        => Ok(await _service.GetAllAsync());

    /* =========================================================
       FINAL CATEGORIES GET BY TYPE
    ========================================================= */
    [HttpGet("type/{type}")]
    public async Task<IActionResult> GetByType(string type)
    {
        var categories = await _service.GetAllAsync();
        return Ok(FilterCategories(categories, type));
    }

    [HttpGet("/api/VegCategories")]
    public async Task<IActionResult> GetVegCategories()
    {
        var categories = await _service.GetAllAsync();
        return Ok(categories.Where(c => c.Veg).ToList());
    }

    [HttpGet("/api/NonVegCategories")]
    public async Task<IActionResult> GetNonVegCategories()
    {
        var categories = await _service.GetAllAsync();
        return Ok(categories.Where(c => !c.Veg).ToList());
    }

    /* =========================================================
       FINAL CATEGORIES POST ADD
    ========================================================= */
    [HttpPost]
    public async Task<IActionResult> Add([FromBody] CategoryDto dto)
    {
        var category = new Category
        {
            Slug = string.IsNullOrWhiteSpace(dto.Id) ? dto.Name.ToLower().Replace(" ", "-") : dto.Id,
            Name = dto.Name,
            Veg = dto.Veg,
            Img = dto.Img,
            Desc = dto.Desc
        };

        await _repo.AddAsync(category);
        return Ok(new CategoryDto
        {
            Id = category.Slug,
            Name = category.Name,
            Veg = category.Veg,
            Img = category.Img,
            Desc = category.Desc
        });
    }

    /* Swagger-friendly multipart upload endpoint. */
    [HttpPost("upload")]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> AddWithImage([FromForm] CategoryImageUploadRequest request, IWebHostEnvironment environment)
    {
        if (request.ImageFile == null)
            return BadRequest(new { message = "Please select a category image." });

        var imageUrl = await ImageUploadService.SaveAsync(
            request.ImageFile,
            environment,
            Request,
            "categories");

        var category = new Category
        {
            Slug = string.IsNullOrWhiteSpace(request.Id)
                ? request.Name.ToLower().Replace(" ", "-")
                : request.Id,
            Name = request.Name,
            Veg = request.Veg,
            Img = imageUrl,
            Desc = request.Desc
        };

        await _repo.AddAsync(category);
        return Ok(new CategoryDto
        {
            Id = category.Slug,
            Name = category.Name,
            Veg = category.Veg,
            Img = category.Img,
            Desc = category.Desc
        });
    }

    /* =========================================================
       FINAL CATEGORIES PUT UPDATE
    ========================================================= */
    [HttpPut("{slug}")]
    public async Task<IActionResult> Update(string slug, [FromBody] CategoryDto dto)
    {
        var category = await _repo.GetBySlugAsync(slug);
        if (category == null) return NotFound();

        category.Name = dto.Name;
        category.Veg = dto.Veg;
        category.Img = dto.Img;
        category.Desc = dto.Desc;

        await _repo.SaveChangesAsync();
        return Ok(new CategoryDto
        {
            Id = category.Slug,
            Name = category.Name,
            Veg = category.Veg,
            Img = category.Img,
            Desc = category.Desc
        });
    }

    /* Swagger-friendly category image replacement endpoint. */
    [HttpPut("{slug}/upload")]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> UpdateWithImage(string slug, [FromForm] CategoryImageUploadRequest request, IWebHostEnvironment environment)
    {
        var category = await _repo.GetBySlugAsync(slug);
        if (category == null) return NotFound();

        category.Name = request.Name;
        category.Veg = request.Veg;
        category.Desc = request.Desc;

        if (request.ImageFile != null)
        {
            category.Img = await ImageUploadService.SaveAsync(
                request.ImageFile,
                environment,
                Request,
                "categories");
        }

        await _repo.SaveChangesAsync();
        return Ok(new CategoryDto
        {
            Id = category.Slug,
            Name = category.Name,
            Veg = category.Veg,
            Img = category.Img,
            Desc = category.Desc
        });
    }

    /* =========================================================
       FINAL CATEGORIES DELETE
    ========================================================= */
    [HttpDelete("{slug}")]
    public async Task<IActionResult> Delete(string slug)
    {
        var category = await _repo.GetBySlugAsync(slug);
        if (category == null) return NotFound();

        await _repo.DeleteAsync(category);
        return NoContent();
    }

    private static List<CategoryDto> FilterCategories(List<CategoryDto> categories, string type)
    {
        var t = type.ToLower().Replace("-", "").Replace("_", "");
        if (t == "veg" || t == "vegetarian")
            return categories.Where(c => c.Veg).ToList();
        if (t == "nonveg" || t == "nonvegetarian")
            return categories.Where(c => !c.Veg).ToList();
        return new List<CategoryDto>();
    }
}
