using System.Text.RegularExpressions;

namespace RecipeAPI.Services;

public static class ProfanityFilter
{
    // Common profanity and abusive terms across English, Hindi, Hinglish, and Gujarati
    private static readonly HashSet<string> Blacklist = new(StringComparer.OrdinalIgnoreCase)
    {
        // English
        "fuck", "fucking", "fucked", "fucker", "fuckers", "motherfucker", "motherfucking",
        "bitch", "bitches", "bitching", "bastard", "bastards", "asshole", "assholes",
        "cunt", "cunts", "dick", "dicks", "pussy", "pussies", "slut", "sluts", "whore", "whores",
        "cock", "cocksucker",

        // Hindi & Hinglish
        "bhenchod", "benchod", "bc", "madarchod", "mc", "chutiya", "chutiye", "chutye",
        "bhosdike", "bhosadi", "bhosadike", "bhosdi", "gaand", "gand", "gandu", "lauda", "lodu", "loda",
        "harami", "haraami", "saale", "sale", "kamina", "kamine", "kameene", "randi",
        "bhadwa", "bhadwe", "kutte", "kutiya", "chinal", "chinnal", "suar", "tatte", "tatton",

        // Gujarati
        "bhadva", "chodyo", "chodiyo", "gadhedo", "lodhi", "chutina", "randino", "bevada", "kamino"
    };

    public static bool ContainsAbuse(string text, out string matchedWord)
    {
        matchedWord = string.Empty;
        if (string.IsNullOrWhiteSpace(text)) return false;

        // Normalize text: remove leetspeak substitutes (e.g. @ -> a, 1 -> i/l, $ -> s, 0 -> o)
        var cleaned = text
            .Replace("@", "a")
            .Replace("0", "o")
            .Replace("1", "i")
            .Replace("3", "e")
            .Replace("$", "s")
            .Replace("!", "i")
            .Replace("*", "");

        // Split into words
        var words = Regex.Split(cleaned.ToLowerInvariant(), @"[\s\p{P}]+");

        foreach (var w in words)
        {
            if (string.IsNullOrWhiteSpace(w)) continue;
            if (Blacklist.Contains(w))
            {
                matchedWord = w;
                return true;
            }
        }

        // Also check if any blacklisted word appears as a sub-phrase
        var lower = cleaned.ToLowerInvariant();
        foreach (var bad in Blacklist)
        {
            if (bad.Length > 3 && Regex.IsMatch(lower, @"\b" + Regex.Escape(bad) + @"\b", RegexOptions.IgnoreCase))
            {
                matchedWord = bad;
                return true;
            }
        }

        return false;
    }
}
