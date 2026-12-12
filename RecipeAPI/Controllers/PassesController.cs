using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RecipeAPI.Data;
using RecipeAPI.Interfaces;
using RecipeAPI.Models;
using RecipeAPI.Services;
using System.Security.Claims;
using System.Text.Json;

namespace RecipeAPI.Controllers;

public class PurchasePassRequestDto
{
    public string PassType { get; set; } = "ChefVip"; // ChefVip | ChefCombo | Gold
    public List<int> ChefIds { get; set; } = new();
    public int DurationDays { get; set; } = 30; // 30 or 180 (for Gold)
    public string PaymentMethod { get; set; } = "UPI"; // UPI | Card | NetBanking
}

public class WithdrawRequestDto
{
    public decimal Amount { get; set; }
    public string PayoutMethod { get; set; } = "UPI"; // UPI | Bank
    public string UpiOrAccountDetails { get; set; } = string.Empty;
}

public class PurchaseCreatorPlanDto
{
    /// <summary>
    /// Creator License Tier: "VipCreator" (₹50), "GoldCreator" (₹99), or "ComboCreator" / "Both" (₹149 for 30d dual pass)
    /// </summary>
    public string PlanTier { get; set; } = "VipCreator"; // VipCreator | GoldCreator | ComboCreator | Both
    public int DurationDays { get; set; } = 30; // 30 | 180 | 365
    public string PaymentMethod { get; set; } = "UPI"; // UPI | Card | NetBanking | Wallet
}

