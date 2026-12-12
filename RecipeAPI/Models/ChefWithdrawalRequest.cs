namespace RecipeAPI.Models;

public class ChefWithdrawalRequest
{
    public int Id { get; set; }
    public int ChefUserId { get; set; }
    public decimal Amount { get; set; }
    public string PayoutMethod { get; set; } = "UPI"; // UPI | Bank
    public string UpiOrAccountDetails { get; set; } = string.Empty;
    public string Status { get; set; } = "Pending"; // Pending | Paid | Rejected
    public string? TransactionRef { get; set; }
    public string? AdminNote { get; set; }
    public DateTime RequestedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ProcessedAt { get; set; }
}

