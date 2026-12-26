import { useMemo, useState } from 'react';
import {
  Wrench, ArrowsClockwise, CheckCircle, Warning, WarningDiamond,
  ShieldWarning, PlugsConnected, Desktop, Television, Broadcast,
  Lightning, Funnel, ShieldCheck, Pulse,
} from '@phosphor-icons/react';
import { send } from '../bridge';
import { sinceLabel } from '../format';
import { unitLabel, unitSubLabel } from '../unitName';

const ISSUE_LABELS = {
  CLIENT_DISCONNECTED: {
    title: 'Jembatan Sesi Klien Terputus (Session 0 -> Session 1)',
    desc: 'RetrivaAgent berjalan di latar belakang, namun RetrivaClient di desktop mahasiswa mati atau tertutup. Fitur Kunci Layar, Siaran, dan Remote Control tidak akan tampil sampai klien dihidupkan kembali.',
    fix: 'Klik "Perbaiki Unit" untuk menyuntikkan ulang proses RetrivaClient ke sesi desktop aktif.',
  },
  VERSION_MISMATCH: {
    title: 'Perbedaan Versi Agent & Klien',
    desc: 'Versi layanan latar (Agent) dan antarmuka mahasiswa (Client) tidak sinkron akibat pembaruan yang belum tuntas.',
    fix: 'Klik "Perbaiki Unit" untuk memuat ulang klien dengan biner terbaru.',
  },
  CAPTURE_STALE: {
    title: 'Tangkapan Layar (GDI Capture) Macet / Terkunci',
    desc: 'Agent belum mengirimkan tangkapan layar terbaru lebih dari 20 detik (biasanya karena layar PC sedang di sesi UAC/Ctrl+Alt+Del atau tidur).',
    fix: 'Klik "Perbaiki Unit" untuk memicu pemindaian ulang sesi tampilan.',
  },
};

const REJECT_REASONS = {
  BadSecret: 'Kunci pendaftaran (Enrollment Secret) berbeda — kemungkinan bekas instalasi lab sebelumnya.',
  TokenMismatch: 'Token perangkat tidak cocok dengan catatan Superadmin (pernah diinstal ulang atau kloning disk).',
  Blocked: 'Unit masuk dalam daftar blokir di Superadmin.',
  InvalidUnitId: 'Format identitas unit tidak valid.',
};

function isUnitDegraded(u) {
  if (u.status === 'Offline') return false;
  if (u.clientConnected === false) return true;
  if (u.screenCaptureOk === false) return true;
  if (Array.isArray(u.issues) && u.issues.length > 0) return true;
  return false;
}