[ApiController]
[Route("api/[controller]")]
public class PassesController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly IRecipeService _recipes;

    public PassesController(ApplicationDbContext db, IRecipeService recipes)
    {
        _db = db;
        _recipes = recipes;
    }

    private int ResolveUserId()
    {
        var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!string.IsNullOrWhiteSpace(idStr) && int.TryParse(idStr, out var id) && id > 0)
            return id;

        if (Request.Headers.TryGetValue("X-User-Id", out var headerId) && int.TryParse(headerId, out var hid) && hid > 0)
            return hid;

        return 0;
    }

    [HttpGet("plans")]
    public IActionResult GetPlans()
    {
        return Ok(MonetizationService.GetOfficialPlansPayload());
    }

    [HttpGet("chefs")]
    public async Task<IActionResult> GetChefs([FromQuery] string? q = null, [FromQuery] bool vipOnly = false)
    {
        var allRecipes = await _recipes.GetAllAsync();
        var users = await _db.Users.AsNoTracking().ToListAsync();
        var viewCounts = await _db.RecipeViews
            .AsNoTracking()
            .GroupBy(v => v.RecipeId)
            .Select(g => new { RecipeId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.RecipeId, x => x.Count);
        var subCounts = await _db.ChefSubscriptions
            .AsNoTracking()
            .GroupBy(s => s.ChefUserId)
            .Select(g => new { ChefId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.ChefId, x => x.Count);

        var query = (q ?? string.Empty).Trim();

        var result = users
            .Select(u =>
            {
                var chefRecipes = allRecipes.Where(r => r.UserId == u.Id).ToList();
                var vipRecipes = chefRecipes.Where(r => r.IsVipOnly).ToList();
                var totalViews = chefRecipes.Sum(r => viewCounts.GetValueOrDefault(r.Id, 0));
                return new
                {
                    id = u.Id,
                    name = u.Name,
                    city = u.City,
                    dietaryPreference = u.DietaryPreference,
                    profileImageUrl = u.ProfileImageUrl,
                    totalRecipes = chefRecipes.Count,
                    vipRecipesCount = vipRecipes.Count,
                    subscribersCount = subCounts.GetValueOrDefault(u.Id, 0),
                    totalViews,
                    sampleRecipes = chefRecipes
                        .OrderByDescending(r => r.IsVipOnly)
                        .ThenByDescending(r => r.Id)
                        .Take(4)
                        .Select(r => new { r.Id, r.Slug, r.Name, r.ImageUrl, r.Category, r.IsVipOnly })
                        .ToList()
                };
            })
            .Where(c => c.totalRecipes > 0)
            .Where(c => !vipOnly || c.vipRecipesCount > 0)
            .Where(c => string.IsNullOrEmpty(query)
                     || c.name.Contains(query, StringComparison.OrdinalIgnoreCase)
                     || (!string.IsNullOrEmpty(c.city) && c.city.Contains(query, StringComparison.OrdinalIgnoreCase)))
            .OrderByDescending(c => c.vipRecipesCount)
            .ThenByDescending(c => c.totalRecipes)
            .ToList();

        return Ok(result);
    }

    [HttpGet("chef/{chefId:int}/preview")]
    public async Task<IActionResult> GetChefPassPreview(int chefId, [FromQuery] int durationDays = 30)
    {
        var chef = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == chefId);
        if (chef == null) return NotFound(new { message = "Chef not found." });

        var days = MonetizationService.NormalizeDurationDays(durationDays);
        var price = MonetizationService.GetChefVipPrice(days);
        var allRecipes = await _recipes.GetAllAsync();
        var chefRecipes = allRecipes
            .Where(r => r.UserId == chefId)
            .OrderByDescending(r => r.IsVipOnly)
            .ThenByDescending(r => r.CreatedAt)
            .ToList();

        var subCount = await _db.ChefSubscriptions.CountAsync(s => s.ChefUserId == chefId);
        var recipeIds = chefRecipes.Select(r => r.Id).ToList();
        var totalViews = recipeIds.Count > 0
            ? await _db.RecipeViews.CountAsync(v => recipeIds.Contains(v.RecipeId) && (v.ViewerUserId == null || v.ViewerUserId != chefId))
            : 0;

        var now = DateTime.UtcNow;
        var expiresAt = now.AddDays(days);

        return Ok(new
        {
            chef = new
            {
                id = chef.Id,
                name = chef.Name,
                city = chef.City,
                dietaryPreference = chef.DietaryPreference,
                profileImageUrl = chef.ProfileImageUrl,
                subscribersCount = subCount,
                totalViews,
                totalRecipes = chefRecipes.Count,
                vipRecipesCount = chefRecipes.Count(r => r.IsVipOnly)
            },
            pass = new
            {
                passType = "ChefVip",
                title = $"{chef.Name} VIP Pass",
                price,
                durationDays = days,
                validFrom = now,
                validTill = expiresAt,
                adFreeForChef = true
            },
            recipes = chefRecipes.Select(r => new
            {
                r.Id,
                r.Slug,
                r.Name,
                r.Category,
                r.Type,
                r.ImageUrl,
                r.Minutes,
                r.PrepMinutes,
                r.Calories,
                r.Difficulty,
                r.IsVipOnly,
                r.AccessTier
            })
        });
    }

    [HttpGet("gold-preview")]
    public async Task<IActionResult> GetGoldPreview([FromQuery] int durationDays = 30)
    {
        var days = MonetizationService.NormalizeDurationDays(durationDays);
        var price = MonetizationService.GetGoldPrice(days);
        var allRecipes = await _recipes.GetAllAsync();
        var totalChefs = allRecipes.Where(r => r.UserId.HasValue).Select(r => r.UserId!.Value).Distinct().Count();
        var now = DateTime.UtcNow;

        return Ok(new
        {
            passType = "Gold",
            title = "RasoiCraft Gold Pass",
            durationDays = days,
            price,
            validFrom = now,
            validTill = now.AddDays(days),
            totalChefs,
            totalRecipes = allRecipes.Count,
            vipRecipesCount = allRecipes.Count(r => r.IsVipOnly),
            goldRecipesCount = allRecipes.Count(r => string.Equals(r.AccessTier, "Gold", StringComparison.OrdinalIgnoreCase)),
            adFreeAll = true,
            sampleRecipes = allRecipes
                .OrderByDescending(r => string.Equals(r.AccessTier, "Gold", StringComparison.OrdinalIgnoreCase))
                .ThenByDescending(r => r.IsVipOnly)
                .ThenByDescending(r => r.Id)
                .Take(8)
                .Select(r => new { r.Id, r.Slug, r.Name, r.ImageUrl, r.Category, r.UserName, r.IsVipOnly, r.AccessTier })
        });
    }

    [HttpGet("my-access")]
    [HttpGet("history")]
    public async Task<IActionResult> GetMyAccess()
    {
        var userId = ResolveUserId();
        if (userId <= 0) return Unauthorized();

        var now = DateTime.UtcNow;
        var passes = await _db.MembershipPasses
            .Where(p => p.BuyerUserId == userId)
            .OrderByDescending(p => p.PurchasedAt)
            .ToListAsync();

        bool dirty = false;
        foreach (var p in passes.Where(p => p.Status == "Active" && p.ExpiresAt <= now))
        {
            p.Status = "Expired";
            dirty = true;
        }
        if (dirty) await _db.SaveChangesAsync();

        var activePasses = passes.Where(p => p.Status == "Active" && p.ExpiresAt > now).ToList();
        var hasGoldPass = activePasses.Any(p => string.Equals(p.PassType, "Gold", StringComparison.OrdinalIgnoreCase));
        var unlockedChefIds = activePasses
            .Where(p => !string.Equals(p.PassType, "Gold", StringComparison.OrdinalIgnoreCase))
            .SelectMany(p => MonetizationService.ParseChefIds(p.TargetChefIdsJson))
            .Distinct()
            .ToList();

        return Ok(new
        {
            hasGoldPass,
            adFreeAll = hasGoldPass,
            unlockedChefIds,
            passes = passes.Select(p =>
            {
                var daysLeft = Math.Max(0, (int)Math.Ceiling((p.ExpiresAt - now).TotalDays));
                var hoursLeft = Math.Max(0, (int)Math.Ceiling((p.ExpiresAt - now).TotalHours));
                var isExpired = p.ExpiresAt <= now || string.Equals(p.Status, "Expired", StringComparison.OrdinalIgnoreCase);
                return new
                {
                    p.Id,
                    p.PassType,
                    chefIds = MonetizationService.ParseChefIds(p.TargetChefIdsJson),
                    p.TargetChefNames,
                    p.DurationDays,
                    p.AmountPaid,
                    p.PaymentMethod,
                    p.PaymentRef,
                    p.PurchasedAt,
                    p.ExpiresAt,
                    status = isExpired ? "Expired" : "Active",
                    daysLeft,
                    hoursLeft,
                    isExpiringSoon = !isExpired && hoursLeft <= 72
                };
            })
        });
    }

    [HttpGet("access/{passId:int}")]
    public async Task<IActionResult> GetPassDetail(int passId)
    {
        var userId = ResolveUserId();
        if (userId <= 0) return Unauthorized();

        var pass = await _db.MembershipPasses.AsNoTracking().FirstOrDefaultAsync(p => p.Id == passId);
        if (pass == null) return NotFound(new { message = "Pass record not found." });
        if (pass.BuyerUserId != userId) return Forbid();

        var now = DateTime.UtcNow;
        var chefIds = MonetizationService.ParseChefIds(pass.TargetChefIdsJson);
        var allRecipes = await _recipes.GetAllAsync();

        var unlockedRecipes = string.Equals(pass.PassType, "Gold", StringComparison.OrdinalIgnoreCase)
            ? allRecipes.OrderByDescending(r => r.IsVipOnly).ThenByDescending(r => r.CreatedAt).ToList()
            : allRecipes.Where(r => r.UserId.HasValue && chefIds.Contains(r.UserId.Value))
                .OrderByDescending(r => r.IsVipOnly)
                .ThenByDescending(r => r.CreatedAt)
                .ToList();

        var coveredChefs = await _db.Users
            .AsNoTracking()
            .Where(u => string.Equals(pass.PassType, "Gold", StringComparison.OrdinalIgnoreCase)
                ? allRecipes.Any(r => r.UserId == u.Id)
                : chefIds.Contains(u.Id))
            .Select(u => new
            {
                id = u.Id,
                name = u.Name,
                city = u.City,
                profileImageUrl = u.ProfileImageUrl
            })
            .ToListAsync();

        return Ok(new
        {
            pass = new
            {
                pass.Id,
                pass.PassType,
                chefIds,
                pass.TargetChefNames,
                pass.DurationDays,
                pass.AmountPaid,
                pass.PaymentMethod,
                pass.PaymentRef,
                pass.PurchasedAt,
                pass.ExpiresAt,
                status = pass.ExpiresAt > now ? "Active" : "Expired",
                daysLeft = Math.Max(0, (int)Math.Ceiling((pass.ExpiresAt - now).TotalDays)),
                adFreeScope = string.Equals(pass.PassType, "Gold", StringComparison.OrdinalIgnoreCase)
                    ? "100% Ad-Free Across Entire Website"
                    : "Ad-Free Across Unlocked Chef Profiles & Recipes"
            },
            chefs = coveredChefs,
            recipes = unlockedRecipes
        });
    }

    [HttpPost("purchase")]
    public async Task<IActionResult> Purchase([FromBody] PurchasePassRequestDto dto)
    {
        var buyerId = ResolveUserId();
        if (buyerId <= 0) return Unauthorized(new { message = "Please sign in before purchasing a pass." });

        var type = (dto.PassType ?? string.Empty).Trim();
        var method = string.IsNullOrWhiteSpace(dto.PaymentMethod) ? "UPI" : dto.PaymentMethod.Trim();
        var uniqueChefs = (dto.ChefIds ?? new List<int>()).Where(id => id > 0).Distinct().ToList();

        decimal amount;
        decimal companyShare;
        decimal creatorShare;
        int durationDays = MonetizationService.NormalizeDurationDays(dto.DurationDays);
        string targetNames;
        List<int> targetIds = new();

        if (string.Equals(type, "ChefVip", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(type, "ChefMembership", StringComparison.OrdinalIgnoreCase))
        {
            if (uniqueChefs.Count != 1)
                return BadRequest(new { message = "Please select exactly 1 chef for Chef VIP Pass." });
            var chef = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == uniqueChefs[0]);
            if (chef == null) return NotFound(new { message = "Selected chef not found." });
            if (chef.Id == buyerId)
                return BadRequest(new { message = "You already own full access to your own recipes." });

            type = "ChefVip";
            targetIds = new List<int> { chef.Id };
            targetNames = chef.Name;
            amount = MonetizationService.GetChefVipPrice(durationDays);
            companyShare = Math.Round(amount * MonetizationService.DirectPassCompanyRate, 2);
            creatorShare = Math.Round(amount - companyShare, 2);
        }
        else if (string.Equals(type, "ChefCombo", StringComparison.OrdinalIgnoreCase))
        {
            if (uniqueChefs.Count < 2 || uniqueChefs.Count > 4)
                return BadRequest(new { message = "Multi-Chef Combo Pass requires minimum 2 and maximum 4 chefs." });

            var chefs = await _db.Users.AsNoTracking()
                .Where(u => uniqueChefs.Contains(u.Id))
                .ToListAsync();
            if (chefs.Count != uniqueChefs.Count)
                return BadRequest(new { message = "One or more selected chefs were not found." });

            type = "ChefCombo";
            targetIds = chefs.Select(c => c.Id).ToList();
            targetNames = string.Join(", ", chefs.Select(c => c.Name));
            amount = MonetizationService.GetComboPrice(targetIds.Count, durationDays);
            companyShare = Math.Round(amount * MonetizationService.DirectPassCompanyRate, 2);
            creatorShare = Math.Round(amount - companyShare, 2);
        }
        else if (string.Equals(type, "Gold", StringComparison.OrdinalIgnoreCase))
        {
            type = "Gold";
            amount = MonetizationService.GetGoldPrice(durationDays);
            companyShare = Math.Round(amount * MonetizationService.GoldPassCompanyRate, 2);
            creatorShare = Math.Round(amount - companyShare, 2);
            targetNames = "All Chefs (RasoiCraft Gold)";
        }
        else
        {
            return BadRequest(new { message = "Invalid passType. Use ChefVip, ChefCombo, or Gold." });
        }

        var now = DateTime.UtcNow;

        // Extend from existing active expiry if renewing the same chef channel
        DateTime startAnchor = now;
        if (targetIds.Count == 1)
        {
            var existingChefPasses = await _db.MembershipPasses
                .Where(p => p.BuyerUserId == buyerId && p.Status == "Active" && p.ExpiresAt > now)
                .OrderByDescending(p => p.ExpiresAt)
                .ToListAsync();
            var match = existingChefPasses.FirstOrDefault(p => MonetizationService.ParseChefIds(p.TargetChefIdsJson).Contains(targetIds[0]));
            if (match != null && match.ExpiresAt > now)
                startAnchor = match.ExpiresAt;
        }

        var pass = new MembershipPass
        {
            BuyerUserId = buyerId,
            PassType = type,
            TargetChefIdsJson = JsonSerializer.Serialize(targetIds),
            TargetChefNames = targetNames,
            DurationDays = durationDays,
            AmountPaid = amount,
            CompanyShare = companyShare,
            CreatorShare = creatorShare,
            PaymentMethod = method,
            PaymentRef = $"RC-{method.ToUpperInvariant()}-{now:yyyyMMddHHmmss}",
            PurchasedAt = now,
            ExpiresAt = startAnchor.AddDays(durationDays),
            Status = "Active"
        };

        _db.MembershipPasses.Add(pass);

        // Auto-enroll buyer as a subscriber to each included chef channel
        foreach (var chefId in targetIds)
        {
            var alreadySub = await _db.ChefSubscriptions
                .AnyAsync(s => s.SubscriberUserId == buyerId && s.ChefUserId == chefId);
            if (!alreadySub)
            {
                _db.ChefSubscriptions.Add(new ChefSubscription
                {
                    SubscriberUserId = buyerId,
                    ChefUserId = chefId,
                    CreatedAt = now
                });
            }
        }

        var primaryChefId = targetIds.FirstOrDefault();
        _db.Notifications.Add(new Notification
        {
            UserId = buyerId,
            ChefUserId = primaryChefId,
            RecipeId = 0,
            Title = type == "Gold" ? "⭐ RasoiCraft Gold Subscription Activated" : $"👑 Channel Subscription Active: Chef {targetNames}",
            Message = $"Your {durationDays}-day subscription to {targetNames} is active until {pass.ExpiresAt.ToLocalTime():dd MMM yyyy, hh:mm tt}. Ref: {pass.PaymentRef}.",
            Link = primaryChefId > 0 ? $"#/chef/{primaryChefId}" : "#/subscriptions",
            Type = "membership",
            IsRead = false,
            CreatedAt = now
        });

        var buyerUser = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == buyerId);
        var buyerName = !string.IsNullOrWhiteSpace(buyerUser?.Name) ? buyerUser.Name.Trim() : "A food lover";

        foreach (var chefId in targetIds)
        {
            _db.Notifications.Add(new Notification
            {
                UserId = chefId,
                ChefUserId = buyerId,
                RecipeId = 0,
                Title = type == "Gold" ? "⭐ New Gold Pass Supporter!" : "👑 New VIP Channel Member!",
                Message = $"{buyerName} subscribed to your channel membership! Check your community and subscriber ledger.",
                Link = "#/my-subscribers",
                Type = "new_member",
                IsRead = false,
                CreatedAt = now
            });
        }

        await _db.SaveChangesAsync();

        return Ok(new
        {
            message = "Pass activated successfully.",
            passId = pass.Id,
            pass.PassType,
            pass.TargetChefNames,
            chefIds = targetIds,
            pass.DurationDays,
            pass.AmountPaid,
            pass.CompanyShare,
            pass.CreatorShare,
            pass.PaymentMethod,
            pass.PaymentRef,
            pass.PurchasedAt,
            pass.ExpiresAt,
            pass.Status
        });
    }

    [HttpGet("my-earnings")]
    public async Task<IActionResult> GetMyEarnings()
    {
        var userId = ResolveUserId();
        if (userId <= 0) return Unauthorized();

        var now = DateTime.UtcNow;
        var ledger = await MonetizationService.BuildChefLedgerAsync(_db);
        var mine = ledger.Chefs.FirstOrDefault(c => c.ChefId == userId);

        var withdrawals = await _db.ChefWithdrawalRequests
            .AsNoTracking()
            .Where(w => w.ChefUserId == userId)
            .OrderByDescending(w => w.RequestedAt)
            .ToListAsync();

        var passPurchasesForMe = await _db.MembershipPasses
            .AsNoTracking()
            .OrderByDescending(p => p.PurchasedAt)
            .ToListAsync();

        var directSales = passPurchasesForMe
            .Where(p => !string.Equals(p.PassType, "Gold", StringComparison.OrdinalIgnoreCase) &&
                        MonetizationService.ParseChefIds(p.TargetChefIdsJson).Contains(userId))
            .Select(p =>
            {
                var ids = MonetizationService.ParseChefIds(p.TargetChefIdsJson);
                var count = Math.Max(1, ids.Count);
                return new
                {
                    p.Id,
                    p.PassType,
                    p.DurationDays,
                    grossAmount = p.AmountPaid,
                    companyFee = Math.Round(p.CompanyShare / count, 2),
                    chefEarned = Math.Round(p.CreatorShare / count, 2),
                    p.PaymentMethod,
                    p.PurchasedAt,
                    p.ExpiresAt,
                    p.Status
                };
            })
            .ToList();

        var myViews = mine?.VerifiedViews ?? 0;
        var goldSharePercent = ledger.TotalPlatformVerifiedViews > 0 && myViews > 0
            ? Math.Round((decimal)myViews / ledger.TotalPlatformVerifiedViews * 100m, 2)
            : 0m;

        var rawCreatorPlans = await _db.ChefCreatorPlans
            .AsNoTracking()
            .Where(cp => cp.ChefUserId == userId)
            .OrderByDescending(cp => cp.PurchasedAt)
            .ToListAsync();

        var creatorPlans = rawCreatorPlans.Select(cp =>
        {
            var isExp = cp.ExpiresAt <= now || string.Equals(cp.Status, "Expired", StringComparison.OrdinalIgnoreCase);
            var dLeft = Math.Max(0, (int)Math.Ceiling((cp.ExpiresAt - now).TotalDays));
            var hLeft = Math.Max(0, (int)Math.Ceiling((cp.ExpiresAt - now).TotalHours));
            return new
            {
                cp.Id,
                cp.ChefUserId,
                cp.PlanTier,
                cp.DurationDays,
                cp.AmountPaid,
                cp.PaymentMethod,
                cp.PaymentRef,
                cp.PurchasedAt,
                cp.ExpiresAt,
                Status = isExp ? "Expired" : "Active",
                daysLeft = dLeft,
                hoursLeft = hLeft,
                isExpiringSoon = !isExp && hLeft <= 72
            };
        }).ToList();

        return Ok(new
        {
            summary = mine ?? new ChefEarningsSummary { ChefId = userId },
            directPassSalesCount = directSales.Count,
            directPassSales = directSales,
            goldPoolTotal = ledger.GoldPoolTotal,
            totalPlatformVerifiedViews = ledger.TotalPlatformVerifiedViews,
            goldSharePercent,
            creatorPlans,
            minimumWithdrawal = MonetizationService.MinimumWithdrawalAmount,
            rates = MonetizationService.GetOfficialPlansPayload(),
            withdrawals
        });
    }

    [HttpGet("my-creator-plan")]
    [HttpGet("creator-plan")]
    public async Task<IActionResult> GetMyCreatorPlan()
    {
        var userId = ResolveUserId();
        if (userId <= 0) return Unauthorized();

        var now = DateTime.UtcNow;
        var plans = await _db.ChefCreatorPlans
            .Where(cp => cp.ChefUserId == userId)
            .OrderByDescending(cp => cp.PurchasedAt)
            .ToListAsync();

        bool dirty = false;
        foreach (var cp in plans.Where(cp => cp.Status == "Active" && cp.ExpiresAt <= now))
        {
            cp.Status = "Expired";
            dirty = true;
        }
        if (dirty) await _db.SaveChangesAsync();

        var activePlans = plans.Where(cp => cp.Status == "Active" && cp.ExpiresAt > now).ToList();
        var activeGold = activePlans.FirstOrDefault(cp => string.Equals(cp.PlanTier, "GoldCreator", StringComparison.OrdinalIgnoreCase));
        var activeVip = activePlans.FirstOrDefault(cp => string.Equals(cp.PlanTier, "VipCreator", StringComparison.OrdinalIgnoreCase));
        var hasGold = activeGold != null;
        var hasVip = activeVip != null || hasGold;

        var primary = activePlans
            .OrderByDescending(cp => string.Equals(cp.PlanTier, "GoldCreator", StringComparison.OrdinalIgnoreCase))
            .ThenByDescending(cp => cp.ExpiresAt)
            .FirstOrDefault();

        var ledger = await MonetizationService.BuildChefLedgerAsync(_db);
        var availableWallet = ledger.Chefs.FirstOrDefault(c => c.ChefId == userId)?.AvailableBalance ?? 0m;

        return Ok(new
        {
            hasVipCreatorAccess = hasVip,
            hasGoldCreatorAccess = hasGold,
            isBothActive = activeVip != null && activeGold != null,
            availableWallet,
            activeVipPlan = activeVip == null ? null : new
            {
                activeVip.Id,
                activeVip.PlanTier,
                activeVip.DurationDays,
                activeVip.AmountPaid,
                activeVip.PaymentMethod,
                activeVip.PaymentRef,
                activeVip.PurchasedAt,
                activeVip.ExpiresAt,
                daysLeft = Math.Max(0, (int)Math.Ceiling((activeVip.ExpiresAt - now).TotalDays)),
                hoursLeft = Math.Max(0, (int)Math.Ceiling((activeVip.ExpiresAt - now).TotalHours)),
                isExpiringSoon = (activeVip.ExpiresAt - now).TotalHours <= 72
            },
            activeGoldPlan = activeGold == null ? null : new
            {
                activeGold.Id,
                activeGold.PlanTier,
                activeGold.DurationDays,
                activeGold.AmountPaid,
                activeGold.PaymentMethod,
                activeGold.PaymentRef,
                activeGold.PurchasedAt,
                activeGold.ExpiresAt,
                daysLeft = Math.Max(0, (int)Math.Ceiling((activeGold.ExpiresAt - now).TotalDays)),
                hoursLeft = Math.Max(0, (int)Math.Ceiling((activeGold.ExpiresAt - now).TotalHours)),
                isExpiringSoon = (activeGold.ExpiresAt - now).TotalHours <= 72
            },
            activePlan = primary == null ? null : new
            {
                primary.Id,
                primary.PlanTier,
                primary.DurationDays,
                primary.AmountPaid,
                primary.PaymentMethod,
                primary.PaymentRef,
                primary.PurchasedAt,
                primary.ExpiresAt,
                daysLeft = Math.Max(0, (int)Math.Ceiling((primary.ExpiresAt - now).TotalDays)),
                hoursLeft = Math.Max(0, (int)Math.Ceiling((primary.ExpiresAt - now).TotalHours)),
                isExpiringSoon = (primary.ExpiresAt - now).TotalHours <= 72
            },
            activePlans = activePlans.Select(p => new
            {
                p.Id,
                p.PlanTier,
                p.DurationDays,
                p.AmountPaid,
                p.PaymentMethod,
                p.PaymentRef,
                p.PurchasedAt,
                p.ExpiresAt,
                p.Status,
                daysLeft = Math.Max(0, (int)Math.Ceiling((p.ExpiresAt - now).TotalDays)),
                hoursLeft = Math.Max(0, (int)Math.Ceiling((p.ExpiresAt - now).TotalHours)),
                isExpiringSoon = (p.ExpiresAt - now).TotalHours <= 72
            }),
            plans = plans.Select(p =>
            {
                var isExp = p.ExpiresAt <= now || string.Equals(p.Status, "Expired", StringComparison.OrdinalIgnoreCase);
                var hLeft = Math.Max(0, (int)Math.Ceiling((p.ExpiresAt - now).TotalHours));
                return new
                {
                    p.Id,
                    p.PlanTier,
                    p.DurationDays,
                    p.AmountPaid,
                    p.PaymentMethod,
                    p.PaymentRef,
                    p.PurchasedAt,
                    p.ExpiresAt,
                    Status = isExp ? "Expired" : "Active",
                    daysLeft = Math.Max(0, (int)Math.Ceiling((p.ExpiresAt - now).TotalDays)),
                    hoursLeft = hLeft,
                    isExpiringSoon = !isExp && hLeft <= 72
                };
            }),
            pricing = new
            {
                vipCreator = new { d30 = MonetizationService.VipCreatorPrice30Days, d180 = MonetizationService.VipCreatorPrice180Days, d365 = MonetizationService.VipCreatorPrice365Days },
                goldCreator = new { d30 = MonetizationService.GoldCreatorPrice30Days, d180 = MonetizationService.GoldCreatorPrice180Days, d365 = MonetizationService.GoldCreatorPrice365Days },
                comboCreator = new { d30 = MonetizationService.VipCreatorPrice30Days + MonetizationService.GoldCreatorPrice30Days, d180 = MonetizationService.VipCreatorPrice180Days + MonetizationService.GoldCreatorPrice180Days, d365 = MonetizationService.VipCreatorPrice365Days + MonetizationService.GoldCreatorPrice365Days }
            }
        });
    }

    [HttpPost("creator-plan/purchase")]
    public async Task<IActionResult> PurchaseCreatorPlan([FromBody] PurchaseCreatorPlanDto dto)
    {
        var chefId = ResolveUserId();
        if (chefId <= 0) return Unauthorized(new { message = "Please sign in first." });

        var tier = MonetizationService.NormalizeCreatorPlanTier(dto.PlanTier);
        var days = MonetizationService.NormalizeDurationDays(dto.DurationDays);
        var amount = MonetizationService.GetCreatorPlanPrice(tier, days);
        var method = string.IsNullOrWhiteSpace(dto.PaymentMethod) ? "UPI" : dto.PaymentMethod.Trim();

        if (string.Equals(method, "Wallet", StringComparison.OrdinalIgnoreCase))
        {
            method = "Wallet";
            var ledger = await MonetizationService.BuildChefLedgerAsync(_db);
            var available = ledger.Chefs.FirstOrDefault(c => c.ChefId == chefId)?.AvailableBalance ?? 0m;
            if (available < amount)
                return BadRequest(new { message = $"Insufficient wallet balance (₹{available:F2} available, ₹{amount} required). Use UPI, Card, or NetBanking." });
        }

        var now = DateTime.UtcNow;

        if (tier == "ComboCreator")
        {
            var vipPrice = MonetizationService.GetCreatorPlanPrice("VipCreator", days);
            var goldPrice = MonetizationService.GetCreatorPlanPrice("GoldCreator", days);

            var existingVip = await _db.ChefCreatorPlans
                .Where(cp => cp.ChefUserId == chefId && cp.Status == "Active" && cp.ExpiresAt > now && cp.PlanTier == "VipCreator")
                .OrderByDescending(cp => cp.ExpiresAt)
                .FirstOrDefaultAsync();
            var startVip = existingVip != null ? existingVip.ExpiresAt : now;

            var existingGold = await _db.ChefCreatorPlans
                .Where(cp => cp.ChefUserId == chefId && cp.Status == "Active" && cp.ExpiresAt > now && cp.PlanTier == "GoldCreator")
                .OrderByDescending(cp => cp.ExpiresAt)
                .FirstOrDefaultAsync();
            var startGold = existingGold != null ? existingGold.ExpiresAt : now;

            var batchRef = $"RC-{method.ToUpperInvariant()}-{now:yyyyMMddHHmmss}";
            var vipPlan = new ChefCreatorPlan
            {
                ChefUserId = chefId,
                PlanTier = "VipCreator",
                DurationDays = days,
                AmountPaid = vipPrice,
                PaymentMethod = method,
                PaymentRef = $"{batchRef}-VIP",
                PurchasedAt = now,
                ExpiresAt = startVip.AddDays(days),
                Status = "Active"
            };

            var goldPlan = new ChefCreatorPlan
            {
                ChefUserId = chefId,
                PlanTier = "GoldCreator",
                DurationDays = days,
                AmountPaid = goldPrice,
                PaymentMethod = method,
                PaymentRef = $"{batchRef}-GOLD",
                PurchasedAt = now,
                ExpiresAt = startGold.AddDays(days),
                Status = "Active"
            };

            _db.ChefCreatorPlans.AddRange(vipPlan, goldPlan);
            _db.Notifications.Add(new Notification
            {
                UserId = chefId,
                ChefUserId = chefId,
                RecipeId = 0,
                Title = "👑 Chef Dual Creator License Activated",
                Message = $"Your Creator Publishing License ({days} Days) is active until {goldPlan.ExpiresAt.ToLocalTime():dd MMM yyyy, hh:mm tt}. Ref: {batchRef}.",
                Link = "#/earnings",
                Type = "creator_license",
                IsRead = false,
                CreatedAt = now
            });
            await _db.SaveChangesAsync();

            return Ok(new
            {
                message = "VIP and Gold Creator Passes activated successfully.",
                planTier = "ComboCreator",
                totalAmount = amount,
                plans = new[] { vipPlan, goldPlan },
                purchasedAt = now,
                expiresAt = goldPlan.ExpiresAt,
                paymentRef = batchRef,
                daysLeft = Math.Max(1, (int)Math.Ceiling((goldPlan.ExpiresAt - now).TotalDays)),
                status = "Active"
            });
        }

        // Single plan purchase (VipCreator or GoldCreator)
        var existingActive = await _db.ChefCreatorPlans
            .Where(cp => cp.ChefUserId == chefId && cp.Status == "Active" && cp.ExpiresAt > now && cp.PlanTier == tier)
            .OrderByDescending(cp => cp.ExpiresAt)
            .FirstOrDefaultAsync();

        var startAnchor = existingActive != null ? existingActive.ExpiresAt : now;
        var plan = new ChefCreatorPlan
        {
            ChefUserId = chefId,
            PlanTier = tier,
            DurationDays = days,
            AmountPaid = amount,
            PaymentMethod = method,
            PaymentRef = $"RC-{method.ToUpperInvariant()}-{now:yyyyMMddHHmmss}",
            PurchasedAt = now,
            ExpiresAt = startAnchor.AddDays(days),
            Status = "Active"
        };

        _db.ChefCreatorPlans.Add(plan);
        _db.Notifications.Add(new Notification
        {
            UserId = chefId,
            ChefUserId = chefId,
            RecipeId = 0,
            Title = "👑 Chef Creator Publishing License Active",
            Message = $"Your Creator Publishing License ({days} Days) is active until {plan.ExpiresAt.ToLocalTime():dd MMM yyyy, hh:mm tt}. Ref: {plan.PaymentRef}.",
            Link = "#/earnings",
            Type = "creator_license",
            IsRead = false,
            CreatedAt = now
        });
        await _db.SaveChangesAsync();

        return Ok(new
        {
            message = $"{tier} activated successfully.",
            planId = plan.Id,
            plan.PlanTier,
            plan.DurationDays,
            plan.AmountPaid,
            plan.PaymentMethod,
            plan.PaymentRef,
            plan.PurchasedAt,
            plan.ExpiresAt,
            daysLeft = Math.Max(1, (int)Math.Ceiling((plan.ExpiresAt - now).TotalDays)),
            plan.Status
        });
    }

    /// <summary>
    /// Returns breakdown of chef recipes categorized by pass tier (Free, VIP, Gold) along with active licenses
    /// </summary>
    [HttpGet("chef-pass-stats")]
    public async Task<IActionResult> GetChefPassStats()
    {
        var userId = ResolveUserId();
        if (userId <= 0) return Unauthorized();

        var recipes = await _db.Recipes
            .AsNoTracking()
            .Where(r => r.UserId == userId)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();

        var now = DateTime.UtcNow;
        var plans = await _db.ChefCreatorPlans
            .AsNoTracking()
            .Where(cp => cp.ChefUserId == userId)
            .OrderByDescending(cp => cp.PurchasedAt)
            .ToListAsync();

        var activePlans = plans.Where(cp => cp.Status == "Active" && cp.ExpiresAt > now).ToList();

        var vipRecipes = recipes.Where(r => string.Equals(r.AccessTier, "Vip", StringComparison.OrdinalIgnoreCase) || r.IsVipOnly).ToList();
        var goldRecipes = recipes.Where(r => string.Equals(r.AccessTier, "Gold", StringComparison.OrdinalIgnoreCase)).ToList();
        var freeRecipes = recipes.Where(r => !vipRecipes.Contains(r) && !goldRecipes.Contains(r)).ToList();

        return Ok(new
        {
            totalRecipes = recipes.Count,
            freeCount = freeRecipes.Count,
            vipCount = vipRecipes.Count,
            goldCount = goldRecipes.Count,
            activePlans = activePlans.Select(p => new
            {
                p.Id,
                p.PlanTier,
                p.DurationDays,
                p.AmountPaid,
                p.PaymentMethod,
                p.PaymentRef,
                p.PurchasedAt,
                p.ExpiresAt,
                daysLeft = Math.Max(0, (int)Math.Ceiling((p.ExpiresAt - now).TotalDays))
            }),
            allPlans = plans.Select(p => new
            {
                p.Id,
                p.PlanTier,
                p.DurationDays,
                p.AmountPaid,
                p.PaymentMethod,
                p.PaymentRef,
                p.PurchasedAt,
                p.ExpiresAt,
                p.Status,
                daysLeft = Math.Max(0, (int)Math.Ceiling((p.ExpiresAt - now).TotalDays))
            })
        });
    }

    [HttpPost("withdraw")]
    [Authorize]
    public async Task<IActionResult> RequestWithdrawal([FromBody] WithdrawRequestDto dto)
    {
        var userId = ResolveUserId();
        if (userId <= 0) return Unauthorized();

        if (dto.Amount < MonetizationService.MinimumWithdrawalAmount)
            return BadRequest(new { message = $"Minimum withdrawal amount is ₹{MonetizationService.MinimumWithdrawalAmount}." });

        if (string.IsNullOrWhiteSpace(dto.UpiOrAccountDetails))
            return BadRequest(new { message = "Please enter your UPI ID or Bank Account details." });

        var ledger = await MonetizationService.BuildChefLedgerAsync(_db);
        var mine = ledger.Chefs.FirstOrDefault(c => c.ChefId == userId);
        var available = mine?.AvailableBalance ?? 0m;

        if (dto.Amount > available)
            return BadRequest(new { message = $"Insufficient available balance (₹{available:F2} available)." });

        var req = new ChefWithdrawalRequest
        {
            ChefUserId = userId,
            Amount = Math.Round(dto.Amount, 2),
            PayoutMethod = string.Equals(dto.PayoutMethod, "Bank", StringComparison.OrdinalIgnoreCase) ? "Bank" : "UPI",
            UpiOrAccountDetails = dto.UpiOrAccountDetails.Trim(),
            Status = "Pending",
            RequestedAt = DateTime.UtcNow
        };

        _db.ChefWithdrawalRequests.Add(req);
        await _db.SaveChangesAsync();

        return Ok(new { message = "Withdrawal request submitted to Admin for approval.", request = req });
    }
}

