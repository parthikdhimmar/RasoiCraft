using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RecipeAPI.Data;
using RecipeAPI.Services;

namespace RecipeAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
[ApiExplorerSettings(IgnoreApi = true)]
public class AdsController : ControllerBase
{
    private readonly ApplicationDbContext _db;

    public AdsController(ApplicationDbContext db)
    {
        _db = db;
    }

    [HttpGet("active")]
    public async Task<IActionResult> GetActive([FromQuery] string? placement = null)
    {
        var now = DateTime.UtcNow;
        var q = _db.SponsoredAds
            .AsNoTracking()
            .Where(a => a.IsPublished && a.StartsAt <= now && a.EndsAt >= now);

        if (!string.IsNullOrWhiteSpace(placement))
        {
            var p = placement.Trim();
            q = q.Where(a => a.Placement == p);
        }

        var ads = await q
            .OrderByDescending(a => a.CreatedAt)
            .Select(a => new
            {
                a.Id,
                a.Title,
                a.Description,
                imageUrl = ImageUploadService.ToPublicPath(a.ImageUrl),
                a.TargetUrl,
                a.CtaText,
                a.Placement,
                a.ImpressionsCount,
                a.ClicksCount,
                a.StartsAt,
                a.EndsAt
            })
            .ToListAsync();

        return Ok(ads);
    }

    [HttpPost("{id:int}/impression")]
    public async Task<IActionResult> RecordImpression(int id)
    {
        var ad = await _db.SponsoredAds.FirstOrDefaultAsync(a => a.Id == id);
        if (ad == null) return NotFound();
        ad.ImpressionsCount += 1;
        await _db.SaveChangesAsync();
        return Ok(new { id = ad.Id, impressionsCount = ad.ImpressionsCount });
    }

    [HttpPost("{id:int}/click")]
    public async Task<IActionResult> RecordClick(int id)
    {
        var ad = await _db.SponsoredAds.FirstOrDefaultAsync(a => a.Id == id);
        if (ad == null) return NotFound();
        ad.ClicksCount += 1;
        await _db.SaveChangesAsync();
        return Ok(new { id = ad.Id, clicksCount = ad.ClicksCount });
    }
}

