namespace RecipeAPI.Services;

public static class ChatMediaUploadService
{
    private static readonly HashSet<string> AllowedImageExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".jpg", ".jpeg", ".png", ".webp", ".gif"
    };

    private static readonly HashSet<string> AllowedVideoExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".mp4", ".webm", ".mov", ".ogg"
    };

    public static async Task<(string url, string mediaType)> SaveAsync(
        IFormFile file,
        IWebHostEnvironment environment)
    {
        if (file.Length <= 0)
            throw new ArgumentException("Please select a valid non-empty file.");

        if (file.Length > 25 * 1024 * 1024)
            throw new ArgumentException("File size must be 25 MB or smaller.");

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        string mediaType;

        if (AllowedImageExtensions.Contains(extension))
        {
            mediaType = "image";
        }
        else if (AllowedVideoExtensions.Contains(extension))
        {
            mediaType = "video";
        }
        else
        {
            throw new ArgumentException("Only JPG, PNG, WEBP, GIF images and MP4, WEBM, MOV videos are allowed.");
        }

        var fileName = $"{Guid.NewGuid():N}{extension}";

        if (SupabaseStorageService.IsConfigured())
        {
            var publicUrl = await SupabaseStorageService.UploadAsync(file, $"chat/{fileName}");
            return (publicUrl, mediaType);
        }

        var webRoot = environment.WebRootPath;
        if (string.IsNullOrWhiteSpace(webRoot))
            webRoot = Path.Combine(environment.ContentRootPath, "wwwroot");

        var uploadFolder = Path.Combine(webRoot, "uploads", "chat");
        Directory.CreateDirectory(uploadFolder);

        var filePath = Path.Combine(uploadFolder, fileName);

        await using var stream = File.Create(filePath);
        await file.CopyToAsync(stream);

        return ($"/uploads/chat/{fileName}", mediaType);
    }
}
