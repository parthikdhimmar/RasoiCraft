using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RecipeAPI.Data;
using RecipeAPI.Models;
using System.Security.Claims;

namespace RecipeAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class NotificationsController : ControllerBase
{
    private readonly ApplicationDbContext _db;

    public NotificationsController(ApplicationDbContext db)
    {
        _db = db;
    }

    private int ResolveUserId()
    {
        var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!string.IsNullOrWhiteSpace(idStr) && int.TryParse(idStr, out var id) && id > 0)
            return id;

        if (Request.Headers.TryGetValue("X-User-Id", out var headerId) && int.TryParse(headerId, out var hid) && hid > 0)
            return hid;

        return 0;
    }

    [HttpGet]
    public async Task<IActionResult> GetNotifications()
    {
        var userId = ResolveUserId();
        if (userId <= 0)
        {
            return Ok(new { unreadCount = 0, notifications = Array.Empty<object>() });
        }

        await EnsureSubscriptionAndLicenseAlertsAsync(userId);

        var items = await _db.Notifications
            .AsNoTracking()
            .Where(n => n.UserId == userId)
            .OrderByDescending(n => n.CreatedAt)
            .ThenByDescending(n => n.Id)
            .Take(50)
            .ToListAsync();

        var unreadCount = await _db.Notifications
            .CountAsync(n => n.UserId == userId && !n.IsRead);

        return Ok(new
        {
            unreadCount,
            notifications = items.Select(n => new
            {
                n.Id,
                n.UserId,
                n.ChefUserId,
                n.RecipeId,
                n.Title,
                n.Message,
                n.Link,
                n.Type,
                n.IsRead,
                n.CreatedAt
            })
        });
    }

    private async Task EnsureSubscriptionAndLicenseAlertsAsync(int userId)
    {
        var now = DateTime.UtcNow;
        bool addedAny = false;

        var existingLinks = await _db.Notifications
            .AsNoTracking()
            .Where(n => n.UserId == userId || n.UserId == -userId)
            .Select(n => n.Link)
            .ToListAsync();
        var linkSet = new HashSet<string>(existingLinks ?? new List<string>(), StringComparer.OrdinalIgnoreCase);

        // 1. Check real User Channel Subscriptions (MembershipPasses)
        var userPasses = await _db.MembershipPasses
            .AsNoTracking()
            .Where(p => p.BuyerUserId == userId)
            .OrderByDescending(p => p.ExpiresAt)
            .ToListAsync();

        foreach (var pass in userPasses)
        {
            var hoursLeft = (pass.ExpiresAt - now).TotalHours;
            var daysLeft = Math.Max(1, (int)Math.Ceiling(hoursLeft / 24.0));
            var chefLabel = string.IsNullOrWhiteSpace(pass.TargetChefNames) ? "Chef Channel" : pass.TargetChefNames;
            var expFormatted = pass.ExpiresAt.ToLocalTime().ToString("dd MMM yyyy, hh:mm tt");

            if (hoursLeft > 0 && hoursLeft <= 72)
            {
                var warnLink = $"#/subscriptions?renewPass={pass.Id}";
                if (!linkSet.Contains(warnLink))
                {
                    _db.Notifications.Add(new Notification
                    {
                        UserId = userId,
                        ChefUserId = 0,
                        RecipeId = 0,
                        Title = $"🔔 Subscription Renewal: Chef {chefLabel}",
                        Message = $"Your access to Chef {chefLabel} ends on {expFormatted} ({daysLeft} {(daysLeft == 1 ? "day" : "days")} left). Click here to extend.",
                        Link = warnLink,
                        Type = "expiry_warning",
                        IsRead = false,
                        CreatedAt = now
                    });
                    linkSet.Add(warnLink);
                    addedAny = true;
                }
            }
            else if (hoursLeft <= 0)
            {
                var expLink = $"#/subscriptions?expiredPass={pass.Id}";
                if (!linkSet.Contains(expLink))
                {
                    _db.Notifications.Add(new Notification
                    {
                        UserId = userId,
                        ChefUserId = 0,
                        RecipeId = 0,
                        Title = $"⚠️ Subscription Expired: Chef {chefLabel}",
                        Message = $"Your channel subscription to Chef {chefLabel} expired on {expFormatted}. Click here to renew and unlock exclusive recipes.",
                        Link = expLink,
                        Type = "expired_alert",
                        IsRead = false,
                        CreatedAt = pass.ExpiresAt <= now ? pass.ExpiresAt : now
                    });
                    linkSet.Add(expLink);
                    addedAny = true;
                }
            }
        }

        // 2. Check real Chef Creator Licenses (ChefCreatorPlans)
        var creatorPlans = await _db.ChefCreatorPlans
            .AsNoTracking()
            .Where(cp => cp.ChefUserId == userId)
            .OrderByDescending(cp => cp.ExpiresAt)
            .ToListAsync();

        foreach (var plan in creatorPlans)
        {
            var hoursLeft = (plan.ExpiresAt - now).TotalHours;
            var daysLeft = Math.Max(1, (int)Math.Ceiling(hoursLeft / 24.0));
            var expFormatted = plan.ExpiresAt.ToLocalTime().ToString("dd MMM yyyy, hh:mm tt");

            if (hoursLeft > 0 && hoursLeft <= 72)
            {
                var warnLink = $"#/earnings?renewLicense={plan.Id}";
                if (!linkSet.Contains(warnLink))
                {
                    _db.Notifications.Add(new Notification
                    {
                        UserId = userId,
                        ChefUserId = userId,
                        RecipeId = 0,
                        Title = $"⚠️ Creator License Expiring in {daysLeft} {(daysLeft == 1 ? "Day" : "Days")}",
                        Message = $"Your Chef Creator Publishing License expires on {expFormatted}. Renew now so your exclusive recipes stay active and you keep earning 80% royalties.",
                        Link = warnLink,
                        Type = "license_warning",
                        IsRead = false,
                        CreatedAt = now
                    });
                    linkSet.Add(warnLink);
                    addedAny = true;
                }
            }
            else if (hoursLeft <= 0)
            {
                var expLink = $"#/earnings?expiredLicense={plan.Id}";
                if (!linkSet.Contains(expLink))
                {
                    _db.Notifications.Add(new Notification
                    {
                        UserId = userId,
                        ChefUserId = userId,
                        RecipeId = 0,
                        Title = "⚠️ Creator License Expired",
                        Message = $"Your Chef Creator Publishing License ended on {expFormatted}. Click here to renew your license (₹49) and resume earning royalties.",
                        Link = expLink,
                        Type = "license_expired",
                        IsRead = false,
                        CreatedAt = plan.ExpiresAt <= now ? plan.ExpiresAt : now
                    });
                    linkSet.Add(expLink);
                    addedAny = true;
                }
            }
        }

        if (addedAny)
        {
            await _db.SaveChangesAsync();
        }
    }

    [HttpPost("{id:int}/read")]
    public async Task<IActionResult> MarkAsRead(int id)
    {
        var userId = ResolveUserId();
        if (userId <= 0) return Unauthorized();

        var notif = await _db.Notifications.FirstOrDefaultAsync(n => n.Id == id && n.UserId == userId);
        if (notif != null && !notif.IsRead)
        {
            notif.IsRead = true;
            await _db.SaveChangesAsync();
        }

        var unreadCount = await _db.Notifications.CountAsync(n => n.UserId == userId && !n.IsRead);
        return Ok(new { success = true, unreadCount });
    }

    [HttpPost("read-all")]
    public async Task<IActionResult> MarkAllAsRead()
    {
        var userId = ResolveUserId();
        if (userId <= 0) return Unauthorized();

        var unread = await _db.Notifications.Where(n => n.UserId == userId && !n.IsRead).ToListAsync();
        foreach (var n in unread)
        {
            n.IsRead = true;
        }
        if (unread.Count > 0)
        {
            await _db.SaveChangesAsync();
        }

        return Ok(new { success = true, unreadCount = 0 });
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteNotification(int id)
    {
        var userId = ResolveUserId();
        if (userId <= 0) return Unauthorized();

        var notif = await _db.Notifications.FirstOrDefaultAsync(n => n.Id == id && (n.UserId == userId || n.UserId == -userId));
        if (notif != null)
        {
            _db.Notifications.Remove(notif);
            await _db.SaveChangesAsync();
        }

        var unreadCount = await _db.Notifications.CountAsync(n => n.UserId == userId && !n.IsRead);
        return Ok(new { success = true, unreadCount });
    }

    [HttpDelete("clear-all")]
    public async Task<IActionResult> ClearAllNotifications()
    {
        var userId = ResolveUserId();
        if (userId <= 0) return Unauthorized();

        var all = await _db.Notifications.Where(n => n.UserId == userId).ToListAsync();
        foreach (var n in all)
        {
            n.UserId = -userId;
            n.IsRead = true;
        }
        if (all.Count > 0)
        {
            await _db.SaveChangesAsync();
        }

        return Ok(new { success = true, unreadCount = 0 });
    }
}
