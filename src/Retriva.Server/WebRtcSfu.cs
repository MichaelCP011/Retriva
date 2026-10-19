using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Net;
using System.Threading.Tasks;
using Microsoft.Extensions.Logging;
using SIPSorcery.Net;

namespace Retriva.Server;

public sealed class WebRtcSfu : IDisposable
{
    private readonly ILogger<WebRtcSfu> _log;
    private readonly object _gate = new();

    private RTCPeerConnection? _publisherPc;
    private string? _publisherId;
    private string? _sourceLabel;
    private readonly ConcurrentDictionary<string, RTCPeerConnection> _subscribers = new();

    private uint _publisherVideoSsrc;
    private long _packetsForwarded;
    private long _bytesForwarded;
    private long _lastBytesForwarded;
    private DateTimeOffset? _startedAt;
    private DateTimeOffset? _lastStatsLog;

    public bool IsBroadcasting
    {
        get
        {
            lock (_gate)
            {
                return _publisherPc != null && _publisherPc.connectionState != RTCPeerConnectionState.closed;
            }
        }
    }

    public string? SourceLabel
    {
        get { lock (_gate) return _sourceLabel; }
    }

    public int SubscriberCount => _subscribers.Count;

    public WebRtcSfu(ILogger<WebRtcSfu> log)
    {
        _log = log;
    }

    private static List<SDPAudioVideoMediaFormat> CreateVideoFormats() =>
    [
        new SDPAudioVideoMediaFormat(SDPMediaTypesEnum.video, 96, "H264", 90000),
        new SDPAudioVideoMediaFormat(SDPMediaTypesEnum.video, 97, "VP8", 90000),
        new SDPAudioVideoMediaFormat(SDPMediaTypesEnum.video, 98, "VP9", 90000),
        new SDPAudioVideoMediaFormat(SDPMediaTypesEnum.video, 100, "H264", 90000),
        new SDPAudioVideoMediaFormat(SDPMediaTypesEnum.video, 102, "H264", 90000),
    ];

    public void RequestKeyFrame()
    {
        try
        {
            RTCPeerConnection? pub;
            uint ssrc;
            lock (_gate)
            {
                pub = _publisherPc;
                ssrc = _publisherVideoSsrc;
            }

            if (pub != null && pub.connectionState == RTCPeerConnectionState.connected)
            {
                _log.LogInformation("WebRTC SFU: Meminta keyframe (PLI) dari publisher (SSRC: {Ssrc})", ssrc);
                pub.SendRtcpFeedback(SDPMediaTypesEnum.video, new RTCPFeedback(0, ssrc, PSFBFeedbackTypesEnum.PLI));
            }
        }
        catch (Exception ex)
        {
            _log.LogWarning("WebRTC SFU: Gagal mengirim RTCP PLI: {Msg}", ex.Message);
        }
    }

    public async Task<string> HandlePublishOfferAsync(string publisherId, string label, string offerSdp)
    {
        _log.LogInformation("WebRTC SFU: Publisher {Id} ({Label}) memulai siaran", publisherId, label);

        RTCPeerConnection pc;
        lock (_gate)
        {
            // Tutup publisher sebelumnya bila ada
            _publisherPc?.Close("new publisher");
            _publisherPc = null;
            _subscribers.Clear();

            pc = new RTCPeerConnection(new RTCConfiguration
            {
                // Tidak memerlukan STUN publik di jaringan lokal
            });

            _publisherPc = pc;
            _publisherId = publisherId;
            _sourceLabel = label;
            _startedAt = DateTimeOffset.UtcNow;
            _lastStatsLog = null;
            _packetsForwarded = 0;
            _bytesForwarded = 0;
            _lastBytesForwarded = 0;
            _publisherVideoSsrc = 0;
        }

        // Daftarkan track video agar SFU siap menerima aliran video dari publisher
        var publishVideoTrack = new MediaStreamTrack(
            SDPMediaTypesEnum.video,
            false,
            CreateVideoFormats(),
            MediaStreamStatusEnum.RecvOnly);
        pc.addTrack(publishVideoTrack);

        // Tangani paket RTP yang masuk dari publisher dan teruskan ke seluruh subscriber
        pc.OnRtpPacketReceived += OnPublisherRtpPacket;

        pc.onconnectionstatechange += state =>
        {
            _log.LogInformation("WebRTC SFU Publisher state: {State}", state);
            if (state is RTCPeerConnectionState.failed or RTCPeerConnectionState.closed)
            {
                lock (_gate)
                {
                    if (_publisherPc == pc)
                    {
                        _publisherPc = null;
                    }
                }
            }
        };

        var init = new RTCSessionDescriptionInit
        {
            type = RTCSdpType.offer,
            sdp = offerSdp
        };

        var setRes = pc.setRemoteDescription(init);
        if (setRes != SetDescriptionResultEnum.OK)
        {
            _log.LogWarning("WebRTC SFU: setRemoteDescription gagal pada publish: {Res}", setRes);
        }

        var answer = pc.createAnswer(null);
        await pc.setLocalDescription(answer);

        return pc.localDescription?.sdp?.ToString() ?? string.Empty;
    }

