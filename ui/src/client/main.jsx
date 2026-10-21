// Font dibundel lewat npm, bukan diambil dari CDN. PC laboratorium
// belum tentu punya akses internet, dan WebView2 yang gagal memuat font
// eksternal akan merusak seluruh tata letak.
import '@fontsource/source-sans-3/400.css';
import '@fontsource/source-sans-3/500.css';
import '@fontsource/source-sans-3/600.css';
import '@fontsource/source-sans-3/700.css';
import '@fontsource/source-code-pro/400.css';
import '@fontsource/source-code-pro/500.css';

import { Component, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import ClientApp from './ClientApp.jsx';
import '../styles.css';
import './client.css';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('Retriva Client Crash:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          padding: 32,
          fontFamily: 'Segoe UI, system-ui, sans-serif',
          background: '#0d1117',
          color: '#f0f6fc',
          height: '100vh',
          boxSizing: 'border-box'
        }}>
          <h2 style={{ color: '#f85149', margin: '0 0 12px' }}>Terjadi kesalahan tampilan antarmuka (UI Error)</h2>
          <p style={{ color: '#8b949e', fontSize: 14 }}>
            Aplikasi mengalami kesalahan saat memuat antarmuka:
          </p>
          <pre style={{
            background: '#161b22',
            padding: 16,
            borderRadius: 6,
            border: '1px solid #30363d',
            color: '#ff7b72',
            overflowX: 'auto',
            fontSize: 13
          }}>
            {String(this.state.error?.stack || this.state.error)}
          </pre>
          <button
            onClick={() => window.location.reload()}
            style={{
              marginTop: 16,
              padding: '8px 16px',
              borderRadius: 6,
              background: '#238636',
              color: '#fff',
              border: 'none',
              cursor: 'pointer'
            }}>
            Muat Ulang Halaman
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <ClientApp />
    </ErrorBoundary>
  </StrictMode>
);
