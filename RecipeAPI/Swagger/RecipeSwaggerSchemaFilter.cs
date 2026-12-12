using Microsoft.OpenApi.Models;
using RecipeAPI.Helpers;
using Swashbuckle.AspNetCore.SwaggerGen;

namespace RecipeAPI.Swagger;

public sealed class RecipeSwaggerSchemaFilter : ISchemaFilter
{
    public void Apply(OpenApiSchema schema, SchemaFilterContext context)
    {
        if (context.Type.Name != "RecipeImageUploadRequest") return;
        schema.Properties.Remove("IsNewPick");
        schema.Properties.Remove("isNewPick");
        SetEnum(schema, "Type", new[] { "veg", "nonveg" }, "Choose veg or nonveg. Category must match the selected type.");
        SetEnum(schema, "VegCategory", RecipeCatalog.VegCategories, "Choose a Veg category when Type is veg.");
        SetEnum(schema, "NonVegCategory", RecipeCatalog.NonVegCategories, "Choose a Non-Veg category when Type is nonveg.");
        SetEnum(schema, "Section", RecipeCatalog.Sections, "Choose the recipe section.");
        if (schema.Properties.TryGetValue("ImageFile", out var image)) image.Description = "Main image. Required for POST upload.";
        if (schema.Properties.TryGetValue("GalleryFiles", out var gallery)) gallery.Description = "Optional additional images. Upload up to 3 files.";
        if (schema.Properties.TryGetValue("ReplaceImages", out var replace)) replace.Description = "PUT only: true replaces/removes saved image slots; false keeps existing images.";
        if (schema.Properties.TryGetValue("ExistingImagesJson", out var existing)) existing.Description = "PUT only: JSON array of retained image URLs in slot order.";
    }

    private static void SetEnum(OpenApiSchema schema, string name, IEnumerable<string> values, string description)
    {
        if (!schema.Properties.TryGetValue(name, out var property)) return;
        property.Enum = values.Select(value => (Microsoft.OpenApi.Any.IOpenApiAny)new Microsoft.OpenApi.Any.OpenApiString(value)).ToList();
        property.Description = description;
    }
}