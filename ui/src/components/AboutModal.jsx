import {
  Info, X, GithubLogo, ArrowSquareOut, CheckCircle, DownloadSimple,
  ArrowsClockwise, WarningDiamond,
} from '@phosphor-icons/react';
import logo from '../assets/logo-admin.svg';
import { send } from '../bridge';

export default function AboutModal({
  open,
  onClose,
  appVersion = '1.0.6-beta',
  role = 'Superadmin',
  labName = 'Laboratorium Information Retrieval',
  updateInfo,
  onCheckUpdates,
  onInstallUpdate,
}) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} style={{
      position: 'fixed',
      inset: 0,
      zIndex: 9999,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'rgba(0, 0, 0, 0.72)',
      backdropFilter: 'blur(5px)',
      animation: 'rv-in 160ms ease',
    }}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{
        width: 'min(480px, calc(100vw - 36px))',
        maxHeight: 'calc(100vh - 60px)',
        background: 'var(--surface-1)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--r-lg)',
        boxShadow: '0 24px 48px rgba(0, 0, 0, 0.45)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}>
        {/* Header */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 18px',
          borderBottom: '1px solid var(--border-soft)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '13.5px', color: 'var(--ink)' }}>
            <Info size={18} weight="bold" />
            <b>Tentang Retriva &amp; Pembaruan</b>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} title="Tutup">
            <X size={15} />
          </button>
        </div>

        {/* Body */}
        <div style={{
          padding: '18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          overflowY: 'auto',
          maxHeight: 'calc(100vh - 130px)',
        }}>
          {/* Proudly Presented For Lab IR */}
          <div style={{
            textAlign: 'center',
            padding: '4px 12px 14px',
            borderBottom: '1px solid var(--border-soft)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}>
            <img src={logo} alt="Retriva / Lab IR" style={{ width: 48, height: 48, marginBottom: 10 }} />
            <div style={{
              fontFamily: 'var(--mono)',
              fontSize: '10px',
              fontWeight: 700,
              letterSpacing: '1.2px',
              color: 'var(--accent)',
              marginBottom: 4,
            }}>
              PROUDLY PRESENTED FOR
            </div>
            <h3 style={{
              fontSize: '16px',
              fontWeight: 700,
              letterSpacing: '-0.2px',
              color: 'var(--ink)',
              margin: '0 0 6px',
            }}>
              {labName || 'Laboratorium Information Retrieval'}
            </h3>
            <p style={{
              fontSize: '12px',
              lineHeight: 1.5,
              color: 'var(--ink-muted)',
              margin: 0,
              maxWidth: '380px',
            }}>
              Sistem kendali dan manajemen laboratorium cerdas, pemantauan praktikum, siaran layar langsung, dan komunikasi interaktif.
            </p>
          </div>

          {/* Developer Attribution */}
          <div style={{
            background: 'var(--surface-2)',
            border: '1px solid var(--border-soft)',
            borderRadius: 'var(--r)',
            padding: '12px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{
                fontFamily: 'var(--mono)',
                fontSize: '10px',
                fontWeight: 600,
                color: 'var(--ink-dim)',
                letterSpacing: '0.5px',
              }}>
                PENGEMBANG UTAMA
              </span>
              <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--ink)' }}>
                Michael Christian Putra
              </span>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-sm btn-quiet"
                onClick={() => send('openLink', { url: 'https://github.com/MichaelCP011' })}
                title="Buka Profil GitHub Pengembang">
                <GithubLogo size={15} weight="fill" />
                <span>@MichaelCP011</span>
                <ArrowSquareOut size={12} />
              </button>
              <button
                type="button"
                className="btn btn-sm btn-quiet"
                onClick={() => send('openLink', { url: 'https://github.com/MichaelCP011/Retriva' })}
                title="Buka Repositori Proyek Retriva di GitHub">
                <span>Repositori Retriva</span>
                <ArrowSquareOut size={12} />
              </button>
            </div>
          </div>

          {/* Version and System Info */}
          <div style={{
            background: 'var(--surface-2)',
            border: '1px solid var(--border-soft)',
            borderRadius: 'var(--r)',
            padding: '12px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px' }}>
              <span style={{ color: 'var(--ink-muted)' }}>Versi Aplikasi</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span className="mono" style={{
                  fontWeight: 600,
                  fontSize: '11.5px',
                  padding: '1px 6px',
                  borderRadius: 'var(--r-sm)',
                  background: 'var(--surface-3)',
                  color: 'var(--ink)',
                }}>
                  v{appVersion}
                </span>
                <span className="mono" style={{
                  fontWeight: 700,
                  fontSize: '10px',
                  padding: '1px 6px',
                  borderRadius: 'var(--r-sm)',
                  background: 'rgba(245, 158, 11, 0.16)',
                  border: '1px solid rgba(245, 158, 11, 0.45)',
                  color: '#fbbf24',
                }}>
                  BETA · TESTER
                </span>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px' }}>
              <span style={{ color: 'var(--ink-muted)' }}>Edisi Rilis</span>
              <span className="mono" style={{ fontSize: '11.5px', color: '#fbbf24', fontWeight: 600 }}>
                Eksklusif Beta / Tester (Screen Capture Aktif)
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px' }}>
              <span style={{ color: 'var(--ink-muted)' }}>Peran Panel</span>
              <span className="mono" style={{ fontSize: '11.5px', color: 'var(--accent)', fontWeight: 600 }}>
                {role}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px' }}>
              <span style={{ color: 'var(--ink-muted)' }}>Nama Laboratorium</span>
              <span style={{ fontSize: '12px', color: 'var(--ink)', fontWeight: 500 }}>
                {labName}
              </span>
            </div>
          </div>

          {/* Beta / Tester Exclusive Notice */}
          <div style={{
            background: 'rgba(245, 158, 11, 0.08)',
            border: '1px solid rgba(245, 158, 11, 0.35)',
            borderRadius: 'var(--r)',
            padding: '10px 13px',
            fontSize: '11.5px',
            lineHeight: 1.5,
            color: 'var(--ink-muted)',
          }}>
            <b style={{ color: '#fbbf24', display: 'block', marginBottom: 2 }}>
              Mode Beta / Tester Eksklusif Aktif
            </b>
            Pada versi ini, fitur penyembunyian jendela dari tangkapan layar (<i>Capture Exclusion</i>) dinonaktifkan sementara agar seluruh jendela dapat direkam (<i>screen record</i>) dan diambil tangkapan layarnya (<i>screenshot</i>) untuk keperluan demonstrasi &amp; dokumentasi.
          </div>

          {/* Updates Area */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {updateInfo?.ready ? (
              <div style={{
                background: 'color-mix(in srgb, var(--accent) 10%, transparent)',
                border: '1px solid var(--accent)',
                borderRadius: 'var(--r)',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent)', fontSize: '13px', fontWeight: 600 }}>
                  <DownloadSimple size={18} weight="bold" />
                  <span>Versi {updateInfo.version} Siap Dipasang!</span>
                </div>
                <p style={{ margin: 0, fontSize: '12px', color: 'var(--ink-muted)', lineHeight: 1.5 }}>
                  Paket pembaruan telah diunduh di latar belakang. Klik tombol di bawah untuk memasang dan memulai ulang aplikasi sekarang.
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}
                  onClick={onInstallUpdate}>
                  Pasang Pembaruan Sekarang
                </button>
              </div>
            ) : updateInfo ? (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 12px',
                borderRadius: 'var(--r)',
                background: 'var(--surface-2)',
                border: '1px solid var(--border-soft)',
                fontSize: '12px',
                color: 'var(--ink-muted)',
              }}>
                <ArrowsClockwise size={16} className="spin" />
                <span>Sedang mengunduh pembaruan v{updateInfo.version} di latar belakang...</span>
              </div>
            ) : null}

            <button
              type="button"
              className="btn btn-quiet"
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={onCheckUpdates}>
              <ArrowsClockwise size={15} />
              <span>Periksa Pembaruan di GitHub</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
