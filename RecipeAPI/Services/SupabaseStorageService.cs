using System.Net.Http.Headers;

namespace RecipeAPI.Services;

public static class SupabaseStorageService
{
    private static readonly HttpClient Http = new();
    private static IConfiguration? _config;

    public static void Configure(IConfiguration config) => _config = config;

    public static bool IsConfigured(IConfiguration? config = null)
    {
        var cfg = config ?? _config;
        if (cfg is null) return false;
        var url = cfg["Supabase:Url"];
        var key = cfg["Supabase:ServiceRoleKey"];
        return !string.IsNullOrWhiteSpace(url) && !string.IsNullOrWhiteSpace(key);
    }

    public static async Task<string> UploadAsync(
        IFormFile file,
        string objectPath,
        IConfiguration? config = null)
    {
        var cfg = config ?? _config
            ?? throw new InvalidOperationException("SupabaseStorageService is not configured.");

        var baseUrl = (cfg["Supabase:Url"] ?? string.Empty).TrimEnd('/');
        var serviceKey = cfg["Supabase:ServiceRoleKey"] ?? string.Empty;
        var bucket = cfg["Supabase:StorageBucket"];
        if (string.IsNullOrWhiteSpace(bucket))
            bucket = "rasoicraft-media";

        var cleanPath = objectPath.TrimStart('/');
        var endpoint = $"{baseUrl}/storage/v1/object/{bucket}/{cleanPath}";

        await using var stream = file.OpenReadStream();
        using var content = new StreamContent(stream);
        content.Headers.ContentType = new MediaTypeHeaderValue(
            string.IsNullOrWhiteSpace(file.ContentType) ? "application/octet-stream" : file.ContentType
        );

        using var request = new HttpRequestMessage(HttpMethod.Post, endpoint);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", serviceKey);
        request.Headers.Add("apikey", serviceKey);
        request.Headers.Add("x-upsert", "true");
        request.Content = content;

        using var response = await Http.SendAsync(request);
        if (!response.IsSuccessStatusCode)
        {
            var err = await response.Content.ReadAsStringAsync();
            throw new InvalidOperationException($"Supabase Storage upload failed ({(int)response.StatusCode}): {err}");
        }

        return $"{baseUrl}/storage/v1/object/public/{bucket}/{cleanPath}";
    }
}
