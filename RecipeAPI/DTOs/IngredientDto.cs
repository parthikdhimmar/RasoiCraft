using System.Text.Json.Serialization;

namespace RecipeAPI.DTOs;

public class IngredientDto
{
    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("qty")]
    public string Qty { get; set; } = string.Empty;

    [JsonPropertyName("measureType")]
    public string MeasureType { get; set; } = string.Empty;
}
