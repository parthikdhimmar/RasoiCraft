namespace RecipeAPI.Models;

public class ChefCreatorPlan
{
    public int Id { get; set; }
    public int ChefUserId { get; set; }
    public string PlanTier { get; set; } = "VipCreator"; // VipCreator | GoldCreator
    public int DurationDays { get; set; } = 30; // 30 | 180 | 365
    public decimal AmountPaid { get; set; }
    public string PaymentMethod { get; set; } = "UPI"; // UPI | Card | NetBanking | Wallet
    public string PaymentRef { get; set; } = string.Empty;
    public DateTime PurchasedAt { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAt { get; set; }
    public string Status { get; set; } = "Active"; // Active | Expired
}

