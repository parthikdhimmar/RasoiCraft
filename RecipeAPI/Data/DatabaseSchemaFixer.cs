using Microsoft.EntityFrameworkCore;
using System.Data;

namespace RecipeAPI.Data;

public static class DatabaseSchemaFixer
{
    public static void Apply(ApplicationDbContext db)
    {
        try
        {
            if (db.Database.IsSqlServer())
            {
                db.Database.ExecuteSqlRaw(@"
IF OBJECT_ID(N'[Users]', N'U') IS NOT NULL
BEGIN
    IF COL_LENGTH(N'[Users]', N'UniqueId') IS NULL
        ALTER TABLE [Users] ADD [UniqueId] nvarchar(32) NULL;

    UPDATE [Users] SET [UniqueId] = REPLACE(CONVERT(nvarchar(36), NEWID()), '-', '') WHERE [UniqueId] IS NULL OR LTRIM(RTRIM([UniqueId])) = '';
    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Users_UniqueId' AND object_id = OBJECT_ID(N'[Users]'))
        CREATE UNIQUE INDEX [IX_Users_UniqueId] ON [Users]([UniqueId]);
END;

IF OBJECT_ID(N'[Recipes]', N'U') IS NOT NULL
BEGIN
    IF COL_LENGTH(N'[Recipes]', N'UserId') IS NULL
        ALTER TABLE [Recipes] ADD [UserId] int NULL;

    IF COL_LENGTH(N'[Recipes]', N'UserName') IS NULL
        ALTER TABLE [Recipes] ADD [UserName] nvarchar(max) NULL;

    IF COL_LENGTH(N'[Recipes]', N'UserEmail') IS NULL
        ALTER TABLE [Recipes] ADD [UserEmail] nvarchar(max) NULL;
    IF COL_LENGTH(N'[Recipes]', N'Section') IS NULL
        ALTER TABLE [Recipes] ADD [Section] nvarchar(100) NOT NULL CONSTRAINT DF_Recipes_Section DEFAULT N'Main Course';
    IF COL_LENGTH(N'[Recipes]', N'IsTrending') IS NULL
        ALTER TABLE [Recipes] ADD [IsTrending] bit NOT NULL CONSTRAINT DF_Recipes_IsTrending DEFAULT 0;
    IF COL_LENGTH(N'[Recipes]', N'IsHealthy') IS NULL
        ALTER TABLE [Recipes] ADD [IsHealthy] bit NOT NULL CONSTRAINT DF_Recipes_IsHealthy DEFAULT 0;
    IF COL_LENGTH(N'[Recipes]', N'IsNewPick') IS NULL
        ALTER TABLE [Recipes] ADD [IsNewPick] bit NOT NULL CONSTRAINT DF_Recipes_IsNewPick DEFAULT 0;
    IF COL_LENGTH(N'[Recipes]', N'IsVipOnly') IS NULL
        ALTER TABLE [Recipes] ADD [IsVipOnly] bit NOT NULL CONSTRAINT DF_Recipes_IsVipOnly DEFAULT 0;
    IF COL_LENGTH(N'[Recipes]', N'AccessTier') IS NULL
        ALTER TABLE [Recipes] ADD [AccessTier] nvarchar(20) NOT NULL CONSTRAINT DF_Recipes_AccessTier DEFAULT N'Free';
    IF COL_LENGTH(N'[Recipes]', N'HealthyStatus') IS NULL
        ALTER TABLE [Recipes] ADD [HealthyStatus] nvarchar(32) NOT NULL CONSTRAINT DF_Recipes_HealthyStatus DEFAULT N'None';
    IF COL_LENGTH(N'[Recipes]', N'HealthyReviewNote') IS NULL
        ALTER TABLE [Recipes] ADD [HealthyReviewNote] nvarchar(max) NULL;
    IF COL_LENGTH(N'[Recipes]', N'HealthyReviewedAt') IS NULL
        ALTER TABLE [Recipes] ADD [HealthyReviewedAt] datetime2 NULL;
    UPDATE [Recipes] SET [AccessTier] = N'Vip' WHERE [IsVipOnly] = 1 AND ([AccessTier] IS NULL OR [AccessTier] = N'Free');
    UPDATE [Recipes] SET [HealthyStatus] = N'Approved' WHERE [IsHealthy] = 1 AND ([HealthyStatus] IS NULL OR [HealthyStatus] = N'None');
END;

IF OBJECT_ID(N'[MembershipPasses]', N'U') IS NULL
BEGIN
    CREATE TABLE [MembershipPasses] (
        [Id] int IDENTITY(1,1) NOT NULL PRIMARY KEY,
        [BuyerUserId] int NOT NULL,
        [PassType] nvarchar(32) NOT NULL,
        [TargetChefIdsJson] nvarchar(max) NOT NULL,
        [TargetChefNames] nvarchar(max) NOT NULL,
        [DurationDays] int NOT NULL DEFAULT 30,
        [AmountPaid] decimal(18,2) NOT NULL,
        [CompanyShare] decimal(18,2) NOT NULL,
        [CreatorShare] decimal(18,2) NOT NULL,
        [PaymentMethod] nvarchar(32) NOT NULL,
        [PaymentRef] nvarchar(64) NOT NULL,
        [PurchasedAt] datetime2 NOT NULL,
        [ExpiresAt] datetime2 NOT NULL,
        [Status] nvarchar(24) NOT NULL DEFAULT N'Active'
    );
END;

IF OBJECT_ID(N'[SponsoredAds]', N'U') IS NULL
BEGIN
    CREATE TABLE [SponsoredAds] (
        [Id] int IDENTITY(1,1) NOT NULL PRIMARY KEY,
        [Title] nvarchar(200) NOT NULL,
        [Description] nvarchar(max) NOT NULL,
        [ImageUrl] nvarchar(max) NOT NULL,
        [TargetUrl] nvarchar(max) NOT NULL,
        [CtaText] nvarchar(64) NOT NULL DEFAULT N'Visit Sponsor',
        [Placement] nvarchar(32) NOT NULL DEFAULT N'HomeBanner',
        [ChargeAmount] decimal(18,2) NOT NULL,
        [DurationDays] int NOT NULL DEFAULT 30,
        [ImpressionsCount] int NOT NULL DEFAULT 0,
        [ClicksCount] int NOT NULL DEFAULT 0,
        [IsPublished] bit NOT NULL DEFAULT 1,
        [StartsAt] datetime2 NOT NULL,
        [EndsAt] datetime2 NOT NULL,
        [CreatedAt] datetime2 NOT NULL
    );
END;

IF OBJECT_ID(N'[ChefWithdrawalRequests]', N'U') IS NULL
BEGIN
    CREATE TABLE [ChefWithdrawalRequests] (
        [Id] int IDENTITY(1,1) NOT NULL PRIMARY KEY,
        [ChefUserId] int NOT NULL,
        [Amount] decimal(18,2) NOT NULL,
        [PayoutMethod] nvarchar(32) NOT NULL,
        [UpiOrAccountDetails] nvarchar(256) NOT NULL,
        [Status] nvarchar(24) NOT NULL DEFAULT N'Pending',
        [TransactionRef] nvarchar(128) NULL,
        [AdminNote] nvarchar(max) NULL,
        [RequestedAt] datetime2 NOT NULL,
        [ProcessedAt] datetime2 NULL
    );
END;

IF OBJECT_ID(N'[ChefCreatorPlans]', N'U') IS NULL
BEGIN
    CREATE TABLE [ChefCreatorPlans] (
        [Id] int IDENTITY(1,1) NOT NULL PRIMARY KEY,
        [ChefUserId] int NOT NULL,
        [PlanTier] nvarchar(32) NOT NULL DEFAULT N'VipCreator',
        [DurationDays] int NOT NULL DEFAULT 30,
        [AmountPaid] decimal(18,2) NOT NULL,
        [PaymentMethod] nvarchar(32) NOT NULL DEFAULT N'UPI',
        [PaymentRef] nvarchar(64) NOT NULL,
        [PurchasedAt] datetime2 NOT NULL,
        [ExpiresAt] datetime2 NOT NULL,
        [Status] nvarchar(24) NOT NULL DEFAULT N'Active'
    );
END;

IF OBJECT_ID(N'[Notifications]', N'U') IS NULL
BEGIN
    CREATE TABLE [Notifications] (
        [Id] int IDENTITY(1,1) NOT NULL PRIMARY KEY,
        [UserId] int NOT NULL,
        [ChefUserId] int NOT NULL DEFAULT 0,
        [RecipeId] int NOT NULL DEFAULT 0,
        [Title] nvarchar(200) NOT NULL,
        [Message] nvarchar(max) NOT NULL,
        [Link] nvarchar(256) NOT NULL,
        [Type] nvarchar(50) NOT NULL DEFAULT N'free_recipe',
        [IsRead] bit NOT NULL DEFAULT 0,
        [CreatedAt] datetime2 NOT NULL DEFAULT GETUTCDATE()
    );
    CREATE INDEX [IX_Notifications_UserId] ON [Notifications]([UserId]);
END;

IF OBJECT_ID(N'[Reviews]', N'U') IS NOT NULL
BEGIN
    IF COL_LENGTH(N'[Reviews]', N'UserId') IS NULL
        ALTER TABLE [Reviews] ADD [UserId] int NULL;

    IF COL_LENGTH(N'[Reviews]', N'UserName') IS NULL
        ALTER TABLE [Reviews] ADD [UserName] nvarchar(max) NULL;

    IF COL_LENGTH(N'[Reviews]', N'UserEmail') IS NULL
        ALTER TABLE [Reviews] ADD [UserEmail] nvarchar(max) NULL;
END;

IF OBJECT_ID(N'[Users]', N'U') IS NOT NULL
BEGIN
    IF COL_LENGTH(N'[Users]', N'UniqueId') IS NULL
        ALTER TABLE [Users] ADD [UniqueId] nvarchar(32) NULL;

    UPDATE [Users] SET [UniqueId] = REPLACE(CONVERT(nvarchar(36), NEWID()), '-', '') WHERE [UniqueId] IS NULL OR LTRIM(RTRIM([UniqueId])) = '';
    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Users_UniqueId' AND object_id = OBJECT_ID(N'[Users]'))
        CREATE UNIQUE INDEX [IX_Users_UniqueId] ON [Users]([UniqueId]);
END;

IF OBJECT_ID(N'[Recipes]', N'U') IS NOT NULL
BEGIN
    DELETE FROM [Recipes]
    WHERE [UserId] IS NULL
       OR (ISNULL([UserName], N'') = N'' AND ISNULL([UserEmail], N'') = N'');
END;

IF OBJECT_ID(N'[Reviews]', N'U') IS NOT NULL
BEGIN
    DELETE FROM [Reviews]
    WHERE [UserId] IS NULL
       OR [UserId] = 0;
END;
");
                Console.WriteLine("Database owner columns checked/fixed successfully.");
            }
            else if (db.Database.IsSqlite())
            {
                ApplySqliteUserColumns(db);
                ApplySqliteRecipeColumns(db);
                ApplySqliteContactMessages(db);
                ApplySqliteRecipeViews(db);
                ApplySqliteRecipeLikes(db);
                ApplySqliteChefSubscriptions(db);
                ApplySqliteMonetizationTables(db);
                ApplySqliteNotifications(db);
                ApplySqliteChatTables(db);
                ApplySqliteStatusTables(db);
                Console.WriteLine("SQLite user profile, contact, recipe views, chef subscriptions, monetization, notifications, chat, and status tables checked/fixed successfully.");
            }
            else
            {
                Console.WriteLine("Using SQLite - schema fixer skipped.");
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine("DatabaseSchemaFixer failed: " + ex.Message);
        }
    }

    private static void ApplySqliteUserColumns(ApplicationDbContext db)
    {
        var connection = db.Database.GetDbConnection();
        var closeWhenDone = connection.State == ConnectionState.Closed;
        if (closeWhenDone) connection.Open();

        try
        {
            using var tableCommand = connection.CreateCommand();
            tableCommand.CommandText = "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'Users';";
            if (tableCommand.ExecuteScalar() is null) return;

            var columns = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            using var infoCommand = connection.CreateCommand();
            infoCommand.CommandText = "PRAGMA table_info('Users');";
            using (var reader = infoCommand.ExecuteReader())
            {
                while (reader.Read()) columns.Add(reader.GetString(1));
            }

            AddColumnIfMissing(connection, "Users", columns, "UniqueId", "TEXT NULL");
            BackfillSqliteUniqueIds(connection);
            AddColumnIfMissing(connection, "Users", columns, "Phone", "TEXT NULL");
            AddColumnIfMissing(connection, "Users", columns, "City", "TEXT NULL");
            AddColumnIfMissing(connection, "Users", columns, "CookingInterestsJson", "TEXT NULL");
            AddColumnIfMissing(connection, "Users", columns, "DietaryPreference", "TEXT NULL");
            AddColumnIfMissing(connection, "Users", columns, "ProfileImageUrl", "TEXT NULL");
            AddColumnIfMissing(connection, "Users", columns, "TermsAccepted", "INTEGER NOT NULL DEFAULT 0");
            AddColumnIfMissing(connection, "Users", columns, "LastActiveAt", "TEXT NULL");
            DropColumnIfPresent(connection, columns, "Avatar");
            DropColumnIfPresent(connection, columns, "Bio");
        }
        finally
        {
            if (closeWhenDone) connection.Close();
        }
    }

    private static void BackfillSqliteUniqueIds(System.Data.Common.DbConnection connection)
    {
        using var read = connection.CreateCommand();
        read.CommandText = "SELECT Id FROM Users WHERE UniqueId IS NULL OR TRIM(UniqueId) = '';";
        var ids = new List<int>();
        using (var reader = read.ExecuteReader())
        {
            while (reader.Read()) ids.Add(reader.GetInt32(0));
        }

        foreach (var id in ids)
        {
            using var update = connection.CreateCommand();
            update.CommandText = "UPDATE Users SET UniqueId = @uniqueId WHERE Id = @id";
            var uniqueId = update.CreateParameter();
            uniqueId.ParameterName = "@uniqueId";
            uniqueId.Value = Guid.NewGuid().ToString("N");
            update.Parameters.Add(uniqueId);
            var userId = update.CreateParameter();
            userId.ParameterName = "@id";
            userId.Value = id;
            update.Parameters.Add(userId);
            update.ExecuteNonQuery();
        }

        using var index = connection.CreateCommand();
        index.CommandText = "CREATE UNIQUE INDEX IF NOT EXISTS \"IX_Users_UniqueId\" ON \"Users\" (\"UniqueId\");";
        index.ExecuteNonQuery();
    }

    private static void ApplySqliteRecipeColumns(ApplicationDbContext db)
    {
        var connection = db.Database.GetDbConnection();
        var closeWhenDone = connection.State == ConnectionState.Closed;
        if (closeWhenDone) connection.Open();
        try
        {
            using var tableCommand = connection.CreateCommand();
            tableCommand.CommandText = "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'Recipes';";
            if (tableCommand.ExecuteScalar() is null) return;
            var columns = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            using var infoCommand = connection.CreateCommand();
            infoCommand.CommandText = "PRAGMA table_info('Recipes');";
            using var reader = infoCommand.ExecuteReader();
            while (reader.Read()) columns.Add(reader.GetString(1));
            AddColumnIfMissing(connection, "Recipes", columns, "Section", "TEXT NOT NULL DEFAULT 'Main Course'");
            AddColumnIfMissing(connection, "Recipes", columns, "IsTrending", "INTEGER NOT NULL DEFAULT 0");
            AddColumnIfMissing(connection, "Recipes", columns, "IsHealthy", "INTEGER NOT NULL DEFAULT 0");
            AddColumnIfMissing(connection, "Recipes", columns, "IsNewPick", "INTEGER NOT NULL DEFAULT 0");
            AddColumnIfMissing(connection, "Recipes", columns, "IsVipOnly", "INTEGER NOT NULL DEFAULT 0");
            AddColumnIfMissing(connection, "Recipes", columns, "AccessTier", "TEXT NOT NULL DEFAULT 'Free'");
            AddColumnIfMissing(connection, "Recipes", columns, "HealthyStatus", "TEXT NOT NULL DEFAULT 'None'");
            AddColumnIfMissing(connection, "Recipes", columns, "HealthyReviewNote", "TEXT NULL");
            AddColumnIfMissing(connection, "Recipes", columns, "HealthyReviewedAt", "TEXT NULL");
            using (var backfillTier = connection.CreateCommand())
            {
                backfillTier.CommandText = "UPDATE \"Recipes\" SET \"AccessTier\" = 'Vip' WHERE \"IsVipOnly\" = 1 AND (\"AccessTier\" IS NULL OR TRIM(\"AccessTier\") = '' OR \"AccessTier\" = 'Free');";
                backfillTier.ExecuteNonQuery();
            }
            using (var backfillHealthy = connection.CreateCommand())
            {
                backfillHealthy.CommandText = "UPDATE \"Recipes\" SET \"HealthyStatus\" = 'Approved' WHERE \"IsHealthy\" = 1 AND (\"HealthyStatus\" IS NULL OR \"HealthyStatus\" = 'None');";
                backfillHealthy.ExecuteNonQuery();
            }
            using (var cleanStaleGallery = connection.CreateCommand())
            {
                cleanStaleGallery.CommandText = "UPDATE \"Recipes\" SET \"GalleryJson\" = '[]' WHERE \"Id\" = 10 AND \"GalleryJson\" LIKE '%99385b32fc2c420c9663a9e461fbe715%';";
                cleanStaleGallery.ExecuteNonQuery();
            }
        }
        finally { if (closeWhenDone) connection.Close(); }
    }

    private static void AddColumnIfMissing(
        System.Data.Common.DbConnection connection,
        string tableName,
        HashSet<string> columns,
        string columnName,
        string definition)
    {
        if (columns.Contains(columnName)) return;

        using var command = connection.CreateCommand();
        command.CommandText = $"ALTER TABLE \"{tableName}\" ADD COLUMN \"{columnName}\" {definition};";
        command.ExecuteNonQuery();
        columns.Add(columnName);
    }

    private static void DropColumnIfPresent(
        System.Data.Common.DbConnection connection,
        HashSet<string> columns,
        string columnName)
    {
        if (!columns.Contains(columnName)) return;

        using var command = connection.CreateCommand();
        command.CommandText = $"ALTER TABLE \"Users\" DROP COLUMN \"{columnName}\";";
        command.ExecuteNonQuery();
        columns.Remove(columnName);
    }

    private static void ApplySqliteContactMessages(ApplicationDbContext db)
    {
        try
        {
            db.Database.ExecuteSqlRaw(@"
                CREATE TABLE IF NOT EXISTS ""ContactMessages"" (
                    ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_ContactMessages"" PRIMARY KEY AUTOINCREMENT,
                    ""Name"" TEXT NOT NULL,
                    ""Email"" TEXT NOT NULL,
                    ""Subject"" TEXT NOT NULL,
                    ""Message"" TEXT NOT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""IsRead"" INTEGER NOT NULL DEFAULT 0
                );
            ");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error creating SQLite ContactMessages table: {ex.Message}");
        }
    }

    private static void ApplySqliteRecipeViews(ApplicationDbContext db)
    {
        try
        {
            db.Database.ExecuteSqlRaw(@"
                CREATE TABLE IF NOT EXISTS ""RecipeViews"" (
                    ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_RecipeViews"" PRIMARY KEY AUTOINCREMENT,
                    ""RecipeId"" INTEGER NOT NULL,
                    ""ViewerUserId"" INTEGER NULL,
                    ""ViewerKey"" TEXT NOT NULL,
                    ""ViewedAt"" TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS ""IX_RecipeViews_Recipe_Viewer"" ON ""RecipeViews"" (""RecipeId"", ""ViewerKey"");
            ");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error creating SQLite RecipeViews table: {ex.Message}");
        }
    }

    private static void ApplySqliteRecipeLikes(ApplicationDbContext db)
    {
        try
        {
            db.Database.ExecuteSqlRaw(@"
                CREATE TABLE IF NOT EXISTS ""RecipeLikes"" (
                    ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_RecipeLikes"" PRIMARY KEY AUTOINCREMENT,
                    ""RecipeId"" INTEGER NOT NULL,
                    ""UserId"" INTEGER NOT NULL,
                    ""UserName"" TEXT NULL,
                    ""LikedAt"" TEXT NOT NULL
                );
                CREATE UNIQUE INDEX IF NOT EXISTS ""IX_RecipeLikes_Recipe_User"" ON ""RecipeLikes"" (""RecipeId"", ""UserId"");
            ");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error creating SQLite RecipeLikes table: {ex.Message}");
        }
    }

    private static void ApplySqliteChefSubscriptions(ApplicationDbContext db)
    {
        try
        {
            db.Database.ExecuteSqlRaw(@"
                CREATE TABLE IF NOT EXISTS ""ChefSubscriptions"" (
                    ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_ChefSubscriptions"" PRIMARY KEY AUTOINCREMENT,
                    ""SubscriberUserId"" INTEGER NOT NULL,
                    ""ChefUserId"" INTEGER NOT NULL,
                    ""CreatedAt"" TEXT NOT NULL
                );
                CREATE UNIQUE INDEX IF NOT EXISTS ""IX_ChefSubscriptions_Subscriber_Chef"" ON ""ChefSubscriptions"" (""SubscriberUserId"", ""ChefUserId"");
                CREATE INDEX IF NOT EXISTS ""IX_ChefSubscriptions_ChefUserId"" ON ""ChefSubscriptions"" (""ChefUserId"");
            ");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error creating SQLite ChefSubscriptions table: {ex.Message}");
        }
    }

    private static void ApplySqliteMonetizationTables(ApplicationDbContext db)
    {
        try
        {
            db.Database.ExecuteSqlRaw(@"
                CREATE TABLE IF NOT EXISTS ""MembershipPasses"" (
                    ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_MembershipPasses"" PRIMARY KEY AUTOINCREMENT,
                    ""BuyerUserId"" INTEGER NOT NULL,
                    ""PassType"" TEXT NOT NULL,
                    ""TargetChefIdsJson"" TEXT NOT NULL DEFAULT '[]',
                    ""TargetChefNames"" TEXT NOT NULL DEFAULT '',
                    ""DurationDays"" INTEGER NOT NULL DEFAULT 30,
                    ""AmountPaid"" TEXT NOT NULL DEFAULT '0',
                    ""CompanyShare"" TEXT NOT NULL DEFAULT '0',
                    ""CreatorShare"" TEXT NOT NULL DEFAULT '0',
                    ""PaymentMethod"" TEXT NOT NULL DEFAULT 'UPI',
                    ""PaymentRef"" TEXT NOT NULL DEFAULT '',
                    ""PurchasedAt"" TEXT NOT NULL,
                    ""ExpiresAt"" TEXT NOT NULL,
                    ""Status"" TEXT NOT NULL DEFAULT 'Active'
                );
                CREATE INDEX IF NOT EXISTS ""IX_MembershipPasses_Buyer"" ON ""MembershipPasses"" (""BuyerUserId"");

                CREATE TABLE IF NOT EXISTS ""SponsoredAds"" (
                    ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_SponsoredAds"" PRIMARY KEY AUTOINCREMENT,
                    ""Title"" TEXT NOT NULL,
                    ""Description"" TEXT NOT NULL DEFAULT '',
                    ""ImageUrl"" TEXT NOT NULL DEFAULT '',
                    ""TargetUrl"" TEXT NOT NULL DEFAULT '',
                    ""CtaText"" TEXT NOT NULL DEFAULT 'Visit Sponsor',
                    ""Placement"" TEXT NOT NULL DEFAULT 'HomeBanner',
                    ""ChargeAmount"" TEXT NOT NULL DEFAULT '0',
                    ""DurationDays"" INTEGER NOT NULL DEFAULT 30,
                    ""ImpressionsCount"" INTEGER NOT NULL DEFAULT 0,
                    ""ClicksCount"" INTEGER NOT NULL DEFAULT 0,
                    ""IsPublished"" INTEGER NOT NULL DEFAULT 1,
                    ""StartsAt"" TEXT NOT NULL,
                    ""EndsAt"" TEXT NOT NULL,
                    ""CreatedAt"" TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS ""ChefWithdrawalRequests"" (
                    ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_ChefWithdrawalRequests"" PRIMARY KEY AUTOINCREMENT,
                    ""ChefUserId"" INTEGER NOT NULL,
                    ""Amount"" TEXT NOT NULL DEFAULT '0',
                    ""PayoutMethod"" TEXT NOT NULL DEFAULT 'UPI',
                    ""UpiOrAccountDetails"" TEXT NOT NULL DEFAULT '',
                    ""Status"" TEXT NOT NULL DEFAULT 'Pending',
                    ""TransactionRef"" TEXT NULL,
                    ""AdminNote"" TEXT NULL,
                    ""RequestedAt"" TEXT NOT NULL,
                    ""ProcessedAt"" TEXT NULL
                );
                CREATE INDEX IF NOT EXISTS ""IX_ChefWithdrawalRequests_Chef"" ON ""ChefWithdrawalRequests"" (""ChefUserId"");

                CREATE TABLE IF NOT EXISTS ""ChefCreatorPlans"" (
                    ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_ChefCreatorPlans"" PRIMARY KEY AUTOINCREMENT,
                    ""ChefUserId"" INTEGER NOT NULL,
                    ""PlanTier"" TEXT NOT NULL DEFAULT 'VipCreator',
                    ""DurationDays"" INTEGER NOT NULL DEFAULT 30,
                    ""AmountPaid"" TEXT NOT NULL DEFAULT '0',
                    ""PaymentMethod"" TEXT NOT NULL DEFAULT 'UPI',
                    ""PaymentRef"" TEXT NOT NULL DEFAULT '',
                    ""PurchasedAt"" TEXT NOT NULL,
                    ""ExpiresAt"" TEXT NOT NULL,
                    ""Status"" TEXT NOT NULL DEFAULT 'Active'
                );
                CREATE INDEX IF NOT EXISTS ""IX_ChefCreatorPlans_Chef"" ON ""ChefCreatorPlans"" (""ChefUserId"");
            ");

            // Reset any mock / default ad charges so company earnings ledger starts at clean ₹0
            try
            {
                db.Database.ExecuteSqlRaw(@"UPDATE ""SponsoredAds"" SET ""ChargeAmount"" = '0' WHERE ""ChargeAmount"" != '0';");
            }
            catch { }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error creating SQLite monetization tables: {ex.Message}");
        }
    }

    private static void ApplySqliteNotifications(ApplicationDbContext db)
    {
        try
        {
            db.Database.ExecuteSqlRaw(@"
                CREATE TABLE IF NOT EXISTS ""Notifications"" (
                    ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_Notifications"" PRIMARY KEY AUTOINCREMENT,
                    ""UserId"" INTEGER NOT NULL,
                    ""ChefUserId"" INTEGER NOT NULL DEFAULT 0,
                    ""RecipeId"" INTEGER NOT NULL DEFAULT 0,
                    ""Title"" TEXT NOT NULL DEFAULT '',
                    ""Message"" TEXT NOT NULL DEFAULT '',
                    ""Link"" TEXT NOT NULL DEFAULT '',
                    ""Type"" TEXT NOT NULL DEFAULT 'free_recipe',
                    ""IsRead"" INTEGER NOT NULL DEFAULT 0,
                    ""CreatedAt"" TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS ""IX_Notifications_UserId"" ON ""Notifications"" (""UserId"");
            ");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error creating SQLite Notifications table: {ex.Message}");
        }
    }

    private static void ApplySqliteChatTables(ApplicationDbContext db)
    {
        try
        {
            db.Database.ExecuteSqlRaw(@"
                CREATE TABLE IF NOT EXISTS ""ChatConversations"" (
                    ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_ChatConversations"" PRIMARY KEY AUTOINCREMENT,
                    ""User1Id"" INTEGER NOT NULL,
                    ""User2Id"" INTEGER NOT NULL,
                    ""LastMessageText"" TEXT NULL,
                    ""LastMessageType"" TEXT NULL DEFAULT 'text',
                    ""LastMessageSenderId"" INTEGER NULL,
                    ""LastMessageAt"" TEXT NULL,
                    ""IsPinnedByUser1"" INTEGER NOT NULL DEFAULT 0,
                    ""IsPinnedByUser2"" INTEGER NOT NULL DEFAULT 0,
                    ""IsMutedByUser1"" INTEGER NOT NULL DEFAULT 0,
                    ""IsMutedByUser2"" INTEGER NOT NULL DEFAULT 0,
                    ""ClearByUser1At"" TEXT NULL,
                    ""ClearByUser2At"" TEXT NULL,
                    ""DeletedByUser1At"" TEXT NULL,
                    ""DeletedByUser2At"" TEXT NULL,
                    ""IsAcceptedByUser1"" INTEGER NOT NULL DEFAULT 1,
                    ""IsAcceptedByUser2"" INTEGER NOT NULL DEFAULT 1,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS ""IX_ChatConversations_User1"" ON ""ChatConversations"" (""User1Id"");
                CREATE INDEX IF NOT EXISTS ""IX_ChatConversations_User2"" ON ""ChatConversations"" (""User2Id"");
                CREATE INDEX IF NOT EXISTS ""IX_ChatConversations_Users"" ON ""ChatConversations"" (""User1Id"", ""User2Id"");

                CREATE TABLE IF NOT EXISTS ""ChatMessages"" (
                    ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_ChatMessages"" PRIMARY KEY AUTOINCREMENT,
                    ""ConversationId"" INTEGER NOT NULL,
                    ""SenderId"" INTEGER NOT NULL,
                    ""ReceiverId"" INTEGER NOT NULL,
                    ""MessageText"" TEXT NOT NULL DEFAULT '',
                    ""MediaUrl"" TEXT NULL,
                    ""MediaType"" TEXT NOT NULL DEFAULT 'text',
                    ""IsRead"" INTEGER NOT NULL DEFAULT 0,
                    ""ReadAt"" TEXT NULL,
                    ""CreatedAt"" TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS ""IX_ChatMessages_Conv"" ON ""ChatMessages"" (""ConversationId"");
                CREATE INDEX IF NOT EXISTS ""IX_ChatMessages_Receiver"" ON ""ChatMessages"" (""ReceiverId"", ""IsRead"");

                CREATE TABLE IF NOT EXISTS ""BlockedUsers"" (
                    ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_BlockedUsers"" PRIMARY KEY AUTOINCREMENT,
                    ""BlockerUserId"" INTEGER NOT NULL,
                    ""BlockedUserId"" INTEGER NOT NULL,
                    ""Reason"" TEXT NULL,
                    ""IsActive"" INTEGER NOT NULL DEFAULT 1,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UnblockedAt"" TEXT NULL
                );
                CREATE INDEX IF NOT EXISTS ""IX_BlockedUsers_Blocker"" ON ""BlockedUsers"" (""BlockerUserId"", ""IsActive"");
                CREATE INDEX IF NOT EXISTS ""IX_BlockedUsers_Blocked"" ON ""BlockedUsers"" (""BlockedUserId"", ""IsActive"");
            ");

            try { db.Database.ExecuteSqlRaw("ALTER TABLE \"ChatConversations\" ADD COLUMN \"IsAcceptedByUser1\" INTEGER NOT NULL DEFAULT 1;"); } catch { }
            try { db.Database.ExecuteSqlRaw("ALTER TABLE \"ChatConversations\" ADD COLUMN \"IsAcceptedByUser2\" INTEGER NOT NULL DEFAULT 1;"); } catch { }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error creating SQLite Chat tables: {ex.Message}");
        }
    }

    private static void ApplySqliteStatusTables(ApplicationDbContext db)
    {
        try
        {
            db.Database.ExecuteSqlRaw(@"
                CREATE TABLE IF NOT EXISTS ""ChefStatuses"" (
                    ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_ChefStatuses"" PRIMARY KEY AUTOINCREMENT,
                    ""ChefUserId"" INTEGER NOT NULL,
                    ""MediaUrl"" TEXT NOT NULL DEFAULT '',
                    ""MediaType"" TEXT NOT NULL DEFAULT 'image',
                    ""Caption"" TEXT NOT NULL DEFAULT '',
                    ""RecipeId"" INTEGER NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""ExpiresAt"" TEXT NOT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE INDEX IF NOT EXISTS ""IX_ChefStatuses_Chef"" ON ""ChefStatuses"" (""ChefUserId"", ""IsDeleted"", ""ExpiresAt"");
                CREATE INDEX IF NOT EXISTS ""IX_ChefStatuses_Expires"" ON ""ChefStatuses"" (""ExpiresAt"", ""IsDeleted"");

                CREATE TABLE IF NOT EXISTS ""ChefStatusViews"" (
                    ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_ChefStatusViews"" PRIMARY KEY AUTOINCREMENT,
                    ""StatusId"" INTEGER NOT NULL,
                    ""ViewerUserId"" INTEGER NOT NULL,
                    ""ViewedAt"" TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS ""IX_ChefStatusViews_Status"" ON ""ChefStatusViews"" (""StatusId"", ""ViewerUserId"");
            ");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error creating SQLite Status tables: {ex.Message}");
        }
    }
}