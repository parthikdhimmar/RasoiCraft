namespace RecipeAPI.Services;

public static class ImageUploadService
{
    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".jpg", ".jpeg", ".png", ".webp", ".gif"
    };

    public static string ToPublicPath(string? value)
    {
        var text = (value ?? string.Empty).Trim();
        if (Uri.TryCreate(text, UriKind.Absolute, out var uri) &&
            (uri.Host.Equals("localhost", StringComparison.OrdinalIgnoreCase) ||
             uri.Host.Equals("127.0.0.1", StringComparison.OrdinalIgnoreCase)) &&
            uri.AbsolutePath.StartsWith("/uploads/", StringComparison.OrdinalIgnoreCase))
        {
            return uri.PathAndQuery;
        }

        return text;
    }

    public static async Task<string> SaveAsync(
        IFormFile file,
        IWebHostEnvironment environment,
        HttpRequest request,
        string folder)
    {
        if (file.Length <= 0)
            throw new ArgumentException("Please select a non-empty image file.");

        if (file.Length > 5 * 1024 * 1024)
            throw new ArgumentException("Image size must be 5 MB or smaller.");

        var extension = Path.GetExtension(file.FileName);
        if (!AllowedExtensions.Contains(extension))
            throw new ArgumentException("Only JPG, JPEG, PNG, WEBP, and GIF images are allowed.");

        var fileName = $"{Guid.NewGuid():N}{extension.ToLowerInvariant()}";

        if (SupabaseStorageService.IsConfigured())
        {
            return await SupabaseStorageService.UploadAsync(file, $"{folder}/{fileName}");
        }

        var webRoot = environment.WebRootPath;
        if (string.IsNullOrWhiteSpace(webRoot))
            webRoot = Path.Combine(environment.ContentRootPath, "wwwroot");

        var uploadFolder = Path.Combine(webRoot, "uploads", folder);
        Directory.CreateDirectory(uploadFolder);

        var filePath = Path.Combine(uploadFolder, fileName);

        await using var stream = File.Create(filePath);
        await file.CopyToAsync(stream);

        // Store host-independent URLs. The frontend proxies /uploads through
        // the same public origin, so localhost is never sent to clients.
        return $"/uploads/{folder}/{fileName}";
    }
}
