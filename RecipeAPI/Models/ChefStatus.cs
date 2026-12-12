namespace RecipeAPI.Models;

public class ChefStatus
{
    public int Id { get; set; }

    public int ChefUserId { get; set; }
    public User? ChefUser { get; set; }

    public string MediaUrl { get; set; } = string.Empty;
    public string MediaType { get; set; } = "image"; // "image" or "video"

    public string Caption { get; set; } = string.Empty;

    public int? RecipeId { get; set; }
    public Recipe? Recipe { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAt { get; set; } = DateTime.UtcNow.AddHours(24);

    public bool IsDeleted { get; set; } = false;

    public ICollection<ChefStatusView> Views { get; set; } = new List<ChefStatusView>();
}

public class ChefStatusView
{
    public int Id { get; set; }

    public int StatusId { get; set; }
    public ChefStatus? Status { get; set; }

    public int ViewerUserId { get; set; }
    public User? ViewerUser { get; set; }

    public DateTime ViewedAt { get; set; } = DateTime.UtcNow;
}
