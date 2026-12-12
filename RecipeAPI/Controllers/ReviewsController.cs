using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RecipeAPI.DTOs;
using RecipeAPI.Interfaces;
using System.Security.Claims;

namespace RecipeAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ReviewsController : ControllerBase
{
    private readonly IReviewService _service;

    public ReviewsController(IReviewService service)
    {
        _service = service;
    }

    // GET: /api/Reviews
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        return Ok(await _service.GetAllAsync());
    }

    // GET: /api/Reviews/recipe/1
    [HttpGet("recipe/{recipeId:int}")]
    public async Task<IActionResult> GetByRecipe(int recipeId)
    {
        return Ok(await _service.GetByRecipeAsync(recipeId));
    }

    // GET: /api/Reviews/recipe-slug/butter-chicken
    [HttpGet("recipe-slug/{slug}")]
    public async Task<IActionResult> GetByRecipeSlug(string slug)
    {
        return Ok(await _service.GetByRecipeSlugAsync(slug));
    }


    [HttpPost]
    public async Task<IActionResult> Add(ReviewDto dto)
    {
        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        dto.UserId = userId;
        dto.UserName = User.FindFirstValue(ClaimTypes.Name) ?? dto.UserName;
        dto.UserEmail = User.FindFirstValue(ClaimTypes.Email) ?? dto.UserEmail;
        return Ok(await _service.AddAsync(userId, dto));
    }

    // PUT: /api/Reviews/1
    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, ReviewDto dto)
    {
        var updated = await _service.UpdateAsync(id, dto);
        return updated == null ? NotFound() : Ok(updated);
    }

    // DELETE: /api/Reviews/1
    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        return await _service.DeleteAsync(id) ? NoContent() : NotFound();
    }
}
