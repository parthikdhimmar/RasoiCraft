namespace RecipeAPI.Models;

public class SponsoredAd
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string ImageUrl { get; set; } = string.Empty;
    public string TargetUrl { get; set; } = string.Empty;
    public string CtaText { get; set; } = "Visit Sponsor";
    public string Placement { get; set; } = "HomeBanner"; // HomeBanner | RecipesSidebar | OpenRecipe
    public decimal ChargeAmount { get; set; }
    public int DurationDays { get; set; } = 30;
    public int ImpressionsCount { get; set; }
    public int ClicksCount { get; set; }
    public bool IsPublished { get; set; } = true;
    public DateTime StartsAt { get; set; } = DateTime.UtcNow;
    public DateTime EndsAt { get; set; } = DateTime.UtcNow.AddDays(30);
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

