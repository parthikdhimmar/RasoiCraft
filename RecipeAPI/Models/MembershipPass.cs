namespace RecipeAPI.Models;

public class MembershipPass
{
    public int Id { get; set; }
    public int BuyerUserId { get; set; }
    public string PassType { get; set; } = "ChefVip"; // ChefVip | ChefCombo | Gold
    public string TargetChefIdsJson { get; set; } = "[]";
    public string TargetChefNames { get; set; } = string.Empty;
    public int DurationDays { get; set; } = 30;
    public decimal AmountPaid { get; set; }
    public decimal CompanyShare { get; set; }
    public decimal CreatorShare { get; set; }
    public string PaymentMethod { get; set; } = "UPI";
    public string PaymentRef { get; set; } = string.Empty;
    public DateTime PurchasedAt { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAt { get; set; } = DateTime.UtcNow.AddDays(30);
    public string Status { get; set; } = "Active";
}

