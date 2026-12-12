using Microsoft.OpenApi.Any;
using Microsoft.OpenApi.Models;
using RecipeAPI.Helpers;
using Swashbuckle.AspNetCore.SwaggerGen;

namespace RecipeAPI.Swagger;

public sealed class RecipeUploadOperationFilter : IOperationFilter
{
    public void Apply(OpenApiOperation operation, OperationFilterContext context)
    {
        var path = context.ApiDescription.RelativePath ?? string.Empty;
        if (!path.Contains("api/Recipes", StringComparison.OrdinalIgnoreCase)) return;
        if (operation.RequestBody == null || !operation.RequestBody.Content.TryGetValue("multipart/form-data", out var media)) return;
        if (media.Schema?.Properties == null) return;
        var properties = media.Schema.Properties;
        properties.Remove("IsNewPick");
        properties.Remove("isNewPick");
        SetEnum(properties, "Type", new[] { "veg", "nonveg" });
        properties.Remove("Category");
        SetEnum(properties, "VegCategory", RecipeCatalog.VegCategories);
        SetEnum(properties, "NonVegCategory", RecipeCatalog.NonVegCategories);
        SetEnum(properties, "Section", RecipeCatalog.Sections);
        SetEnum(properties, "Difficulty", new[] { "Easy", "Medium", "Hard" });
        if (properties.TryGetValue("UniqueId", out var uniqueId))
            uniqueId.Description = "Enter the user public uniqueId for reference. The API uses the logged-in JWT owner for security.";
        if (string.Equals(context.ApiDescription.HttpMethod, "POST", StringComparison.OrdinalIgnoreCase))
        {
            properties.Remove("ReplaceImages");
            properties.Remove("ExistingImagesJson");
        }
    }

    private static void SetEnum(IDictionary<string, OpenApiSchema> properties, string name, IEnumerable<string> values)
    {
        if (!properties.TryGetValue(name, out var property)) return;
        property.Enum = values.Select(value => (IOpenApiAny)new OpenApiString(value)).ToList();
    }
}