using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RecipeAPI.Data;
using RecipeAPI.DTOs;
using RecipeAPI.Models;

namespace RecipeAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class ContactController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public ContactController(ApplicationDbContext context)
    {
        _context = context;
    }

    /// <summary>
    /// Submit a new contact message from the Contact page.
    /// </summary>
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> SubmitMessage([FromBody] ContactMessageCreateDto dto)
    {
        if (!ModelState.IsValid)
            return BadRequest(ModelState);

        var message = new ContactMessage
        {
            Name = dto.Name.Trim(),
            Email = dto.Email.Trim(),
            Subject = dto.Subject.Trim(),
            Message = dto.Message.Trim(),
            CreatedAt = DateTime.UtcNow,
            IsRead = false
        };

        _context.ContactMessages.Add(message);
        await _context.SaveChangesAsync();

        return Ok(new
        {
            success = true,
            message = "Thank you! Your message has been received.",
            data = message
        });
    }

    /// <summary>
    /// Retrieve all submitted contact messages.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetMessages()
    {
        var messages = await _context.ContactMessages
            .OrderByDescending(m => m.CreatedAt)
            .ToListAsync();

        return Ok(messages);
    }

    /// <summary>
    /// Mark a contact message as read or unread.
    /// </summary>
    [HttpPatch("{id:int}/read")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> SetReadState(int id, [FromBody] ContactReadUpdateDto dto)
    {
        var item = await _context.ContactMessages.FirstOrDefaultAsync(m => m.Id == id);
        if (item == null)
            return NotFound(new { message = "Contact message not found." });

        item.IsRead = dto.IsRead;
        await _context.SaveChangesAsync();
        return Ok(item);
    }

    /// <summary>
    /// Delete a contact message permanently.
    /// </summary>
    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteMessage(int id)
    {
        var item = await _context.ContactMessages.FirstOrDefaultAsync(m => m.Id == id);
        if (item == null)
            return NotFound(new { message = "Contact message not found." });

        _context.ContactMessages.Remove(item);
        await _context.SaveChangesAsync();
        return NoContent();
    }
}

