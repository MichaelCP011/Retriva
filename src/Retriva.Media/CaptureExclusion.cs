using System.Runtime.InteropServices;
using System.Runtime.Versioning;
using Retriva.Shared;

namespace Retriva.Media;

/// <summary>
/// Menyembunyikan jendela dari tangkapan layar, seperti yang dilakukan OBS
/// terhadap jendelanya sendiri.
///
/// Jendela tetap terlihat di monitor fisik, tetapi tidak ikut tertangkap.
/// Tanpa ini, dosen yang menyiarkan layar akan menyiarkan panel Retriva-nya
/// juga — termasuk daftar unit, kode pendaftaran, dan jendela penonton yang
/// menampilkan siarannya sendiri, yang menghasilkan efek cermin tak berujung.
///
/// Tersedia sejak Windows 10 versi 2004. Pada versi lebih lama panggilan ini
/// gagal dan jendela ikut tertangkap — perilaku lama, bukan kerusakan.
/// </summary>
[SupportedOSPlatform("windows")]
public static class CaptureExclusion
{
    private const uint WDA_NONE = 0x00000000;
    private const uint WDA_EXCLUDEFROMCAPTURE = 0x00000011;

    [DllImport("user32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool SetWindowDisplayAffinity(IntPtr hWnd, uint dwAffinity);

    /// <summary>
    /// Pada edisi eksklusif Beta / Tester (RetrivaVersion.IsBetaTester = true),
    /// pengecualian tangkapan layar dinonaktifkan secara bawaan agar seluruh
    /// jendela aplikasi dapat direkam (screen record) dan di-screenshot untuk
    /// keperluan demonstrasi maupun dokumentasi.
    ///
    /// Tetap dapat dipaksa menyala lewat RETRIVA_CAPTURE_EXCLUSION=on atau
    /// dimatikan lewat RETRIVA_CAPTURE_EXCLUSION=off.
    /// </summary>
    public static bool Enabled
    {
        get
        {
            var env = Environment.GetEnvironmentVariable("RETRIVA_CAPTURE_EXCLUSION");
            if (string.Equals(env, "on", StringComparison.OrdinalIgnoreCase)) return true;
            if (string.Equals(env, "off", StringComparison.OrdinalIgnoreCase)) return false;
            return !RetrivaVersion.IsBetaTester;
        }
    }

    /// <summary>Mengembalikan pesan diagnostik, bukan sekadar berhasil/gagal.</summary>
    public static string Apply(IntPtr handle)
    {
        if (handle == IntPtr.Zero) return "handle jendela belum ada";
        if (!Enabled)
        {
            try { SetWindowDisplayAffinity(handle, WDA_NONE); }
            catch (EntryPointNotFoundException) { }
            return RetrivaVersion.IsBetaTester
                ? "edisi Beta/Tester: proteksi tangkapan layar dinonaktifkan sementara (jendela dapat direkam & di-screenshot)"
                : "pengecualian capture dimatikan lewat variabel lingkungan";
        }

        try
        {
            return SetWindowDisplayAffinity(handle, WDA_EXCLUDEFROMCAPTURE)
                ? "jendela dikecualikan dari tangkapan layar"
                : $"pengecualian gagal (error {Marshal.GetLastWin32Error()})";
        }
        catch (EntryPointNotFoundException)
        {
            return "Windows terlalu lama untuk WDA_EXCLUDEFROMCAPTURE";
        }
    }

    public static string Clear(IntPtr handle)
    {
        if (handle == IntPtr.Zero) return "handle jendela belum ada";
        try
        {
            return SetWindowDisplayAffinity(handle, WDA_NONE)
                ? "pengecualian dilepas"
                : $"gagal melepas ({Marshal.GetLastWin32Error()})";
        }
        catch (EntryPointNotFoundException) { return "tidak didukung"; }
    }
}
