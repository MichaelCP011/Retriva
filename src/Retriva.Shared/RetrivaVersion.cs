namespace Retriva.Shared;

/// <summary>
/// Informasi versi terpusat aplikasi Retriva.
/// Semua komponen (Admin, Agent, Client, Setup) merujuk ke sini supaya tidak ada
/// versi yang tertinggal saat rilis baru diterbitkan.
/// </summary>
public static class RetrivaVersion
{
    /// <summary>Nomor versi saat ini (SemVer: Major.Minor.Patch-prerelease).</summary>
    public const string Current = "1.0.6-beta";

    /// <summary>
    /// Penanda edisi eksklusif Beta / Tester.
    /// Pada edisi ini fitur penyembunyian jendela dari tangkapan layar
    /// (WDA_EXCLUDEFROMCAPTURE) dinonaktifkan sementara agar seluruh antarmuka
    /// dapat direkam (screen record) dan diambil tangkapan layarnya (screenshot).
    /// </summary>
    public const bool IsBetaTester = true;

    /// <summary>Label edisi untuk ditampilkan pada antarmuka.</summary>
    public const string EditionLabel = "BETA · TESTER";

    /// <summary>Pemilik dan repositori GitHub resmi untuk rilis dan pembaruan.</summary>
    public const string GitHubOwner = "MichaelCP011";
    public const string GitHubRepo = "Retriva";

    /// <summary>Membandingkan apakah versi kandidat lebih baru daripada versi saat ini.</summary>
    public static bool IsNewer(string candidate)
    {
        var cleanCandidate = Clean(candidate);
        var cleanCurrent = Clean(Current);

        if (Version.TryParse(cleanCandidate, out var vCandidate) &&
            Version.TryParse(cleanCurrent, out var vCurrent))
        {
            return vCandidate > vCurrent;
        }

        return string.Compare(cleanCandidate, cleanCurrent, StringComparison.OrdinalIgnoreCase) > 0;
    }

    public static string Clean(string v)
    {
        var s = v.Trim().TrimStart('v', 'V');
        var dash = s.IndexOf('-');
        return dash >= 0 ? s[..dash] : s;
    }
}
