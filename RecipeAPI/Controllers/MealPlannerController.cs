using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RecipeAPI.Data;
using RecipeAPI.Models;
using System.Security.Claims;

namespace RecipeAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class MealPlannerController : ControllerBase
{
    private readonly ApplicationDbContext _db;

    public MealPlannerController(ApplicationDbContext db) => _db = db;

   /* =========================================================
   FINAL MEALPLANNER GET (NO LOGIN NEEDED)
========================================================= */
[HttpGet]
public async Task<IActionResult> Get()
{
    return Ok(await _db.MealPlans.ToListAsync());
}

/* =========================================================
   FINAL MEALPLANNER POST (NO LOGIN NEEDED)
========================================================= */
[HttpPost]
public async Task<IActionResult> Add(MealPlan plan)
{
    if (plan.UserId <= 0) plan.UserId = 1; // default for testing
    _db.MealPlans.Add(plan);
    await _db.SaveChangesAsync();
    return Ok(plan);
}

/* =========================================================
   FINAL MEALPLANNER PUT (NO LOGIN NEEDED)
========================================================= */
[HttpPut("{id:int}")]
public async Task<IActionResult> Update(int id, [FromBody] MealPlan plan)
{
    var existing = await _db.MealPlans.FirstOrDefaultAsync(x => x.Id == id);
    if (existing == null) return NotFound();

    existing.RecipeId = plan.RecipeId;
    existing.PlanDate = plan.PlanDate;
    existing.MealType = plan.MealType;
    if (plan.UserId > 0) existing.UserId = plan.UserId;

    await _db.SaveChangesAsync();
    return Ok(existing);
}

/* =========================================================
   FINAL MEALPLANNER DELETE (NO LOGIN NEEDED)
========================================================= */
[HttpDelete("{id}")]
public async Task<IActionResult> Delete(int id)
{
    var plan = await _db.MealPlans.FindAsync(id);
    if (plan == null) return NotFound();
    _db.MealPlans.Remove(plan);
    await _db.SaveChangesAsync();
    return NoContent();
}
}