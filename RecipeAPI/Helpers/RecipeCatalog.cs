namespace RecipeAPI.Helpers;

public static class RecipeCatalog
{
    public static readonly string[] Sections =
    {
        "Main Course", "Sides", "Sweets & Desserts", "Beverages & Drinks",
        "Snacks & Nashta", "Condiments"
    };

    public static readonly string[] VegCategories =
    {
        "Sabji", "Dal", "Rice", "Sweets (Mithai)", "Street Food & Chaat",
        "Breakfast & Snacks (Nashta)", "Salads & Raitas", "Drinks & Beverages",
        "Frozen Treats", "Chutneys & Pickles", "Veg Tandoori & Grills",
        "Veg Indo-Chinese"
    };

    public static readonly string[] NonVegCategories =
    {
        "Non-Veg Kebabs, Tandoori & Grills", "Non-Veg Dry Roasts & Fries", "Keema",
        "Egg-Based Dishes", "Biryani & Pulaos", "Non-Veg Stews & Shorbas",
        "Seafood Specialties", "Non-Veg Street Food & Fast Bites"
    };

    public static bool IsValid(string? type, string? category, string? section)
    {
        var normalizedType = (type ?? "").Trim().ToLowerInvariant().Replace("-", "");
        var categories = normalizedType == "nonveg" ? NonVegCategories : VegCategories;
        return categories.Contains(category?.Trim() ?? "", StringComparer.OrdinalIgnoreCase)
            && Sections.Contains(section?.Trim() ?? "", StringComparer.OrdinalIgnoreCase);
    }
}