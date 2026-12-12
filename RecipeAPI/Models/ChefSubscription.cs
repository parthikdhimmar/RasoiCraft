namespace RecipeAPI.Models;

public class ChefSubscription
{
    public int Id { get; set; }
    public int SubscriberUserId { get; set; }
    public int ChefUserId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

