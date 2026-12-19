using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using RecipeAPI.Data;
using RecipeAPI.Interfaces;
using RecipeAPI.Middleware;
using RecipeAPI.Repository;
using RecipeAPI.Services;
using RecipeAPI.Swagger;
using System.Text;

var builder = WebApplication.CreateBuilder(args);
builder.Configuration
    .SetBasePath(AppContext.BaseDirectory)
    .AddJsonFile("appsettings.json", optional: true, reloadOnChange: true)
    .AddEnvironmentVariables();
if (File.Exists(@"D:\RasoiCraft\RecipeAPI\appsettings.json"))
{
    builder.Configuration.AddJsonFile(@"D:\RasoiCraft\RecipeAPI\appsettings.json", optional: true, reloadOnChange: true);
}
builder.Logging.ClearProviders();
builder.Logging.AddConsole();
SupabaseStorageService.Configure(builder.Configuration);

// ================= BASIC SERVICES =================
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();

// ================= SWAGGER CONFIG =================
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new Microsoft.OpenApi.Models.OpenApiInfo
    {
        Title = "RasoiCraft API",
        Version = "v1",
        Description = "Auth, Users, Categories, MealPlanner FULL CRUD - JWT Bearer authentication"
    });
    // Remove Ads, Passes, etc. from Swagger completely
    c.DocInclusionPredicate((docName, apiDesc) =>
    {
        var relativePath = apiDesc.RelativePath ?? string.Empty;
        if (relativePath.Contains("Ads", StringComparison.OrdinalIgnoreCase)) return false;
        if (relativePath.Contains("Passes", StringComparison.OrdinalIgnoreCase)) return false;
        return true;
    });
    c.SchemaFilter<RecipeSwaggerSchemaFilter>();
    c.OperationFilter<RecipeUploadOperationFilter>();
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter: Bearer {your JWT token}"
    });
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

// ================= DATABASE =================
var rawConn = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? Environment.GetEnvironmentVariable("DATABASE_URL")
    ?? "Data Source=SaffronSaltRecipeDb.db";

var isPostgres = rawConn.Contains("Host=", StringComparison.OrdinalIgnoreCase)
    || rawConn.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase)
    || rawConn.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase);

if (!isPostgres && rawConn.Contains("Data Source=", StringComparison.OrdinalIgnoreCase))
{
    var idx = rawConn.IndexOf("Data Source=", StringComparison.OrdinalIgnoreCase);
    var filename = rawConn.Substring(idx + 12).Trim(';', ' ', '"');
    if (!Path.IsPathRooted(filename))
    {
        var cand1 = Path.Combine(builder.Environment.ContentRootPath, filename);
        var cand2 = Path.Combine(builder.Environment.ContentRootPath, "RecipeAPI", filename);
        var cand3 = Path.Combine(AppContext.BaseDirectory, filename);
        var cand4 = Path.Combine(@"D:\RasoiCraft\RecipeAPI", filename);

        string chosen = cand1;
        if (File.Exists(cand4)) chosen = cand4;
        else if (File.Exists(cand1)) chosen = cand1;
        else if (File.Exists(cand2)) chosen = cand2;
        else if (File.Exists(cand3)) chosen = cand3;

        rawConn = $"Data Source={chosen}";
    }
}

builder.Services.AddDbContext<ApplicationDbContext>(options =>
{
    if (isPostgres)
        options.UseNpgsql(rawConn);
    else
        options.UseSqlite(rawConn);
});

// ================= CORS =================
var allowedOriginsRaw = builder.Configuration["Cors:AllowedOrigins"];
builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendPolicy", policy =>
    {
        if (!string.IsNullOrWhiteSpace(allowedOriginsRaw))
        {
            var origins = allowedOriginsRaw.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            policy.WithOrigins(origins)
                  .AllowAnyHeader()
                  .AllowAnyMethod()
                  .AllowCredentials();
        }
        else
        {
            policy.AllowAnyOrigin()
                  .AllowAnyHeader()
                  .AllowAnyMethod();
        }
    });
});

// ================= DEPENDENCY INJECTION =================
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IRecipeService, RecipeService>();
builder.Services.AddScoped<ICategoryService, CategoryService>();
builder.Services.AddScoped<IReviewService, ReviewService>();

builder.Services.AddScoped<UserRepository>();
builder.Services.AddScoped<RecipeRepository>();
builder.Services.AddScoped<CategoryRepository>();

// ================= JWT AUTH =================
var jwtKey = builder.Configuration["Jwt:Key"] ?? "THIS_IS_MY_SECRET_KEY_FOR_RECIPE_PROJECT_123456789";
var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "RecipeAPI";
var jwtAudience = builder.Configuration["Jwt:Audience"] ?? "RecipeFrontend";

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtIssuer,
            ValidAudience = jwtAudience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey))
        };
    });

var app = builder.Build();

// ================= MIDDLEWARE =================
app.UseMiddleware<ExceptionMiddleware>();

app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint("/swagger/v1/swagger.json", "RasoiCraft API v1");
    c.RoutePrefix = "swagger";
    c.InjectStylesheet("/swagger-ui/dark.css");
    c.InjectJavascript("/swagger-ui/theme-toggle.js");
    c.InjectJavascript("/swagger-ui/recipe-fields.js?v=6");
});

app.UseStaticFiles();
app.UseCors("FrontendPolicy");
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    if (db.Database.IsNpgsql())
    {
        db.Database.Migrate();
    }
    else
    {
        DatabaseSchemaFixer.Apply(db);
        db.Database.EnsureCreated();
        DatabaseSchemaFixer.Apply(db);
    }
}

app.Run();