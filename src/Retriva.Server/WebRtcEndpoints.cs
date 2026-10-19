using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace Retriva.Server;

public sealed record PublishRequest(string? PublisherId, string? Label, string? Sdp);
public sealed record SubscribeRequest(string? SubscriberId, string? Sdp);
public sealed record StopPublishRequest(string? PublisherId);

public static class WebRtcEndpoints
{
    public static void MapWebRtcEndpoints(this WebApplication app)
    {
        app.Use(async (context, next) =>
        {
            if (context.Request.Path.StartsWithSegments("/webrtc"))
            {
                context.Response.Headers["Access-Control-Allow-Origin"] = "*";
                context.Response.Headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
                context.Response.Headers["Access-Control-Allow-Headers"] = "*";
                if (HttpMethods.IsOptions(context.Request.Method))
                {
                    context.Response.StatusCode = StatusCodes.Status204NoContent;
                    return;
                }
            }
            await next();
        });

        // 1. Endpoint Publish (Broadcaster: Superadmin atau Admin)
        app.MapPost("/webrtc/publish", async (HttpContext context) =>
        {
            var sfu = context.RequestServices.GetRequiredService<WebRtcSfu>();
            var log = context.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("WebRtcEndpoints");

            using var reader = new System.IO.StreamReader(context.Request.Body);
            var body = await reader.ReadToEndAsync();
            var req = JsonSerializer.Deserialize<PublishRequest>(body, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });

            if (string.IsNullOrWhiteSpace(req?.Sdp))
            {
                context.Response.StatusCode = 400;
                await context.Response.WriteAsJsonAsync(new { error = "SDP Offer wajib disertakan" });
                return;
            }

            var pubId = req.PublisherId ?? "broadcaster-" + Guid.NewGuid().ToString("N")[..8];
            var label = req.Label ?? "Admin";

            try
            {
                var answerSdp = await sfu.HandlePublishOfferAsync(pubId, label, req.Sdp);
                await context.Response.WriteAsJsonAsync(new
                {
                    type = "answer",
                    sdp = answerSdp
                });
            }
            catch (Exception ex)
            {
                log.LogError(ex, "Gagal memproses SDP publish WebRTC");
                context.Response.StatusCode = 500;
                await context.Response.WriteAsJsonAsync(new { error = ex.Message });
            }
        });

        // 2. Endpoint Subscribe (Viewer: Mahasiswa / Client)
        app.MapPost("/webrtc/subscribe", async (HttpContext context) =>
        {
            var sfu = context.RequestServices.GetRequiredService<WebRtcSfu>();
            var log = context.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("WebRtcEndpoints");

            using var reader = new System.IO.StreamReader(context.Request.Body);
            var body = await reader.ReadToEndAsync();
            var req = JsonSerializer.Deserialize<SubscribeRequest>(body, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });

            if (string.IsNullOrWhiteSpace(req?.Sdp))
            {
                context.Response.StatusCode = 400;
                await context.Response.WriteAsJsonAsync(new { error = "SDP Offer wajib disertakan" });
                return;
            }

            var subId = req.SubscriberId ?? "client-" + Guid.NewGuid().ToString("N")[..8];

            try
            {
                var answerSdp = await sfu.HandleSubscribeOfferAsync(subId, req.Sdp);
                await context.Response.WriteAsJsonAsync(new
                {
                    type = "answer",
                    sdp = answerSdp
                });
            }
            catch (Exception ex)
            {
                log.LogError(ex, "Gagal memproses SDP subscribe WebRTC");
                context.Response.StatusCode = 500;
                await context.Response.WriteAsJsonAsync(new { error = ex.Message });
            }
        });

        // 3. Endpoint Stop Broadcast
        app.MapPost("/webrtc/stop", async (HttpContext context) =>
        {
            var sfu = context.RequestServices.GetRequiredService<WebRtcSfu>();
            using var reader = new System.IO.StreamReader(context.Request.Body);
            var body = await reader.ReadToEndAsync();
            var req = string.IsNullOrWhiteSpace(body) ? null : JsonSerializer.Deserialize<StopPublishRequest>(body);

            sfu.StopBroadcast(req?.PublisherId);
            await context.Response.WriteAsJsonAsync(new { ok = true });
        });

        // 4. Endpoint Status Broadcast
        app.MapGet("/webrtc/status", (HttpContext context) =>
        {
            var sfu = context.RequestServices.GetRequiredService<WebRtcSfu>();
            return Results.Json(new
            {
                active = sfu.IsBroadcasting,
                source = sfu.SourceLabel,
                subscribers = sfu.SubscriberCount
            });
        });
    }
}
