import { Component, StrictMode, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/global.css';
import './styles/charts.css';
import './styles/phase2.css';
import App from './App';

interface ErrorBoundaryState {
  error: Error | null;
}

class ObservatoryErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Astral Archive render error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <div className="folio-panel folio-fiducial" style={{ maxWidth: 520, padding: 28 }}>
            <div className="eyebrow">OBSERVATORY SAFEGUARD</div>
            <h1 className="font-serif-zh" style={{ margin: '8px 0', fontSize: 20 }}>
              天文台排盤暫時中斷
            </h1>
            <p style={{ color: 'var(--ink-secondary)', fontSize: 13 }}>
              {this.state.error.message}
            </p>
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button
                type="button"
                className="btn"
                onClick={() => window.location.reload()}
              >
                重新整理
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  window.localStorage.clear();
                  window.location.reload();
                }}
              >
                重設本機暫存檔案
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ObservatoryErrorBoundary>
      <App />
    </ObservatoryErrorBoundary>
  </StrictMode>
);