    public async Task<string> HandleSubscribeOfferAsync(string subscriberId, string offerSdp)
    {
        _log.LogInformation("WebRTC SFU: Subscriber {Id} meminta siaran", subscriberId);

        // Jika subscriber sebelumnya dengan ID yang sama masih ada, tutup dulu
        if (_subscribers.TryRemove(subscriberId, out var oldPc))
        {
            oldPc.Close("re-subscribe");
        }

        var pc = new RTCPeerConnection(new RTCConfiguration());

        // Daftarkan track video arah kirim untuk subscriber
        var subscriberVideoTrack = new MediaStreamTrack(
            SDPMediaTypesEnum.video,
            false,
            CreateVideoFormats(),
            MediaStreamStatusEnum.SendOnly);
        pc.addTrack(subscriberVideoTrack);

        pc.onconnectionstatechange += state =>
        {
            _log.LogInformation("WebRTC SFU Subscriber {Id} state: {State}", subscriberId, state);
            if (state == RTCPeerConnectionState.connected)
            {
                RequestKeyFrame();
            }
            else if (state is RTCPeerConnectionState.failed or RTCPeerConnectionState.closed)
            {
                _subscribers.TryRemove(subscriberId, out _);
            }
        };

        pc.OnReceiveReport += (ep, mediaType, compound) =>
        {
            if (compound?.Feedback != null)
            {
                RequestKeyFrame();
            }
        };

        var init = new RTCSessionDescriptionInit
        {
            type = RTCSdpType.offer,
            sdp = offerSdp
        };

        var setRes = pc.setRemoteDescription(init);
        if (setRes != SetDescriptionResultEnum.OK)
        {
            _log.LogWarning("WebRTC SFU: setRemoteDescription gagal pada subscribe ({Id}): {Res}", subscriberId, setRes);
        }

        var answer = pc.createAnswer(null);
        await pc.setLocalDescription(answer);

        _subscribers[subscriberId] = pc;

        // Minta keyframe agar subscriber yang baru masuk langsung mendapatkan frame utuh (I-frame)
        RequestKeyFrame();

        return pc.localDescription?.sdp?.ToString() ?? string.Empty;
    }

    private void OnPublisherRtpPacket(IPEndPoint remoteEp, SDPMediaTypesEnum mediaType, RTPPacket packet)
    {
        if (mediaType != SDPMediaTypesEnum.video) return;

        if (_publisherVideoSsrc == 0)
        {
            _publisherVideoSsrc = packet.Header.SyncSource;
            _log.LogInformation("WebRTC SFU: Aliran video publisher terdeteksi (SSRC: {Ssrc}, PayloadType: {Pt})",
                _publisherVideoSsrc, packet.Header.PayloadType);
        }

        _packetsForwarded++;
        _bytesForwarded += packet.Payload.Length;

        // Catat statistik berkala setiap ~300 paket
        if (_packetsForwarded % 300 == 0)
        {
            var now = DateTimeOffset.UtcNow;
            var elapsed = now - (_lastStatsLog ?? _startedAt ?? now);
            if (elapsed.TotalSeconds >= 2)
            {
                var mbps = (_bytesForwarded - _lastBytesForwarded) * 8.0 / 1_000_000.0 / elapsed.TotalSeconds;
                _lastStatsLog = now;
                _lastBytesForwarded = _bytesForwarded;
                _log.LogInformation("WebRTC SFU: {Packets} paket diteruskan · {Mbps:F1} Mbps · {Subs} penonton aktif",
                    _packetsForwarded, mbps, _subscribers.Count);
            }
        }

        // Teruskan (fan-out) paket RTP ke semua subscriber aktif
        foreach (var (subId, sub) in _subscribers)
        {
            try
            {
                if (sub.connectionState == RTCPeerConnectionState.connected)
                {
                    sub.SendRtpRaw(
                        mediaType,
                        packet.Payload,
                        packet.Header.Timestamp,
                        packet.Header.MarkerBit,
                        packet.Header.PayloadType);
                }
            }
            catch (Exception ex)
            {
                _log.LogDebug("Gagal meneruskan RTP ke {SubId}: {Msg}", subId, ex.Message);
            }
        }
    }

    public void StopBroadcast(string? publisherId = null)
    {
        lock (_gate)
        {
            if (publisherId != null && _publisherId != publisherId) return;

            _log.LogInformation("WebRTC SFU: Siaran dihentikan");
            _publisherPc?.Close("stopped");
            _publisherPc = null;
            _sourceLabel = null;
            _publisherVideoSsrc = 0;
            _lastStatsLog = null;
            _lastBytesForwarded = 0;

            foreach (var (id, sub) in _subscribers)
            {
                try { sub.Close("broadcast ended"); } catch { }
            }
            _subscribers.Clear();
        }
    }

    public void Dispose()
    {
        StopBroadcast();
    }
}
