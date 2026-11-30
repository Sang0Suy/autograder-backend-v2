using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using System;
using System.Threading.Tasks;

namespace AutoGrader.API.Hubs
{
    [Authorize]
    public class GradingHub : Hub
    {
        public override async Task OnConnectedAsync()
        {
            var userId = Context.User?.FindFirst("UserId")?.Value;
            var username = Context.User?.Identity?.Name;

            if (!string.IsNullOrEmpty(userId))
            {
                await Groups.AddToGroupAsync(Context.ConnectionId, userId);
            }

            if (!string.IsNullOrEmpty(username) && !string.Equals(username, userId, StringComparison.Ordinal))
            {
                await Groups.AddToGroupAsync(Context.ConnectionId, username);
            }

            await base.OnConnectedAsync();
        }

        public override async Task OnDisconnectedAsync(Exception? exception)
        {
            var userId = Context.User?.FindFirst("UserId")?.Value;
            var username = Context.User?.Identity?.Name;

            if (!string.IsNullOrEmpty(userId))
            {
                await Groups.RemoveFromGroupAsync(Context.ConnectionId, userId);
            }

            if (!string.IsNullOrEmpty(username) && !string.Equals(username, userId, StringComparison.Ordinal))
            {
                await Groups.RemoveFromGroupAsync(Context.ConnectionId, username);
            }

            await base.OnDisconnectedAsync(exception);
        }
    }
}
