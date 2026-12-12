using Microsoft.EntityFrameworkCore;
using RecipeAPI.Data;
using RecipeAPI.Models;
using System.Text.Json;

namespace RecipeAPI.Services;

public static class MonetizationService
{
    public const decimal ViewRatePerSingle = 0.10m;        // ₹10 per 100 verified views
    public const decimal SubscriberRatePerSingle = 0.30m;  // ₹30 per 100 verified subscribers
    public const decimal MinimumWithdrawalAmount = 500m;

    public const decimal ChefVipPrice30Days = 49m;
    public const decimal ChefVipPrice180Days = 249m;
    public const decimal ChefVipPrice365Days = 449m;

    public const decimal Combo2ChefsPrice30Days = 89m;
    public const decimal Combo3ChefsPrice30Days = 119m;
    public const decimal Combo4ChefsPrice30Days = 139m;
    public const decimal Combo2ChefsPrice180Days = 449m;
    public const decimal Combo3ChefsPrice180Days = 599m;
    public const decimal Combo4ChefsPrice180Days = 699m;
    public const decimal Combo2ChefsPrice365Days = 799m;
    public const decimal Combo3ChefsPrice365Days = 1049m;
    public const decimal Combo4ChefsPrice365Days = 1249m;

    public const decimal GoldPrice30Days = 199m;
    public const decimal GoldPrice180Days = 999m;
    public const decimal GoldPrice365Days = 1799m;

    public const decimal VipCreatorPrice30Days = 49m;
    public const decimal VipCreatorPrice180Days = 249m;
    public const decimal VipCreatorPrice365Days = 449m;

    public const decimal GoldCreatorPrice30Days = 99m;
    public const decimal GoldCreatorPrice180Days = 499m;
    public const decimal GoldCreatorPrice365Days = 899m;

    public const decimal DirectPassCompanyRate = 0.20m; // 20% company, 80% chef on VIP & Combo
    public const decimal GoldPassCompanyRate = 0.40m;   // 40% company, 60% creator pool on Gold

