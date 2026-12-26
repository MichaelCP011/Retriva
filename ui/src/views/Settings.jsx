import { useEffect, useMemo, useState } from 'react';
import { PencilSimple, FloppyDisk, X, ArrowsClockwise, DownloadSimple, CheckCircle } from '@phosphor-icons/react';
import { send } from '../bridge';

export default function Settings({ units, settings, updateInfo, can = () => true }) {
  const [requireLogin, setRequireLogin] = useState(true);
  const [allowGuest, setAllowGuest] = useState(true);
  const [allowReject, setAllowReject] = useState(false);
  const [saved, setSaved] = useState(false);

  const [labNameDraft, setLabNameDraft] = useState('');
  const [editingLabName, setEditingLabName] = useState(false);

  const [renaming, setRenaming] = useState(null);
  const [renameDraft, setRenameDraft] = useState('');

  useEffect(() => {
    if (!settings) return;
    setRequireLogin(settings.requireStudentLogin ?? true);
    setAllowGuest(settings.allowGuestAccess ?? true);
    setAllowReject(settings.studentsMayRejectControl ?? false);
    if (!editingLabName) {
      setLabNameDraft(settings.labName ?? '');
    }
  }, [settings, editingLabName]);

  const editable = can('Configure') && settings?.configEditable !== false;

  function saveLabName() {
    const trimmed = labNameDraft.trim();
    if (!trimmed) return;
    send('saveSettings', { labName: trimmed });
    setEditingLabName(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2400);
  }

  function patchToggle(change) {
    send('saveSettings', change);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  const sorted = useMemo(
    () => [...units].sort((a, b) => a.unitId.localeCompare(b.unitId, 'id', { numeric: true })),
    [units]);

  const online = units.filter((u) => u.status !== 'Offline').length;

  const TOGGLES = [
    { k: 'requireStudentLogin', v: requireLogin, set: setRequireLogin,
      t: 'Wajib login mahasiswa', s: 'Harus memasukkan nama dan NIM sebelum tersambung' },
    { k: 'allowGuestAccess', v: allowGuest, set: setAllowGuest,
      t: 'Izinkan akses tamu', s: 'Masuk tanpa akun terdaftar' },
    { k: 'studentsMayRejectControl', v: allowReject, set: setAllowReject,
      t: 'Mahasiswa boleh menolak kontrol', s: 'Menolak permintaan kontrol jarak jauh' },
  ];

  return (
    <div className="body">
      {/* Unit Terdaftar */}
      <div className="pane" style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <h3 style={{ flex: 1 }}>
            Unit terdaftar <span className="count">{online}/{units.length} aktif</span>
          </h3>
        </div>

        {units.length === 0 ? (
          <div className="hint">
            Belum ada unit yang mendaftar. Daftar ini terisi otomatis saat agent di PC mahasiswa menyambung.
          </div>
        ) : (
          <>
            <table className="table">
              <thead>
                <tr>
                  <th>Nama unit</th>
                  <th>Nama PC (Windows)</th>
                  <th>Alamat IP</th>
                  <th>MAC</th>
                  <th>Status</th>
                  <th style={{ width: 34 }} />
                </tr>
              </thead>
              <tbody>
                {sorted.map((u) => (
                  <tr key={u.unitId} style={{ opacity: u.status === 'Offline' ? 0.55 : 1 }}>
                    <td>
                      {renaming === u.unitId ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <input value={renameDraft} autoFocus
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') setRenaming(null);
                              if (e.key === 'Enter' && renameDraft.trim()) {
                                send('unitRename', { unitId: u.unitId, alias: renameDraft.trim() });
                                setRenaming(null);
                              }
                            }}
                            style={{ width: '100%', fontSize: 12 }} />
                          <button className="icon-btn" title="Simpan"
                            disabled={!renameDraft.trim()}
                            onClick={() => {
                              send('unitRename', { unitId: u.unitId, alias: renameDraft.trim() });
                              setRenaming(null);
                            }}><FloppyDisk size={13} /></button>
                          <button className="icon-btn" title="Batal"
                            onClick={() => setRenaming(null)}><X size={13} /></button>
                        </div>
                      ) : (
                        <span className="mono" style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{u.unitId}</span>
                      )}
                    </td>

                    <td className="mono" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                      {u.hostName || '—'}
                    </td>
                    <td className="mono" style={{ whiteSpace: 'nowrap' }}>{u.ipAddress || '—'}</td>

                    <td className="mono" style={{ fontSize: 11,
                      color: u.macAddress ? 'var(--ink-muted)' : 'var(--warn)' }}>
                      {u.macAddress || 'tidak diketahui'}
                    </td>

                    <td className="mono" style={{ fontSize: 11.5 }}>{u.status}</td>
                    <td>
                      {editable && renaming !== u.unitId && (
                        <button className="icon-btn" title="Ganti nama unit"
                          onClick={() => { setRenaming(u.unitId); setRenameDraft(u.unitId); }}>
                          <PencilSimple size={13} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="hint" style={{ marginTop: 8 }}>
              Mengganti nama unit mengubah identitasnya di seluruh aplikasi, termasuk percakapan dan jejak aktivitas yang sudah tercatat.
              {!editable && ' Hanya dapat diubah dari PC Asisten / Superadmin.'}
            </div>
          </>
        )}
      </div>

      <div className="two">
        {/* Kolom Kiri: Pengaturan Laboratorium & Informasi Sistem */}
        <div className="pane">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <h3 style={{ flex: 1, margin: 0 }}>Pengaturan Laboratorium</h3>
            {editable && (
              editingLabName ? (
                <>
                  <button className="btn btn-quiet" onClick={() => { setEditingLabName(false); setLabNameDraft(settings?.labName ?? ''); }}>
                    <X size={13} /> Batal
                  </button>
                  <button className="btn btn-primary" disabled={!labNameDraft.trim()} onClick={saveLabName}>
                    <FloppyDisk size={13} /> Simpan
                  </button>
                </>
              ) : (
                <button className="btn btn-quiet" onClick={() => setEditingLabName(true)}>
                  <PencilSimple size={13} /> Ubah Nama
                </button>
              )
            )}
          </div>

          <div className="hint" style={{ marginBottom: 12 }}>
            Nama laboratorium ini akan ditampilkan pada seluruh unit klien mahasiswa dan panel admin yang terhubung.
          </div>

          <div className="field">
            <label>Nama Laboratorium</label>
            <input
              value={labNameDraft}
              disabled={!editingLabName}
              placeholder="Contoh: Laboratorium Information Retrieval"
              onChange={(e) => setLabNameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveLabName();
                if (e.key === 'Escape') { setEditingLabName(false); setLabNameDraft(settings?.labName ?? ''); }
              }}
            />
          </div>

          <h3 className="mt">Status &amp; Informasi Sistem</h3>
          <table className="table">
            <tbody>
              <tr>
                <td>Versi Aplikasi</td>
                <td className="mono" style={{ fontWeight: 600, color: 'var(--accent)' }}>
                  v{settings?.appVersion ?? '1.0.6-beta'}
                </td>
              </tr>
              <tr>
                <td>Edisi Rilis</td>
                <td className="mono" style={{ fontWeight: 600, color: '#fbbf24' }}>
                  Beta / Tester (Screen Capture &amp; Record Aktif)
                </td>
              </tr>
              <tr><td>Peran Panel</td><td className="mono">{settings?.role ?? '—'}</td></tr>
              <tr><td>Transport</td><td className="mono">HTTPS · TLS terenkripsi</td></tr>
              <tr><td>Folder Data</td><td className="mono" style={{ fontSize: 11 }}>{settings?.dataDirectory ?? '—'}</td></tr>
            </tbody>
          </table>
        </div>

        {/* Kolom Kanan: Akses, Keamanan, & Pembaruan Aplikasi */}
        <div className="pane">
          <h3>Akses &amp; Keamanan</h3>

          {!can('Configure') && (
            <div className="hint" style={{ marginBottom: 8 }}>
              Hanya dapat diubah dari PC Asisten / Superadmin.
            </div>
          )}

          {TOGGLES.map((tg) => (
            <div key={tg.k} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '9px 0',
              borderTop: '1px solid var(--divider)' }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12.5, fontWeight: 600 }}>{tg.t}</div>
                <div style={{ fontSize: 11.5, color: 'var(--ink-dim)', marginTop: 2 }}>{tg.s}</div>
              </div>
              <button className={`switch${tg.v ? ' on' : ''}`} disabled={!can('Configure')}
                onClick={() => {
                  if (!can('Configure')) return;
                  tg.set(!tg.v);
                  patchToggle({ [tg.k]: !tg.v });
                }} />
            </div>
          ))}

          {saved && (
            <div style={{ fontSize: 11.5, color: 'var(--ok)', marginTop: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
              <CheckCircle size={14} weight="fill" /> Pengaturan berhasil disimpan.
            </div>
          )}

          <h3 className="mt">Pembaruan Aplikasi</h3>
          <div className="hint" style={{ marginBottom: 12 }}>
            Retriva mendukung pembaruan otomatis di latar belakang dari repositori GitHub resmi.
          </div>

          <div style={{
            background: 'var(--surface-sunken)',
            borderRadius: 'var(--radius)',
            padding: '12px 14px',
            border: '1px solid var(--border-soft)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>
                  Versi Aplikasi: <span style={{ color: 'var(--accent)' }}>v{settings?.appVersion ?? '1.0.6-beta'}</span>
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--ink-dim)', marginTop: 2 }}>
                  {updateInfo?.ready
                    ? `Pembaruan v${updateInfo.version} telah siap dipasang`
                    : updateInfo
                      ? `Sedang mengunduh v${updateInfo.version} di latar belakang...`
                      : 'Memeriksa rilis terbaru secara berkala'}
                </div>
              </div>
              <button className="btn btn-quiet" onClick={() => send('checkUpdates')} title="Periksa apakah ada rilis versi baru di GitHub">
                <ArrowsClockwise size={14} />Periksa Pembaruan
              </button>
            </div>

            {updateInfo?.ready && (
              <div style={{
                background: 'var(--surface)',
                border: '1px solid var(--accent)',
                borderRadius: 'var(--radius-sm)',
                padding: '10px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: 4,
                gap: 12,
              }}>
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--accent)' }}>
                    Versi {updateInfo.version} telah siap
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                    Klik pasang untuk menerapkan pembaruan secara otomatis.
                  </div>
                </div>
                <button className="btn btn-primary" onClick={() => send('installUpdateNow')}>
                  <DownloadSimple size={14} />Pasang Sekarang
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
