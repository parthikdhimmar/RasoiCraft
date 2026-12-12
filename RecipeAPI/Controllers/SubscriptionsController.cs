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

public class SubscriptionCheckoutDto
{
    public string SubscriptionType { get; set; } = "ChefMembership"; // ChefMembership | ChefCombo | Gold | CreatorPlan
    public int? ChefId { get; set; }
    public List<int> ChefIds { get; set; } = new();
    public string PlanTier { get; set; } = "VipCreator";
    public int DurationDays { get; set; } = 30;
    public string PaymentMethod { get; set; } = "UPI"; // UPI | Card | NetBanking | Wallet
    public string? UpiId { get; set; }
    public string? CardLastFour { get; set; }
    public string? BankName { get; set; }
}

[ApiController]
[Route("api/[controller]")]
public class SubscriptionsController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly IRecipeService _recipes;

    public SubscriptionsController(ApplicationDbContext db, IRecipeService recipes)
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

    /// <summary>
    /// Returns official subscription plans, tiers, and platform rates.
    /// </summary>
    [HttpGet("plans")]
    public IActionResult GetPlans()
    {
        return Ok(MonetizationService.GetOfficialPlansPayload());
    }

    /// <summary>
    /// Returns active subscriptions and membership access for the logged-in user.
    /// </summary>
    [HttpGet("my-access")]
    public async Task<IActionResult> GetMyAccess()
    {
        var userId = ResolveUserId();
        if (userId <= 0) return Unauthorized(new { message = "Please sign in." });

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

        var active = passes.Where(p => p.Status == "Active" && p.ExpiresAt > now).ToList();
        var hasGold = active.Any(p => string.Equals(p.PassType, "Gold", StringComparison.OrdinalIgnoreCase));
        var unlockedChefIds = active
            .Where(p => !string.Equals(p.PassType, "Gold", StringComparison.OrdinalIgnoreCase))
            .SelectMany(p => MonetizationService.ParseChefIds(p.TargetChefIdsJson))
            .Distinct()
            .ToList();

        return Ok(new
        {
            hasGoldPass = hasGold,
            adFreeAll = hasGold,
            unlockedChefIds,
            activeCount = active.Count,
            subscriptions = passes.Select(p => new
            {
                p.Id,
                planType = p.PassType,
                title = p.TargetChefNames,
                chefIds = MonetizationService.ParseChefIds(p.TargetChefIdsJson),
                p.DurationDays,
                p.AmountPaid,
                p.PaymentMethod,
                p.PaymentRef,
                p.PurchasedAt,
                p.ExpiresAt,
                status = p.ExpiresAt > now ? "Active" : "Expired",
                daysLeft = Math.Max(0, (int)Math.Ceiling((p.ExpiresAt - now).TotalDays))
            })
        });
    }

    /// <summary>
    /// Returns all subscribers and channel members for the logged-in chef.
    /// </summary>
    [HttpGet("my-subscribers")]
    public async Task<IActionResult> GetMySubscribers()
    {
        var chefId = ResolveUserId();
        if (chefId <= 0) return Unauthorized(new { message = "Please sign in." });

        var now = DateTime.UtcNow;
        var subs = await _db.ChefSubscriptions
            .AsNoTracking()
            .Where(s => s.ChefUserId == chefId)
            .OrderByDescending(s => s.CreatedAt)
            .ToListAsync();

        var paidPasses = await _db.MembershipPasses
            .AsNoTracking()
            .Where(p => p.Status == "Active" && p.ExpiresAt > now)
            .ToListAsync();

        var memberPassesByBuyer = paidPasses
            .Where(p => MonetizationService.ParseChefIds(p.TargetChefIdsJson).Contains(chefId) ||
                        string.Equals(p.PassType, "Gold", StringComparison.OrdinalIgnoreCase))
            .GroupBy(p => p.BuyerUserId)
            .ToDictionary(g => g.Key, g => g.OrderByDescending(p => p.ExpiresAt).First());

        var subscriberUserIds = subs.Select(s => s.SubscriberUserId)
            .Union(memberPassesByBuyer.Keys)
            .Distinct()
            .ToList();

        if (subscriberUserIds.Count == 0)
        {
            return Ok(new
            {
                chefId,
                subscribersCount = 0,
                paidMembersCount = 0,
                freeSubscribersCount = 0,
                subscribers = Array.Empty<object>()
            });
        }

        var users = await _db.Users
            .AsNoTracking()
            .Where(u => subscriberUserIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id);

        var allRecipes = await _recipes.GetAllAsync();
        var recipeCountsByUser = allRecipes
            .Where(r => r.UserId.HasValue)
            .GroupBy(r => r.UserId!.Value)
            .ToDictionary(g => g.Key, g => g.Count());

        var list = subscriberUserIds
            .Where(id => users.ContainsKey(id))
            .Select(id =>
            {
                var u = users[id];
                var subRecord = subs.FirstOrDefault(s => s.SubscriberUserId == id);
                var hasPaidPass = memberPassesByBuyer.TryGetValue(id, out var pass);
                return new
                {
                    id = u.Id,
                    name = u.Name,
                    email = u.Email,
                    city = string.IsNullOrWhiteSpace(u.City) ? "India" : u.City,
                    dietaryPreference = string.IsNullOrWhiteSpace(u.DietaryPreference) ? "No Preference" : u.DietaryPreference,
                    profileImageUrl = u.ProfileImageUrl,
                    subscribedAt = subRecord != null ? subRecord.CreatedAt : (pass != null ? pass.PurchasedAt : now),
                    isPaidMember = hasPaidPass,
                    membershipPlan = hasPaidPass ? (string.Equals(pass?.PassType, "Gold", StringComparison.OrdinalIgnoreCase) ? "Gold Pass Member" : "Channel VIP Member") : "Free Subscriber",
                    membershipExpiresAt = hasPaidPass ? pass?.ExpiresAt : null,
                    recipesCount = recipeCountsByUser.GetValueOrDefault(id, 0)
                };
            })
            .OrderByDescending(s => s.isPaidMember)
            .ThenByDescending(s => s.subscribedAt)
            .ToList();

        return Ok(new
        {
            chefId,
            subscribersCount = list.Count,
            paidMembersCount = list.Count(s => s.isPaidMember),
            freeSubscribersCount = list.Count(s => !s.isPaidMember),
            subscribers = list
        });
    }

    /// <summary>
    /// Unified subscription checkout: Purchase a Chef Channel Membership, Bundle, All-Access Gold, or Creator License.
    /// </summary>
    [HttpPost("checkout")]
    public async Task<IActionResult> Checkout([FromBody] SubscriptionCheckoutDto dto)
    {
        var buyerId = ResolveUserId();
        if (buyerId <= 0) return Unauthorized(new { message = "Please sign in to proceed with payment." });

        var now = DateTime.UtcNow;
        var subType = (dto.SubscriptionType ?? string.Empty).Trim();
        var days = MonetizationService.NormalizeDurationDays(dto.DurationDays);
        var method = string.IsNullOrWhiteSpace(dto.PaymentMethod) ? "UPI" : dto.PaymentMethod.Trim();

        if (string.Equals(subType, "CreatorPlan", StringComparison.OrdinalIgnoreCase))
        {
            var tier = MonetizationService.NormalizeCreatorPlanTier(dto.PlanTier);
            var amount = MonetizationService.GetCreatorPlanPrice(tier, days);

            if (string.Equals(method, "Wallet", StringComparison.OrdinalIgnoreCase))
            {
                var ledger = await MonetizationService.BuildChefLedgerAsync(_db);
                var available = ledger.Chefs.FirstOrDefault(c => c.ChefId == buyerId)?.AvailableBalance ?? 0m;
                if (available < amount)
                    return BadRequest(new { message = $"Insufficient wallet balance (₹{available:F2} available, ₹{amount} required)." });
            }

            var refCode = $"RC-CREATOR-{method.ToUpperInvariant()}-{now:yyyyMMddHHmmss}-{Random.Shared.Next(1000, 9999)}";
            var planRecord = new ChefCreatorPlan
            {
                ChefUserId = buyerId,
                PlanTier = tier,
                DurationDays = days,
                AmountPaid = amount,
                PaymentMethod = method,
                PaymentRef = refCode,
                PurchasedAt = now,
                ExpiresAt = now.AddDays(days),
                Status = "Active"
            };

            _db.ChefCreatorPlans.Add(planRecord);
            await _db.SaveChangesAsync();

            return Ok(new
            {
                success = true,
                message = "Chef Creator Publishing License activated successfully!",
                planId = planRecord.Id,
                planTier = tier,
                amountPaid = amount,
                paymentMethod = method,
                paymentRef = refCode,
                validTill = planRecord.ExpiresAt
            });
        }

        // Channel Membership checkout
        int targetChefId = dto.ChefId.GetValueOrDefault(0);
        if (targetChefId <= 0 && dto.ChefIds.Count > 0) targetChefId = dto.ChefIds[0];

        if (string.Equals(subType, "ChefMembership", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(subType, "ChefVip", StringComparison.OrdinalIgnoreCase) ||
            targetChefId > 0 && !string.Equals(subType, "Gold", StringComparison.OrdinalIgnoreCase))
        {
            if (targetChefId <= 0) return BadRequest(new { message = "Valid ChefId required for Channel Membership." });
            if (targetChefId == buyerId) return BadRequest(new { message = "You cannot subscribe to your own channel." });

            var chef = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == targetChefId);
            if (chef == null) return NotFound(new { message = "Chef channel not found." });

            var amount = MonetizationService.GetChefVipPrice(days);
            var companyShare = Math.Round(amount * MonetizationService.DirectPassCompanyRate, 2);
            var creatorShare = Math.Round(amount - companyShare, 2);
            var refCode = $"RC-SUB-{method.ToUpperInvariant()}-{now:yyyyMMddHHmmss}-{Random.Shared.Next(1000, 9999)}";

            var pass = new MembershipPass
            {
                BuyerUserId = buyerId,
                PassType = "ChefMembership",
                TargetChefIdsJson = JsonSerializer.Serialize(new List<int> { targetChefId }),
                TargetChefNames = chef.Name,
                DurationDays = days,
                AmountPaid = amount,
                CompanyShare = companyShare,
                CreatorShare = creatorShare,
                PaymentMethod = method,
                PaymentRef = refCode,
                PurchasedAt = now,
                ExpiresAt = now.AddDays(days),
                Status = "Active"
            };

            _db.MembershipPasses.Add(pass);

            // Automatically register channel subscription
            var exists = await _db.ChefSubscriptions.AnyAsync(s => s.SubscriberUserId == buyerId && s.ChefUserId == targetChefId);
            if (!exists)
            {
                _db.ChefSubscriptions.Add(new ChefSubscription
                {
                    SubscriberUserId = buyerId,
                    ChefUserId = targetChefId,
                    CreatedAt = now
                });
            }

            _db.Notifications.Add(new Notification
            {
                UserId = buyerId,
                ChefUserId = targetChefId,
                RecipeId = 0,
                Title = $"👑 Joined {chef.Name}'s Channel Membership",
                Message = $"You unlocked all exclusive recipes by {chef.Name} until {now.AddDays(days):dd MMM yyyy}.",
                Link = $"#/chef/{targetChefId}",
                Type = "membership",
                IsRead = false,
                CreatedAt = now
            });

            // Notify Chef of new VIP member
            var buyerUser = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == buyerId);
            var buyerName = !string.IsNullOrWhiteSpace(buyerUser?.Name) ? buyerUser.Name.Trim() : "A food lover";

            _db.Notifications.Add(new Notification
            {
                UserId = targetChefId,
                ChefUserId = buyerId,
                RecipeId = 0,
                Title = "👑 New VIP Channel Member!",
                Message = $"{buyerName} joined your Channel Membership (₹49/mo)! Check your community and subscriber ledger.",
                Link = "#/my-subscribers",
                Type = "new_member",
                IsRead = false,
                CreatedAt = now
            });

            await _db.SaveChangesAsync();

            return Ok(new
            {
                success = true,
                message = $"Successfully joined {chef.Name}'s Channel Membership!",
                passId = pass.Id,
                chefId = targetChefId,
                chefName = chef.Name,
                amountPaid = amount,
                durationDays = days,
                paymentMethod = method,
                paymentRef = refCode,
                validTill = pass.ExpiresAt
            });
        }

        // Gold Pass / All-Access checkout
        var goldAmount = MonetizationService.GetGoldPrice(days);
        var goldCompany = Math.Round(goldAmount * MonetizationService.GoldPassCompanyRate, 2);
        var goldCreator = Math.Round(goldAmount - goldCompany, 2);
        var goldRef = $"RC-GOLD-{method.ToUpperInvariant()}-{now:yyyyMMddHHmmss}-{Random.Shared.Next(1000, 9999)}";

        var goldPass = new MembershipPass
        {
            BuyerUserId = buyerId,
            PassType = "Gold",
            TargetChefIdsJson = "[]",
            TargetChefNames = "All Chefs (RasoiCraft Gold All-Access)",
            DurationDays = days,
            AmountPaid = goldAmount,
            CompanyShare = goldCompany,
            CreatorShare = goldCreator,
            PaymentMethod = method,
            PaymentRef = goldRef,
            PurchasedAt = now,
            ExpiresAt = now.AddDays(days),
            Status = "Active"
        };

        _db.MembershipPasses.Add(goldPass);
        await _db.SaveChangesAsync();

        return Ok(new
        {
            success = true,
            message = "RasoiCraft All-Access Gold Subscription activated!",
            passId = goldPass.Id,
            amountPaid = goldAmount,
            durationDays = days,
            paymentMethod = method,
            paymentRef = goldRef,
            validTill = goldPass.ExpiresAt
        });
    }
}
