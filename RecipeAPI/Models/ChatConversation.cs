namespace RecipeAPI.Models;

public class ChatConversation
{
    public int Id { get; set; }

    public int User1Id { get; set; }
    public int User2Id { get; set; }

    public string? LastMessageText { get; set; }
    public string? LastMessageType { get; set; } = "text";
    public int? LastMessageSenderId { get; set; }
    public DateTime? LastMessageAt { get; set; }

    public bool IsPinnedByUser1 { get; set; }
    public bool IsPinnedByUser2 { get; set; }

    public bool IsMutedByUser1 { get; set; }
    public bool IsMutedByUser2 { get; set; }

    public DateTime? ClearByUser1At { get; set; }
    public DateTime? ClearByUser2At { get; set; }

    public DateTime? DeletedByUser1At { get; set; }
    public DateTime? DeletedByUser2At { get; set; }

    public bool IsAcceptedByUser1 { get; set; } = true;
    public bool IsAcceptedByUser2 { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public List<ChatMessage> Messages { get; set; } = new();
}
