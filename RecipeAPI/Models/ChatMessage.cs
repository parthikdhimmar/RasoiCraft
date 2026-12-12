namespace RecipeAPI.Models;

public class ChatMessage
{
    public int Id { get; set; }

    public int ConversationId { get; set; }
    public ChatConversation? Conversation { get; set; }

    public int SenderId { get; set; }
    public int ReceiverId { get; set; }

    public string MessageText { get; set; } = string.Empty;
    public string? MediaUrl { get; set; }
    public string MediaType { get; set; } = "text"; // "text", "image", "video"

    public bool IsRead { get; set; }
    public DateTime? ReadAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
