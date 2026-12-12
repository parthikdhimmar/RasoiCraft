namespace RecipeAPI.Middleware;

public class ExceptionMiddleware
{
    private readonly RequestDelegate _next;
    public ExceptionMiddleware(RequestDelegate next) => _next = next;
    public async Task InvokeAsync(HttpContext context)
    {
        try { await _next(context); }
        catch (Exception ex)
        {
            Console.WriteLine($"[ERROR] {ex}");
            context.Response.StatusCode = 500;
            await context.Response.WriteAsJsonAsync(new { message = "Server error", detail = ex.Message, stack = ex.StackTrace });
        }
    }
}
