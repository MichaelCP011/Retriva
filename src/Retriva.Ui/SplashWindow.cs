using System.IO;
using System.Linq;
using System.Runtime.Versioning;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Media.Effects;
using System.Windows.Threading;

namespace Retriva.Ui;

/// <summary>
/// Layar splash / loading screen minimalis sebelum jendela utama terbuka.
///
/// Dirancang konsisten dengan tema gelap Retriva (#0f1319) dengan animasi
/// pelari halus (glowing runner bar), informasi peran (Superadmin / Admin / Klien),
/// dan transisi fade-out saat jendela utama siap ditampilkan.
/// </summary>
[SupportedOSPlatform("windows")]
public sealed class SplashWindow : Window
{
    private static readonly Color CanvasDark = Color.FromRgb(0x0F, 0x13, 0x19); // #0f1319
    private static readonly Color BorderDark = Color.FromRgb(0x23, 0x2B, 0x36); // #232b36
    private static readonly Color AccentBlue = Color.FromRgb(0x4F, 0x8C, 0xFF); // #4f8cff
    private static readonly Color SubtitleMuted = Color.FromRgb(0x8A, 0x95, 0xA5); // #8a95a5
    private static readonly Color StatusDim = Color.FromRgb(0x64, 0x74, 0x8B); // #64748b

    private readonly TextBlock _statusText;
    private bool _isClosing;

    public SplashWindow(string roleTitle, string labName, string assetFolder = "admin", string initialStatus = "Memulai aplikasi...")
    {
        Title = "Retriva";
        Width = 390;
        Height = 230;
        WindowStyle = WindowStyle.None;
        AllowsTransparency = true;
        Background = Brushes.Transparent;
        WindowStartupLocation = WindowStartupLocation.CenterScreen;
        ResizeMode = ResizeMode.NoResize;
        ShowInTaskbar = false;
        Topmost = true;

        var outerCard = new Border
        {
            Margin = new Thickness(14),
            CornerRadius = new CornerRadius(14),
            Background = new SolidColorBrush(CanvasDark),
            BorderBrush = new SolidColorBrush(BorderDark),
            BorderThickness = new Thickness(1),
            Effect = new DropShadowEffect
            {
                BlurRadius = 26,
                Opacity = 0.55,
                ShadowDepth = 5,
                Direction = 270,
                Color = Colors.Black,
            },
        };

        var contentStack = new StackPanel
        {
            VerticalAlignment = VerticalAlignment.Center,
            HorizontalAlignment = HorizontalAlignment.Center,
            Margin = new Thickness(24, 18, 24, 18),
        };

        // Logo Mark
        var markElement = BuildLogoMark(assetFolder);
        contentStack.Children.Add(markElement);

        // Title: RETRIVA + BETA · TESTER
        var brandRow = new StackPanel
        {
            Orientation = Orientation.Horizontal,
            HorizontalAlignment = HorizontalAlignment.Center,
            Margin = new Thickness(0, 8, 0, 0),
        };
        var brandText = new TextBlock
        {
            Text = "RETRIVA",
            FontFamily = new FontFamily("Segoe UI"),
            FontSize = 16,
            FontWeight = FontWeights.Bold,
            Foreground = Brushes.White,
            VerticalAlignment = VerticalAlignment.Center,
        };
        var betaBadge = new Border
        {
            Background = new SolidColorBrush(Color.FromArgb(0x2E, 0xF5, 0x9E, 0x0B)),
            BorderBrush = new SolidColorBrush(Color.FromArgb(0x88, 0xF5, 0x9E, 0x0B)),
            BorderThickness = new Thickness(1),
            CornerRadius = new CornerRadius(4),
            Padding = new Thickness(5, 1, 5, 1),
            Margin = new Thickness(7, 0, 0, 0),
            VerticalAlignment = VerticalAlignment.Center,
            Child = new TextBlock
            {
                Text = "BETA · TESTER",
                FontFamily = new FontFamily("Consolas, Segoe UI"),
                FontSize = 8.5,
                FontWeight = FontWeights.Bold,
                Foreground = new SolidColorBrush(Color.FromRgb(0xFB, 0xBF, 0x24)),
            },
        };
        brandRow.Children.Add(brandText);
        brandRow.Children.Add(betaBadge);
        contentStack.Children.Add(brandRow);

        // Role Badge (e.g. SUPERADMIN · KOORDINATOR LAB)
        var roleText = new TextBlock
        {
            Text = roleTitle.ToUpperInvariant(),
            FontFamily = new FontFamily("Segoe UI"),
            FontSize = 9.5,
            FontWeight = FontWeights.SemiBold,
            Foreground = new SolidColorBrush(AccentBlue),
            HorizontalAlignment = HorizontalAlignment.Center,
            Margin = new Thickness(0, 2, 0, 0),
        };
        contentStack.Children.Add(roleText);

        // Lab Name / Subtitle
        var labText = new TextBlock
        {
            Text = string.IsNullOrWhiteSpace(labName) ? "Laboratorium Information Retrieval" : labName,
            FontFamily = new FontFamily("Segoe UI"),
            FontSize = 11,
            Foreground = new SolidColorBrush(SubtitleMuted),
            HorizontalAlignment = HorizontalAlignment.Center,
            Margin = new Thickness(0, 2, 0, 14),
        };
        contentStack.Children.Add(labText);

        // Sleek Minimalist Progress Bar
        const double barWidth = 240;
        const double barHeight = 3;

        var barCanvas = new Canvas
        {
            Width = barWidth,
            Height = barHeight,
            ClipToBounds = true,
            HorizontalAlignment = HorizontalAlignment.Center,
        };

        var trackBar = new Border
        {
            Width = barWidth,
            Height = barHeight,
            CornerRadius = new CornerRadius(1.5),
            Background = new SolidColorBrush(Color.FromArgb(28, 255, 255, 255)),
        };

        var runner = new Border
        {
            Width = 72,
            Height = barHeight,
            CornerRadius = new CornerRadius(1.5),
            Background = new LinearGradientBrush(
                Color.FromRgb(0x3B, 0x82, 0xF6),
                Color.FromRgb(0x60, 0xA5, 0xFA),
                0),
        };

        Canvas.SetLeft(runner, -72);
        barCanvas.Children.Add(trackBar);
        barCanvas.Children.Add(runner);
        contentStack.Children.Add(barCanvas);

        // Runner Animation
        var anim = new DoubleAnimation
        {
            From = -72,
            To = barWidth,
            Duration = TimeSpan.FromMilliseconds(1100),
            RepeatBehavior = RepeatBehavior.Forever,
            EasingFunction = new QuadraticEase { EasingMode = EasingMode.EaseInOut },
        };
        runner.BeginAnimation(Canvas.LeftProperty, anim);

        // Status Text (e.g. Memulai antarmuka...)
        _statusText = new TextBlock
        {
            Text = initialStatus,
            FontFamily = new FontFamily("Segoe UI"),
            FontSize = 10.5,
            Foreground = new SolidColorBrush(StatusDim),
            HorizontalAlignment = HorizontalAlignment.Center,
            Margin = new Thickness(0, 8, 0, 0),
        };
        contentStack.Children.Add(_statusText);

        outerCard.Child = contentStack;
        Content = outerCard;
    }