export default function Troubleshooting({ units = [], rejectedUnits = [], can = () => true, settings = null }) {
  const [filter, setFilter] = useState('all'); // 'all' | 'degraded' | 'healthy' | 'offline'
  const [repairingId, setRepairingId] = useState(null);
  const [repairingAll, setRepairingAll] = useState(false);

  const stats = useMemo(() => {
    const online = units.filter((u) => u.status !== 'Offline');
    const degraded = online.filter(isUnitDegraded);
    const healthy = online.filter((u) => !isUnitDegraded(u));
    const offline = units.filter((u) => u.status === 'Offline');
    return {
      total: units.length,
      healthy: healthy.length,
      degraded: degraded.length,
      rejected: rejectedUnits.length,
      offline: offline.length,
    };
  }, [units, rejectedUnits]);

  const filteredUnits = useMemo(() => {
    const sorted = [...units].sort((a, b) => {
      // Prioritaskan unit bermasalah di paling atas
      const da = isUnitDegraded(a) ? 0 : a.status !== 'Offline' ? 1 : 2;
      const db = isUnitDegraded(b) ? 0 : b.status !== 'Offline' ? 1 : 2;
      if (da !== db) return da - db;
      return a.unitId.localeCompare(b.unitId, 'id', { numeric: true });
    });

    if (filter === 'degraded') return sorted.filter(isUnitDegraded);
    if (filter === 'healthy') return sorted.filter((u) => u.status !== 'Offline' && !isUnitDegraded(u));
    if (filter === 'offline') return sorted.filter((u) => u.status === 'Offline');
    return sorted;
  }, [units, filter]);

  function handleRepairUnit(unitId, reconnectCoordinator = false) {
    setRepairingId(unitId);
    send('repairUnit', {
      unitId,
      restartClient: true,
      runDiagnostics: true,
      reconnectCoordinator,
    });
    setTimeout(() => setRepairingId((curr) => (curr === unitId ? null : curr)), 2500);
  }

  function handleRepairAll() {
    setRepairingAll(true);
    send('repairAllUnits');
    setTimeout(() => setRepairingAll(false), 3000);
  }

  function handleAdmitRejected(unitId) {
    send('admitRejectedUnit', { unitId });
  }

  return (
    <div className="body">
      {/* Bilah Tindakan Cepat */}
      <div className="tools">
        <span className="lab">Pusat Anulir Kerentanan &amp; Self-Healing</span>
        {can('ManageUnits') && (
          <button
            className="btn btn-primary"
            disabled={repairingAll || (stats.degraded === 0 && stats.online === 0)}
            onClick={handleRepairAll}
            title="Suntik ulang RetrivaClient & segarkan pipa komunikasi di semua PC yang terindikasi bermasalah">
            <Wrench size={15} />
            {repairingAll ? 'Memulihkan unit…' : `Perbaiki Semua Unit Bermasalah (${stats.degraded})`}
          </button>
        )}
        <button
          className="btn"
          onClick={() => send('refreshDiagnostics')}
          title="Tarik ulang laporan diagnostik dan daftar percobaan koneksi yang ditolak">
          <Pulse size={15} />Segarkan Diagnostik
        </button>
        <button
          className="btn btn-quiet"
          onClick={() => send('ping')}
          title="Kirim sinyal ke seluruh unit di jaringan lokal">
          <ArrowsClockwise size={15} />Pindai Ulang Jaringan
        </button>
      </div>

      {/* Ringkasan Metrik Kesehatan Lab */}
      <div className="metrics">
        <div className="metric">
          <div className="k">Siap Penuh (Sehat)</div>
          <div className="v ok">{stats.healthy}</div>
        </div>
        <div className="metric">
          <div className="k">Fitur Parsial / Degraded</div>
          <div className={`v ${stats.degraded > 0 ? 'bad' : 'ok'}`}>{stats.degraded}</div>
        </div>
        <div className="metric">
          <div className="k">Gagal Masuk / Ditolak</div>
          <div className={`v ${stats.rejected > 0 ? 'bad' : ''}`}>{stats.rejected}</div>
        </div>
        <div className="metric">
          <div className="k">Offline / Mati</div>
          <div className="v">{stats.offline}</div>
        </div>
        <div className="metric">
          <div className="k">Auto-Watchdog</div>
          <div className="v link" style={{ fontSize: 15 }}>Aktif · 5 dtk</div>
        </div>
      </div>

      {/* BAGIAN 1: Detektor Unit Gagal Masuk / Ditolak oleh Koordinator */}
      {rejectedUnits.length > 0 && (
        <div
          className="pane"
          style={{
            marginBottom: 16,
            borderColor: 'rgba(239, 68, 68, 0.45)',
            background: 'linear-gradient(180deg, rgba(239, 68, 68, 0.07) 0%, var(--surface) 100%)',
          }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <ShieldWarning size={20} weight="fill" style={{ color: 'var(--bad)', flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <h3 style={{ margin: 0, color: 'var(--ink)' }}>
                Terdeteksi {rejectedUnits.length} PC Berusaha Menyambung namun Ditolak Superadmin
              </h3>
              <div className="hint" style={{ marginTop: 2 }}>
                PC di bawah ini hidup dan jaringannya tersambung ke Superadmin, tetapi ditolak karena ketidakcocokan token lama (misal setelah kloning disk atau instal ulang). Klik <b>Izinkan &amp; Pulihkan</b> untuk mereset tokennya agar langsung masuk pada siklus berikutnya.
              </div>
            </div>
          </div>

          <table className="table">
            <thead>
              <tr>
                <th>Identitas Unit</th>
                <th>Nama PC &amp; IP</th>
                <th>Versi Agent</th>
                <th>Penyebab Penolakan</th>
                <th>Percobaan</th>
                <th style={{ textAlign: 'right' }}>Tindakan Anulir</th>
              </tr>
            </thead>
            <tbody>
              {rejectedUnits.map((r) => (
                <tr key={r.unitId}>
                  <td>
                    <span className="mono" style={{ fontWeight: 700, color: 'var(--bad)' }}>
                      {r.unitId}
                    </span>
                  </td>
                  <td className="mono" style={{ fontSize: 11.5 }}>
                    <div>{r.hostName || '—'}</div>
                    <div style={{ color: 'var(--ink-muted)' }}>{r.ipAddress} · {r.macAddress || 'tanpa MAC'}</div>
                  </td>
                  <td className="mono" style={{ fontSize: 11.5 }}>
                    v{r.agentVersion || '—'}
                  </td>
                  <td style={{ fontSize: 12 }}>
                    <span style={{ fontWeight: 600, color: 'var(--bad)' }}>{r.reason}</span>
                    <div className="hint" style={{ marginTop: 2 }}>
                      {REJECT_REASONS[r.reason] ?? 'Kredensial pendaftaran unit tidak sesuai dengan koordinator.'}
                    </div>
                  </td>
                  <td className="mono" style={{ fontSize: 11.5 }}>
                    {r.attemptCount}x · {sinceLabel(r.lastAttemptAt)}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {can('ManageUnits') && (
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => handleAdmitRejected(r.unitId)}>
                        <ShieldCheck size={14} />Izinkan &amp; Pulihkan
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* BAGIAN 2: Matriks Kesehatan & Diagnostik Per Unit */}
      <div className="sec">
        <h2>Matriks Kesehatan &amp; Diagnostik Unit</h2>
        <span className="hint">
          memeriksa jembatan Session 0 (Agent) ke Session 1 (Client UI), tangkapan layar GDI, dan keselarasan versi
        </span>
        <div className="sp" />
        <div style={{ display: 'flex', gap: 6 }}>
          {[
            { id: 'all', label: `Semua (${stats.total})` },
            { id: 'degraded', label: `Bermasalah (${stats.degraded})` },
            { id: 'healthy', label: `Sehat (${stats.healthy})` },
            { id: 'offline', label: `Offline (${stats.offline})` },
          ].map((tab) => (
            <button
              key={tab.id}
              className={`btn btn-sm ${filter === tab.id ? 'btn-primary' : 'btn-quiet'}`}
              onClick={() => setFilter(tab.id)}>
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="pane" style={{ marginBottom: 16 }}>
        {filteredUnits.length === 0 ? (
          <div className="empty" style={{ padding: '28px 20px' }}>
            {filter === 'degraded'
              ? 'Tidak ada unit yang mengalami masalah parsial saat ini. Seluruh unit yang aktif berjalan normal.'
              : 'Tidak ada unit pada kategori ini.'}
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Unit &amp; Jaringan</th>
                <th>Layanan Agent (Session 0)</th>
                <th>Klien Desktop (Session 1 Pipe)</th>
                <th>Tangkapan Layar (GDI)</th>
                <th>Diagnosis &amp; Kerentanan</th>
                <th style={{ textAlign: 'right' }}>Pemulihan Jarak Jauh</th>
              </tr>
            </thead>
            <tbody>
              {filteredUnits.map((u) => {
                const offline = u.status === 'Offline';
                const degraded = isUnitDegraded(u);
                const clientOk = !offline && u.clientConnected !== false;
                const captureOk = !offline && u.screenCaptureOk !== false;
                const issues = Array.isArray(u.issues) ? u.issues : [];

                return (
                  <tr
                    key={u.unitId}
                    style={{
                      opacity: offline ? 0.6 : 1,
                      background: degraded ? 'rgba(245, 158, 11, 0.05)' : undefined,
                    }}>
                    {/* Unit & Jaringan */}
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <span className={`st ${u.status}`} style={{ position: 'static', width: 8, height: 8 }} />
                        <span className="mono" style={{ fontWeight: 700 }}>{unitLabel(u)}</span>
                      </div>
                      <div className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)', marginTop: 2 }}>
                        {unitSubLabel(u) ? `${unitSubLabel(u)} · ` : ''}{u.hostName || '—'} · {u.ipAddress}
                      </div>
                      {!offline && (
                        <div className="mono" style={{ fontSize: 10.5, color: 'var(--ink-dim)', marginTop: 2 }}>
                          {u.linkType || 'LAN'} · {u.linkSpeedMbps ? `${u.linkSpeedMbps} Mbps` : '—'} · {u.latencyMs ? `${Number(u.latencyMs).toFixed(1)} ms` : '—'}
                        </div>
                      )}
                    </td>

                    {/* Layanan Agent (Session 0) */}
                    <td>
                      {offline ? (
                        <span className="mono" style={{ color: 'var(--ink-dim)', fontSize: 11.5 }}>
                          Tidak terjangkau
                        </span>
                      ) : (
                        <div>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--ok)', fontWeight: 600, fontSize: 12 }}>
                            <CheckCircle size={14} weight="fill" /> Aktif
                          </span>
                          <div className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)', marginTop: 2 }}>
                            v{u.agentVersion || settings?.appVersion || '1.0.6-beta'} · {sinceLabel(u.lastSeen)}
                          </div>
                        </div>
                      )}
                    </td>

                    {/* Klien Desktop (Session 1 Pipe) */}
                    <td>
                      {offline ? (
                        <span className="mono" style={{ color: 'var(--ink-dim)', fontSize: 11.5 }}>—</span>
                      ) : clientOk ? (
                        <div>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--ok)', fontWeight: 600, fontSize: 12 }}>
                            <CheckCircle size={14} weight="fill" /> Terhubung
                          </span>
                          <div className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)', marginTop: 2 }}>
                            v{u.clientVersion || u.agentVersion || '1.0.6-beta'}
                            {u.studentName ? ` · ${u.studentName}` : ' · Layar Masuk'}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--bad)', fontWeight: 700, fontSize: 12 }}>
                            <WarningDiamond size={14} weight="fill" /> Terputus
                          </span>
                          <div style={{ fontSize: 11, color: 'var(--bad)', marginTop: 2 }}>
                            Kunci layar, siaran &amp; input remote tidak aktif
                          </div>
                        </div>
                      )}
                    </td>

                    {/* Tangkapan Layar (GDI) */}
                    <td>
                      {offline ? (
                        <span className="mono" style={{ color: 'var(--ink-dim)', fontSize: 11.5 }}>—</span>
                      ) : captureOk ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--ok)', fontWeight: 600, fontSize: 12 }}>
                          <CheckCircle size={14} weight="fill" /> Normal
                        </span>
                      ) : (
                        <div>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#f59e0b', fontWeight: 600, fontSize: 12 }}>
                            <Warning size={14} weight="fill" /> Terjeda / Macet
                          </span>
                          <div style={{ fontSize: 11, color: 'var(--ink-muted)', marginTop: 2 }}>
                            Sesi layar terkunci / UAC
                          </div>
                        </div>
                      )}
                    </td>

                    {/* Diagnosis & Kerentanan */}
                    <td style={{ maxWidth: 320 }}>
                      {offline ? (
                        <div className="hint" style={{ fontSize: 11.5 }}>
                          PC mati, kabel LAN terlepas, atau UDP Multicast terblokir switch. Jika PC menyala, buka <b>Diagnostik Koneksi</b> di aplikasi RetrivaClient pada PC tersebut.
                        </div>
                      ) : !degraded ? (
                        <span style={{ fontSize: 12, color: 'var(--ok)', fontWeight: 500 }}>
                          Semua fitur (Kunci Layar, Siaran, Remote, Ujian, Berkas) siap digunakan.
                        </span>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {issues.length === 0 && !clientOk && (
                            <div>
                              <div style={{ fontWeight: 600, fontSize: 11.5, color: 'var(--bad)' }}>
                                {ISSUE_LABELS.CLIENT_DISCONNECTED.title}
                              </div>
                              <div className="hint" style={{ fontSize: 11 }}>
                                {ISSUE_LABELS.CLIENT_DISCONNECTED.desc}
                              </div>
                            </div>
                          )}
                          {issues.map((code) => {
                            const info = ISSUE_LABELS[code] ?? {
                              title: code,
                              desc: 'Terdeteksi anomali pada komponen lokal unit.',
                            };
                            return (
                              <div key={code}>
                                <div style={{ fontWeight: 600, fontSize: 11.5, color: 'var(--bad)' }}>
                                  {info.title}
                                </div>
                                <div className="hint" style={{ fontSize: 11 }}>
                                  {info.desc}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </td>

                    {/* Pemulihan Jarak Jauh */}
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {!offline && can('ManageUnits') && (
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button
                            className={`btn btn-sm ${degraded ? 'btn-primary' : ''}`}
                            disabled={repairingId === u.unitId}
                            onClick={() => handleRepairUnit(u.unitId, false)}
                            title="Hidupkan ulang RetrivaClient di sesi mahasiswa & jalankan diagnostik mandiri">
                            <Wrench size={13} />
                            {repairingId === u.unitId ? 'Memperbaiki…' : 'Perbaiki Unit'}
                          </button>
                          <button
                            className="btn btn-quiet btn-sm"
                            disabled={repairingId === u.unitId}
                            onClick={() => handleRepairUnit(u.unitId, true)}
                            title="Reset koneksi SignalR Agent & muat ulang proses klien">
                            <ArrowsClockwise size={13} />Reset Sesi
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* BAGIAN 3: Dokumentasi Sistem Anulir Kerentanan 3 Lapis */}
      <div className="pane">
        <h3 style={{ marginBottom: 6 }}>Sistem Anulir Kerentanan 3 Lapis (Aktif Otomatis)</h3>
        <div className="hint" style={{ marginBottom: 12 }}>
          Mengapa aplikasi terkadang normal di satu PC tetapi bermasalah di PC lain? Di lingkungan laboratorium, perbedaan konfigurasi Windows, adapter jaringan virtual (WSL/Docker/VMware), dan pembatasan switch dapat memutus salah satu jalur komunikasi. Retriva v1.0.6-beta menyertakan 3 mekanisme pemulihan mandiri:
        </div>

        <div className="two" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          <div style={{ background: 'var(--surface-sunken)', padding: 12, borderRadius: 'var(--radius)', border: '1px solid var(--divider)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 12.5, marginBottom: 6 }}>
              <Desktop size={16} style={{ color: 'var(--accent)' }} />
              1. Watchdog Sesi 0 &rarr; Sesi 1
            </div>
            <div className="hint" style={{ fontSize: 11.5, lineHeight: 1.5 }}>
              <b>Masalah:</b> Unit tampil <i>Online</i> di Superadmin, tetapi tidak bisa dikunci, tidak menerima siaran layar, dan tidak bisa dikontrol.<br />
              <b>Anulir:</b> Layanan <code>RetrivaAgent</code> memeriksa setiap 5 detik apakah <code>RetrivaClient.exe</code> berjalan di desktop mahasiswa. Jika mati atau tertutup paksa, Agent otomatis menyuntikkannya kembali ke sesi aktif (<i>Session 1</i>) ditambah entri <i>Registry Run</i> saat login Windows.
            </div>
          </div>

          <div style={{ background: 'var(--surface-sunken)', padding: 12, borderRadius: 'var(--radius)', border: '1px solid var(--divider)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 12.5, marginBottom: 6 }}>
              <PlugsConnected size={16} style={{ color: 'var(--accent)' }} />
              2. Fallback Pemindaian Subnet /24
            </div>
            <div className="hint" style={{ fontSize: 11.5, lineHeight: 1.5 }}>
              <b>Masalah:</b> PC mahasiswa menyala tetapi tidak terdeteksi sama sekali di Superadmin karena <i>UDP Multicast</i> (<code>239.77.82.84:9102</code>) diblokir oleh switch kampus atau terbelokkan ke adapter virtual (VMware/VirtualBox/WSL).<br />
              <b>Anulir:</b> Bila <i>multicast</i> gagal, Agent otomatis memindai subnet lokal (TCP port <code>8443</code> paralel) dan mengekstrak sidik jari sertifikat TLS Superadmin, serta menyediakan input IP manual di aplikasi mahasiswa.
            </div>
          </div>

          <div style={{ background: 'var(--surface-sunken)', padding: 12, borderRadius: 'var(--radius)', border: '1px solid var(--divider)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 12.5, marginBottom: 6 }}>
              <ShieldCheck size={16} style={{ color: 'var(--accent)' }} />
              3. Pemulihan Token &amp; Kloning Disk
            </div>
            <div className="hint" style={{ fontSize: 11.5, lineHeight: 1.5 }}>
              <b>Masalah:</b> PC hasil kloning disk atau bekas instalasi lab lama ditolak diam-diam karena <code>DeviceToken</code> atau <code>EnrollmentSecret</code> usang.<br />
              <b>Anulir:</b> Agent mendeteksi penolakan registrasi, membersihkan kredensial usang untuk mencari ulang koordinator aktif, dan Superadmin menampilkan tombol <b>Izinkan &amp; Pulihkan</b> satu klik di halaman ini.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

