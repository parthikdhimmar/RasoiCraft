using Microsoft.EntityFrameworkCore;
using RecipeAPI.Models;

namespace RecipeAPI.Data;

public class ApplicationDbContext : DbContext
{
    public ApplicationDbContext(
        DbContextOptions<ApplicationDbContext> options
    ) : base(options)
    {
    }

    public DbSet<User> Users => Set<User>();

    public DbSet<Recipe> Recipes => Set<Recipe>();

    public DbSet<Category> Categories => Set<Category>();

    public DbSet<RecipeImage> RecipeImages =>
        Set<RecipeImage>();

    public DbSet<Review> Reviews => Set<Review>();

    public DbSet<Favourite> Favourites =>
        Set<Favourite>();

    public DbSet<MealPlan> MealPlans =>
        Set<MealPlan>();

    public DbSet<ContactMessage> ContactMessages =>
        Set<ContactMessage>();

    public DbSet<RecipeView> RecipeViews =>
        Set<RecipeView>();

    public DbSet<RecipeLike> RecipeLikes =>
        Set<RecipeLike>();

    public DbSet<ChefSubscription> ChefSubscriptions =>
        Set<ChefSubscription>();

    public DbSet<MembershipPass> MembershipPasses =>
        Set<MembershipPass>();

    public DbSet<SponsoredAd> SponsoredAds =>
        Set<SponsoredAd>();

    public DbSet<ChefWithdrawalRequest> ChefWithdrawalRequests =>
        Set<ChefWithdrawalRequest>();

    public DbSet<ChefCreatorPlan> ChefCreatorPlans =>
        Set<ChefCreatorPlan>();

    public DbSet<Notification> Notifications =>
        Set<Notification>();

    public DbSet<ChatConversation> ChatConversations =>
        Set<ChatConversation>();

    public DbSet<ChatMessage> ChatMessages =>
        Set<ChatMessage>();

    public DbSet<BlockedUser> BlockedUsers =>
        Set<BlockedUser>();

    public DbSet<ChefStatus> ChefStatuses =>
        Set<ChefStatus>();

    public DbSet<ChefStatusView> ChefStatusViews =>
        Set<ChefStatusView>();

    protected override void OnModelCreating(
        ModelBuilder modelBuilder
    )
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder
            .Entity<User>()
            .HasIndex(user => user.Email)
            .IsUnique();

        modelBuilder
            .Entity<User>()
            .HasIndex(user => user.UniqueId)
            .IsUnique();

        modelBuilder
            .Entity<Recipe>()
            .HasIndex(recipe => recipe.Slug)
            .IsUnique();

        modelBuilder
            .Entity<Category>()
            .HasIndex(category => category.Slug)
            .IsUnique();

        modelBuilder
            .Entity<Favourite>()
            .HasIndex(favourite => new
            {
                favourite.UserId,
                favourite.RecipeId
            })
            .IsUnique();

        modelBuilder
            .Entity<Recipe>()
            .HasOne(recipe => recipe.User)
            .WithMany(user => user.Recipes)
            .HasForeignKey(recipe => recipe.UserId)
            .OnDelete(DeleteBehavior.SetNull);

        modelBuilder
            .Entity<RecipeView>()
            .HasIndex(v => new { v.RecipeId, v.ViewerKey });

        modelBuilder
            .Entity<RecipeLike>()
            .HasIndex(l => new { l.RecipeId, l.UserId })
            .IsUnique();

        modelBuilder
            .Entity<ChefSubscription>()
            .HasIndex(s => new { s.SubscriberUserId, s.ChefUserId })
            .IsUnique();
    }
}
