using RecipeAPI.Services;

namespace RecipeAPI.Helpers;
public static class FileUploadHelper
{
    public static async Task<string> SaveImageAsync(IFormFile file, IWebHostEnvironment env)
    {
        var fileName = Guid.NewGuid() + Path.GetExtension(file.FileName);
        if (SupabaseStorageService.IsConfigured())
        {
            return await SupabaseStorageService.UploadAsync(file, $"misc/{fileName}");
        }

        var folder = Path.Combine(env.WebRootPath, "uploads");
        Directory.CreateDirectory(folder);
        var path = Path.Combine(folder, fileName);
        await using var stream = File.Create(path);
        await file.CopyToAsync(stream);
        return "/uploads/" + fileName;
    }
}