    public static string NormalizeCreatorPlanTier(string? tier)
    {
        var t = tier?.Trim() ?? "";
        if (string.Equals(t, "Both", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(t, "ComboCreator", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(t, "VipAndGold", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(t, "Dual", StringComparison.OrdinalIgnoreCase))
            return "ComboCreator";

        return string.Equals(t, "GoldCreator", StringComparison.OrdinalIgnoreCase) ||
               string.Equals(t, "Gold", StringComparison.OrdinalIgnoreCase)
            ? "GoldCreator"
            : "VipCreator";
    }

    public static decimal GetCreatorPlanPrice(string? tier, int durationDays)
    {
        var days = NormalizeDurationDays(durationDays);
        var normalized = NormalizeCreatorPlanTier(tier);
        return (normalized, days) switch
        {
            ("ComboCreator", 365) => VipCreatorPrice365Days + GoldCreatorPrice365Days,
            ("ComboCreator", 180) => VipCreatorPrice180Days + GoldCreatorPrice180Days,
            ("ComboCreator", _) => VipCreatorPrice30Days + GoldCreatorPrice30Days,
            ("GoldCreator", 365) => GoldCreatorPrice365Days,
            ("GoldCreator", 180) => GoldCreatorPrice180Days,
            ("GoldCreator", _) => GoldCreatorPrice30Days,
            (_, 365) => VipCreatorPrice365Days,
            (_, 180) => VipCreatorPrice180Days,
            _ => VipCreatorPrice30Days
        };
    }

    public static int NormalizeDurationDays(int durationDays) => durationDays switch
    {
        365 => 365,
        180 => 180,
        _ => 30
    };

    public static decimal GetChefVipPrice(int durationDays) => NormalizeDurationDays(durationDays) switch
    {
        365 => ChefVipPrice365Days,
        180 => ChefVipPrice180Days,
        _ => ChefVipPrice30Days
    };

    public static decimal GetComboPrice(int chefCount, int durationDays = 30)
    {
        var days = NormalizeDurationDays(durationDays);
        return (chefCount, days) switch
        {
            (2, 30) => Combo2ChefsPrice30Days,
            (3, 30) => Combo3ChefsPrice30Days,
            (4, 30) => Combo4ChefsPrice30Days,
            (2, 180) => Combo2ChefsPrice180Days,
            (3, 180) => Combo3ChefsPrice180Days,
            (4, 180) => Combo4ChefsPrice180Days,
            (2, 365) => Combo2ChefsPrice365Days,
            (3, 365) => Combo3ChefsPrice365Days,
            (4, 365) => Combo4ChefsPrice365Days,
            _ => throw new ArgumentException("Combo pass requires 2 to 4 chefs.")
        };
    }

    public static decimal GetGoldPrice(int durationDays) => NormalizeDurationDays(durationDays) switch
    {
        365 => GoldPrice365Days,
        180 => GoldPrice180Days,
        _ => GoldPrice30Days
    };

    public static List<int> ParseChefIds(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new List<int>();
        try
        {
            return JsonSerializer.Deserialize<List<int>>(json) ?? new List<int>();
        }
        catch
        {
            return new List<int>();
        }
    }

    public static object GetOfficialPlansPayload() => new
    {
        currency = "INR",
        minimumWithdrawal = MinimumWithdrawalAmount,
        commissions = new
        {
            viewReward = new { ratePer100 = 10m, perView = ViewRatePerSingle, note = "₹10 per 100 verified unique non-self recipe views" },
            subscriberReward = new { ratePer100 = 30m, perSubscriber = SubscriberRatePerSingle, note = "₹30 per 100 verified subscribers" },
            chefVipSplit = new { companyPercent = 20, chefPercent = 80 },
            chefComboSplit = new { companyPercent = 20, chefPercent = 80, note = "80% divided equally among selected chefs" },
            goldPoolSplit = new { companyPercent = 40, creatorPoolPercent = 60, note = "60% Creator Pool distributed by verified recipe views" },
            adsRevenue = new { companyPercent = 100, note = "100% Sponsor Ad revenue stays with Company to fund platform & view rewards" }
        },
        passes = new object[]
        {
            new
            {
                passType = "ChefVip",
                title = "Chef VIP Pass",
                subtitle = "Unlock 1 favourite chef's all recipes, VIP secrets & PDFs",
                price = ChefVipPrice30Days,
                durationDays = 30,
                priceOptions = new object[]
                {
                    new { durationDays = 30, label = "1 Month", price = ChefVipPrice30Days },
                    new { durationDays = 180, label = "6 Months", price = ChefVipPrice180Days },
                    new { durationDays = 365, label = "1 Year", price = ChefVipPrice365Days }
                },
                minChefs = 1,
                maxChefs = 1,
                adFreeScope = "Selected Chef's profile & recipes",
                features = new[]
                {
                    "Full access to 1 selected chef's regular + VIP recipes",
                    "Download PDF & Print Recipe unlocked",
                    "Zero ads across that chef's channel & dishes",
                    "Valid for 30 days from purchase date"
                }
            },
            new
            {
                passType = "ChefCombo",
                title = "Multi-Chef Combo Pass",
                subtitle = "Pick 2 to 4 chefs and unlock all their kitchens together",
                priceOptions = new object[]
                {
                    new { durationDays = 30, chefs = 2, price = Combo2ChefsPrice30Days },
                    new { durationDays = 30, chefs = 3, price = Combo3ChefsPrice30Days },
                    new { durationDays = 30, chefs = 4, price = Combo4ChefsPrice30Days },
                    new { durationDays = 180, chefs = 2, price = Combo2ChefsPrice180Days },
                    new { durationDays = 180, chefs = 3, price = Combo3ChefsPrice180Days },
                    new { durationDays = 180, chefs = 4, price = Combo4ChefsPrice180Days },
                    new { durationDays = 365, chefs = 2, price = Combo2ChefsPrice365Days },
                    new { durationDays = 365, chefs = 3, price = Combo3ChefsPrice365Days },
                    new { durationDays = 365, chefs = 4, price = Combo4ChefsPrice365Days }
                },
                minChefs = 2,
                maxChefs = 4,
                adFreeScope = "All selected chefs' profiles & recipes",
                features = new[]
                {
                    "Select minimum 2 and up to 4 chefs with search",
                    "Save up to 29% compared to separate Chef VIP passes",
                    "Zero ads on every selected chef's dishes & channel",
                    "Download PDF & Print unlocked for 30 days"
                }
            },
            new
            {
                passType = "Gold",
                title = "RasoiCraft Gold Pass",
                subtitle = "All Chefs Unlimited Access + 100% Ad-Free Site-Wide",
                priceOptions = new object[]
                {
                    new { durationDays = 30, label = "1 Month", price = GoldPrice30Days },
                    new { durationDays = 180, label = "6 Months", price = GoldPrice180Days },
                    new { durationDays = 365, label = "1 Year", price = GoldPrice365Days }
                },
                minChefs = 0,
                maxChefs = 0,
                adFreeScope = "100% Ad-Free everywhere on RasoiCraft",
                features = new[]
                {
                    "Instant access to EVERY chef's VIP & normal recipes",
                    "Zero ads across Home, Recipes & Open Recipe pages",
                    "Unlimited Recipe PDF downloads & Print access",
                    "Supports creators via the 60% Gold Creator Pool"
                }
            }
        },
        adPackages = new object[]
        {
            new { placement = "HomeBanner", label = "Home Page Banner", days7 = 999m, days30 = 2999m },
            new { placement = "OpenRecipe", label = "Open Recipe Inline Strip", days7 = 699m, days30 = 1999m },
            new { placement = "RecipesSidebar", label = "All Recipes Sidebar Card", days7 = 599m, days30 = 1499m }
        }
    };

    public static async Task<ChefLedgerResult> BuildChefLedgerAsync(ApplicationDbContext db)
    {
        var users = await db.Users.AsNoTracking().ToListAsync();
        var recipes = await db.Recipes.AsNoTracking().ToListAsync();
        var views = await db.RecipeViews.AsNoTracking().ToListAsync();
        var subs = await db.ChefSubscriptions.AsNoTracking().ToListAsync();
        var passes = await db.MembershipPasses.AsNoTracking().ToListAsync();
        var ads = await db.SponsoredAds.AsNoTracking().ToListAsync();
        var withdrawals = await db.ChefWithdrawalRequests.AsNoTracking().ToListAsync();
        var creatorPlans = await db.ChefCreatorPlans.AsNoTracking().ToListAsync();
        var now = DateTime.UtcNow;

        var recipeOwnerById = recipes
            .Where(r => r.UserId.HasValue)
            .ToDictionary(r => r.Id, r => r.UserId!.Value);

        var verifiedViewsByChef = new Dictionary<int, int>();
        foreach (var v in views)
        {
            if (!recipeOwnerById.TryGetValue(v.RecipeId, out var chefId)) continue;
            if (v.ViewerUserId.HasValue && v.ViewerUserId.Value == chefId) continue;
            verifiedViewsByChef[chefId] = verifiedViewsByChef.GetValueOrDefault(chefId, 0) + 1;
        }

        var totalPlatformVerifiedViews = verifiedViewsByChef.Values.Sum();

        var subsByChef = subs
            .GroupBy(s => s.ChefUserId)
            .ToDictionary(g => g.Key, g => g.Count());

        var vipDirectByChef = new Dictionary<int, decimal>();
        var comboDirectByChef = new Dictionary<int, decimal>();
        decimal totalGoldPool = 0m;

        foreach (var p in passes)
        {
            if (string.Equals(p.PassType, "ChefVip", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(p.PassType, "ChefMembership", StringComparison.OrdinalIgnoreCase))
            {
                var ids = ParseChefIds(p.TargetChefIdsJson);
                if (ids.Count > 0)
                {
                    var share = Math.Round(p.CreatorShare / ids.Count, 2);
                    foreach (var cid in ids)
                        vipDirectByChef[cid] = vipDirectByChef.GetValueOrDefault(cid, 0m) + share;
                }
            }
            else if (string.Equals(p.PassType, "ChefCombo", StringComparison.OrdinalIgnoreCase))
            {
                var ids = ParseChefIds(p.TargetChefIdsJson);
                if (ids.Count > 0)
                {
                    var share = Math.Round(p.CreatorShare / ids.Count, 2);
                    foreach (var cid in ids)
                        comboDirectByChef[cid] = comboDirectByChef.GetValueOrDefault(cid, 0m) + share;
                }
            }
            else if (string.Equals(p.PassType, "Gold", StringComparison.OrdinalIgnoreCase))
            {
                totalGoldPool += p.CreatorShare;
            }
        }

        var chefUserIds = users
            .Where(u => recipes.Any(r => r.UserId == u.Id)
                     || vipDirectByChef.ContainsKey(u.Id)
                     || comboDirectByChef.ContainsKey(u.Id)
                     || withdrawals.Any(w => w.ChefUserId == u.Id))
            .Select(u => u.Id)
            .Distinct()
            .ToHashSet();

        var summaries = new List<ChefEarningsSummary>();
        foreach (var u in users.Where(u => chefUserIds.Contains(u.Id)))
        {
            var chefRecipes = recipes.Where(r => r.UserId == u.Id).ToList();
            var viewCount = verifiedViewsByChef.GetValueOrDefault(u.Id, 0);
            var subCount = subsByChef.GetValueOrDefault(u.Id, 0);

            var viewEarned = Math.Round(viewCount * ViewRatePerSingle, 2);
            var subEarned = Math.Round(subCount * SubscriberRatePerSingle, 2);
            var vipEarned = Math.Round(vipDirectByChef.GetValueOrDefault(u.Id, 0m), 2);
            var comboEarned = Math.Round(comboDirectByChef.GetValueOrDefault(u.Id, 0m), 2);
            var goldShareEarned = totalPlatformVerifiedViews > 0 && viewCount > 0
                ? Math.Round(totalGoldPool * ((decimal)viewCount / totalPlatformVerifiedViews), 2)
                : 0m;

            var totalEarned = Math.Round(viewEarned + subEarned + vipEarned + comboEarned + goldShareEarned, 2);

            var chefWds = withdrawals.Where(w => w.ChefUserId == u.Id).ToList();
            var paidAmount = Math.Round(chefWds.Where(w => w.Status == "Paid").Sum(w => w.Amount), 2);
            var pendingAmount = Math.Round(chefWds.Where(w => w.Status == "Pending").Sum(w => w.Amount), 2);
            var chefPlans = creatorPlans.Where(cp => cp.ChefUserId == u.Id).ToList();
            var walletPlanSpent = Math.Round(chefPlans.Where(cp => string.Equals(cp.PaymentMethod, "Wallet", StringComparison.OrdinalIgnoreCase)).Sum(cp => cp.AmountPaid), 2);
            var activePlan = chefPlans
                .Where(cp => cp.ExpiresAt > now && cp.Status == "Active")
                .OrderByDescending(cp => string.Equals(cp.PlanTier, "GoldCreator", StringComparison.OrdinalIgnoreCase))
                .ThenByDescending(cp => cp.ExpiresAt)
                .FirstOrDefault();
            var availableBalance = Math.Max(0m, Math.Round(totalEarned - paidAmount - pendingAmount - walletPlanSpent, 2));

            summaries.Add(new ChefEarningsSummary
            {
                ChefId = u.Id,
                ChefName = u.Name,
                ChefEmail = u.Email,
                City = u.City,
                ProfileImageUrl = u.ProfileImageUrl,
                TotalRecipes = chefRecipes.Count,
                VipRecipesCount = chefRecipes.Count(r => r.IsVipOnly),
                VerifiedViews = viewCount,
                SubscribersCount = subCount,
                ViewsEarned = viewEarned,
                SubscribersEarned = subEarned,
                VipPassEarned = vipEarned,
                ComboPassEarned = comboEarned,
                GoldPoolEarned = goldShareEarned,
                TotalEarned = totalEarned,
                PaidOut = paidAmount,
                PendingWithdrawal = pendingAmount,
                WalletSpentOnPlans = walletPlanSpent,
                AvailableBalance = availableBalance,
                ActiveCreatorPlanTier = activePlan?.PlanTier,
                ActiveCreatorPlanExpiresAt = activePlan?.ExpiresAt
            });
        }

        var grossPassRevenue = Math.Round(passes.Sum(p => p.AmountPaid), 2);
        var companyPassShare = Math.Round(passes.Sum(p => p.CompanyShare), 2);
        var totalCreatorPassPool = Math.Round(passes.Sum(p => p.CreatorShare), 2);
        var adsRevenue = Math.Round(ads.Sum(a => a.ChargeAmount), 2);
        var creatorPlansRevenue = Math.Round(creatorPlans.Sum(cp => cp.AmountPaid), 2);
        var totalViewRewards = Math.Round(summaries.Sum(s => s.ViewsEarned), 2);
        var totalSubBonuses = Math.Round(summaries.Sum(s => s.SubscribersEarned), 2);
        var companyGrossInflow = Math.Round(grossPassRevenue + adsRevenue + creatorPlansRevenue, 2);
        var totalChefEarningsLiability = Math.Round(summaries.Sum(s => s.TotalEarned), 2);
        var netCompanyProfit = Math.Max(0m, Math.Round((companyPassShare + adsRevenue + creatorPlansRevenue) - totalViewRewards - totalSubBonuses, 2));

        return new ChefLedgerResult
        {
            Chefs = summaries.OrderByDescending(c => c.TotalEarned).ThenByDescending(c => c.VerifiedViews).ToList(),
            GrossPassRevenue = grossPassRevenue,
            CompanyPassShare = companyPassShare,
            TotalCreatorPassPool = totalCreatorPassPool,
            GoldPoolTotal = Math.Round(totalGoldPool, 2),
            TotalPlatformVerifiedViews = totalPlatformVerifiedViews,
            AdsRevenue = adsRevenue,
            CreatorPlansRevenue = creatorPlansRevenue,
            TotalViewRewards = totalViewRewards,
            TotalSubBonuses = totalSubBonuses,
            CompanyGrossInflow = companyGrossInflow,
            TotalChefEarningsLiability = totalChefEarningsLiability,
            NetCompanyProfit = netCompanyProfit,
            TotalPaidOut = Math.Round(withdrawals.Where(w => w.Status == "Paid").Sum(w => w.Amount), 2),
            TotalPendingPayouts = Math.Round(withdrawals.Where(w => w.Status == "Pending").Sum(w => w.Amount), 2)
        };
    }
}

public class ChefEarningsSummary
{
    public int ChefId { get; set; }
    public string ChefName { get; set; } = string.Empty;
    public string ChefEmail { get; set; } = string.Empty;
    public string? City { get; set; }
    public string? ProfileImageUrl { get; set; }
    public int TotalRecipes { get; set; }
    public int VipRecipesCount { get; set; }
    public int VerifiedViews { get; set; }
    public int SubscribersCount { get; set; }
    public decimal ViewsEarned { get; set; }
    public decimal SubscribersEarned { get; set; }
    public decimal VipPassEarned { get; set; }
    public decimal ComboPassEarned { get; set; }
    public decimal GoldPoolEarned { get; set; }
    public decimal TotalEarned { get; set; }
    public decimal PaidOut { get; set; }
    public decimal PendingWithdrawal { get; set; }
    public decimal WalletSpentOnPlans { get; set; }
    public decimal AvailableBalance { get; set; }
    public string? ActiveCreatorPlanTier { get; set; }
    public DateTime? ActiveCreatorPlanExpiresAt { get; set; }
}

public class ChefLedgerResult
{
    public List<ChefEarningsSummary> Chefs { get; set; } = new();
    public decimal GrossPassRevenue { get; set; }
    public decimal CompanyPassShare { get; set; }
    public decimal TotalCreatorPassPool { get; set; }
    public decimal GoldPoolTotal { get; set; }
    public int TotalPlatformVerifiedViews { get; set; }
    public decimal AdsRevenue { get; set; }
    public decimal CreatorPlansRevenue { get; set; }
    public decimal TotalViewRewards { get; set; }
    public decimal TotalSubBonuses { get; set; }
    public decimal CompanyGrossInflow { get; set; }
    public decimal TotalChefEarningsLiability { get; set; }
    public decimal NetCompanyProfit { get; set; }
    public decimal TotalPaidOut { get; set; }
    public decimal TotalPendingPayouts { get; set; }
}