    private static UIElement BuildLogoMark(string assetFolder)
    {
        string[] candidates =
        [
            Path.Combine(AppContext.BaseDirectory, "assets", assetFolder, "mark.png"),
            Path.Combine(AppContext.BaseDirectory, "assets", "admin", "mark.png"),
            Path.Combine(AppContext.BaseDirectory, "assets", "client", "mark.png"),
            Path.Combine(AppContext.BaseDirectory, "assets", "retriva-mark.png"),
        ];

        var path = candidates.FirstOrDefault(File.Exists);
        if (path is not null)
        {
            var img = ImageAssets.TryLoad(path, 42);
            if (img is not null)
            {
                img.HorizontalAlignment = HorizontalAlignment.Center;
                return img;
            }
        }

        // Fallback badge if image not found
        return new Border
        {
            Width = 38,
            Height = 38,
            CornerRadius = new CornerRadius(8),
            Background = new SolidColorBrush(AccentBlue),
            HorizontalAlignment = HorizontalAlignment.Center,
            Child = new TextBlock
            {
                Text = "R",
                Foreground = Brushes.White,
                FontSize = 18,
                FontWeight = FontWeights.Bold,
                HorizontalAlignment = HorizontalAlignment.Center,
                VerticalAlignment = VerticalAlignment.Center,
            },
        };
    }

    /// <summary>
    /// Memperbarui teks status di bawah progress bar secara aman dari thread mana pun.
    /// </summary>
    public void UpdateStatus(string status)
    {
        if (_isClosing) return;
        Dispatcher.BeginInvoke(new Action(() => _statusText.Text = status));
    }

    /// <summary>
    /// Menutup splash screen dengan animasi fade-out lembut.
    /// </summary>
    public void CloseSplash(int fadeDurationMs = 220)
    {
        if (_isClosing) return;
        _isClosing = true;

        try
        {
            Dispatcher.BeginInvoke(new Action(() =>
            {
                var fadeOut = new DoubleAnimation(1.0, 0.0, TimeSpan.FromMilliseconds(fadeDurationMs))
                {
                    EasingFunction = new QuadraticEase { EasingMode = EasingMode.EaseOut },
                };

                fadeOut.Completed += (_, _) =>
                {
                    Close();
                    Dispatcher.InvokeShutdown();
                };

                BeginAnimation(OpacityProperty, fadeOut);
            }));
        }
        catch
        {
            // Abaikan jika jendela sudah ditutup sebelumnya
        }
    }

    /// <summary>
    /// Membuka SplashWindow pada thread UI (STA) latar belakang terpisah.
    /// Hal ini menjamin animasi loading tetap berjalan mulus 60 FPS tanpa
    /// terhenti oleh inisialisasi jaringan, database, atau WebView2 di thread utama.
    /// </summary>
    public static SplashWindow ShowSplash(string roleTitle, string labName, string assetFolder = "admin", string initialStatus = "Memulai aplikasi...")
    {
        SplashWindow? splash = null;
        using var readyEvent = new ManualResetEventSlim(false);

        var thread = new Thread(() =>
        {
            SynchronizationContext.SetSynchronizationContext(
                new DispatcherSynchronizationContext(Dispatcher.CurrentDispatcher));

            splash = new SplashWindow(roleTitle, labName, assetFolder, initialStatus);
            splash.Show();

            readyEvent.Set();

            Dispatcher.Run();
        })
        {
            IsBackground = true,
            Name = "RetrivaSplashSTA",
        };

        thread.SetApartmentState(ApartmentState.STA);
        thread.Start();

        readyEvent.Wait(TimeSpan.FromSeconds(2));
        return splash!;
    }
}
