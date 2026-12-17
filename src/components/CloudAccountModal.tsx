import { useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  KeyRound,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { ArchiveSnapshot } from '../storage/archiveStorage';
import {
  clearRuntimeSupabaseConfig,
  getActiveSupabaseConfig,
  getAuthRedirectUrl,
  getSupabaseClient,
  saveRuntimeSupabaseConfig,
} from '../storage/supabaseClient';

export type SyncStatus = 'guest' | 'syncing' | 'synced' | 'error';

interface CloudAccountModalProps {
  open: boolean;
  user: User | null;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  onClose: () => void;
  onConfigChanged: () => void;
  onManualSync: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onExportJson: () => void;
  onPurgeCloudData: () => Promise<void>;
}

type AuthTab = 'signin' | 'magic' | 'signup';

export function CloudAccountModal({
  open,
  user,
  syncStatus,
  lastSyncedAt,
  syncError,
  onClose,
  onConfigChanged,
  onManualSync,
  onSignOut,
  onExportJson,
  onPurgeCloudData,
}: CloudAccountModalProps) {
  const activeConfig = getActiveSupabaseConfig();

  const [authTab, setAuthTab] = useState<AuthTab>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Runtime BYO Supabase public config form
  const [showConfigForm, setShowConfigForm] = useState(!activeConfig);
  const [cfgUrl, setCfgUrl] = useState(activeConfig?.url ?? '');
  const [cfgKey, setCfgKey] = useState(activeConfig?.anonKey ?? '');

  // Double-confirm cloud purge
  const [purgeConfirmOpen, setPurgeConfirmOpen] = useState(false);
  const [purgeInput, setPurgeInput] = useState('');

  if (!open) return null;

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      saveRuntimeSupabaseConfig(cfgUrl, cfgKey);
      setShowConfigForm(false);
      setFeedback({ type: 'ok', text: '已安全連線至你的 Supabase 專案，現在可以使用 Email 登入。' });
      onConfigChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : '連線設定格式錯誤。',
      });
    }
  };

  const handleClearRuntimeConfig = () => {
    clearRuntimeSupabaseConfig();
    setCfgUrl('');
    setCfgKey('');
    setShowConfigForm(true);
    setFeedback({ type: 'ok', text: '已移除本機自訂的 Supabase 連線設定。' });
    onConfigChanged();
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client) {
      setFeedback({ type: 'err', text: '尚未設定 Supabase 連線參數，請先完成下方連線設定。' });
      return;
    }
    if (!email.trim()) {
      setFeedback({ type: 'err', text: '請輸入 Email 信箱。' });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      if (authTab === 'magic') {
        const { error } = await client.auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo: getAuthRedirectUrl() },
        });
        if (error) throw error;
        setFeedback({
          type: 'ok',
          text: '免密碼驗證信（Magic Link）已寄出！請至信箱點擊登入連結，系統將自動返回星籍並同步資料。',
        });
      } else if (authTab === 'signup') {
        if (password.length < 6) {
          throw new Error('密碼長度至少需要 6 個字元。');
        }
        const { data, error } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: getAuthRedirectUrl() },
        });
        if (error) throw error;
        if (data.session) {
          setFeedback({ type: 'ok', text: '註冊並登入成功！正在檢查本機與雲端星籍資料…' });
        } else {
          setFeedback({
            type: 'ok',
            text: '帳號已建立！請至 Email 信箱點擊驗證信連結完成啟用，之後即可登入同步。',
          });
        }
      } else {
        const { error } = await client.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        setFeedback({ type: 'ok', text: '登入成功！正在同步你的私人星籍檔案…' });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : '驗證失敗，請確認信箱與密碼或稍後再試。',
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePurgeConfirm = async () => {
    if (purgeInput.trim() !== '刪除雲端星籍') return;
    setBusy(true);
    setFeedback(null);
    try {
      await onPurgeCloudData();
      setPurgeConfirmOpen(false);
      setPurgeInput('');
      setFeedback({ type: 'ok', text: '已徹底清除你帳號下的所有雲端星籍資料。' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : '清除雲端資料失敗。',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="glossary-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="雲端帳號與跨裝置同步"
      onClick={onClose}
    >
      <div
        className="folio-panel glossary-drawer-sheet animate-enter"
        style={{ width: 'min(490px, 95vw)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="glossary-drawer-header">
          <div>
            <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <ShieldCheck size={12} /> 雲端星籍與隱私隔離
            </div>
            <h2 className="font-serif-zh" style={{ margin: '4px 0 0', fontSize: 18, color: 'var(--gold-bright)' }}>
              {user ? '雲端帳號管理' : '登入雲端星籍檔案庫'}
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="關閉視窗"
          >
            <X size={16} />
          </button>
        </div>

        <hr className="hairline-divider" />

        <div className="glossary-drawer-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {feedback && (
            <div
              className={feedback.type === 'err' ? 'ceremony-notice' : 'inspector-synthesis-box'}
              role="status"
            >
              {feedback.text}
            </div>
          )}

          {syncError && (
            <div className="ceremony-notice" role="alert">
              同步提醒：{syncError}
            </div>
          )}

          {/* Signed-in State */}
          {user ? (
            <>
              <div className="inspector-synthesis-box" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--gold-bright)' }}>
                    <Cloud size={15} />
                    <strong>{user.email}</strong>
                  </span>
                  <span className="tag">
                    {syncStatus === 'syncing'
                      ? '同步中…'
                      : syncStatus === 'error'
                        ? '待重試'
                        : '已加密同步'}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                  {lastSyncedAt
                    ? `最近同步時間：${new Date(lastSyncedAt).toLocaleString('zh-TW', { hour12: false })}`
                    : '登入後任何人物、合盤、人生事件與日誌變更皆會自動同步。'}
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={busy || syncStatus === 'syncing'}
                  onClick={async () => {
                    setBusy(true);
                    setFeedback(null);
                    try {
                      await onManualSync();
                      setFeedback({ type: 'ok', text: '已與雲端完成最新一次雙向同步。' });
                    } catch (err) {
                      setFeedback({
                        type: 'err',
                        text: err instanceof Error ? err.message : '同步失敗。',
                      });
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <RefreshCw size={13} /> 立即同步
                </button>
                <button type="button" className="btn btn-sm" onClick={onExportJson}>
                  <Download size={13} /> 下載 JSON 備份
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    await onSignOut();
                    setBusy(false);
                    setFeedback({ type: 'ok', text: '已安全登出，目前切換回本機訪客模式。' });
                  }}
                >
                  <LogOut size={13} /> 登出帳號
                </button>
              </div>

              <hr className="hairline-divider" />

              {/* Privacy & Cloud Purge Zone */}
              <div className="inspector-tip-box" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong style={{ color: 'var(--gold-champagne)' }}>隱私與資料安全承諾</strong>
                <div style={{ fontSize: 12, lineHeight: 1.75 }}>
                  所有人物出生資料、合盤與人生事件皆受 PostgreSQL Row Level Security (RLS) 強制隔離，僅限你的帳號本人存取，未經你主動匯出絕不公開。
                </div>
                {!purgeConfirmOpen ? (
                  <div>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => setPurgeConfirmOpen(true)}
                    >
                      <Trash2 size={13} /> 刪除雲端所有星籍資料
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
                    <div style={{ fontSize: 12, color: '#eab0ab' }}>
                      此操作將永久刪除你在雲端資料庫的所有人物、合盤、關係網、人生事件與日誌（建議先下載 JSON 備份）。請輸入「刪除雲端星籍」以確認：
                    </div>
                    <input
                      type="text"
                      className="field-input"
                      placeholder="請輸入：刪除雲端星籍"
                      value={purgeInput}
                      onChange={(e) => setPurgeInput(e.target.value)}
                    />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        disabled={busy || purgeInput.trim() !== '刪除雲端星籍'}
                        onClick={handlePurgeConfirm}
                      >
                        確認永久刪除
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          setPurgeConfirmOpen(false);
                          setPurgeInput('');
                        }}
                      >
                        取消
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              {/* Guest Mode Reassurance */}
              <div className="inspector-tip-box" style={{ display: 'flex', gap: 9, alignItems: 'flex-start' }}>
                <CloudOff size={15} color="var(--gold-champagne)" style={{ flexShrink: 0, marginTop: 2 }} />
                <div style={{ fontSize: 12, lineHeight: 1.75 }}>
                  目前為<strong>本機訪客模式</strong>——不登入也能完整使用所有排盤、合盤與範例人物。登入 Email 帳號後即可跨手機、平板與電腦自動同步，並可安全遷移本機既有資料。
                </div>
              </div>

              {/* Email Auth Form (when Supabase config is available) */}
              {activeConfig && !showConfigForm && (
                <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                  <div className="segmented" style={{ width: '100%' }}>
                    <button
                      type="button"
                      className={`segmented-btn ${authTab === 'signin' ? 'is-active' : ''}`}
                      style={{ flex: 1 }}
                      onClick={() => {
                        setAuthTab('signin');
                        setFeedback(null);
                      }}
                    >
                      密碼登入
                    </button>
                    <button
                      type="button"
                      className={`segmented-btn ${authTab === 'magic' ? 'is-active' : ''}`}
                      style={{ flex: 1 }}
                      onClick={() => {
                        setAuthTab('magic');
                        setFeedback(null);
                      }}
                    >
                      驗證信免密碼
                    </button>
                    <button
                      type="button"
                      className={`segmented-btn ${authTab === 'signup' ? 'is-active' : ''}`}
                      style={{ flex: 1 }}
                      onClick={() => {
                        setAuthTab('signup');
                        setFeedback(null);
                      }}
                    >
                      註冊帳號
                    </button>
                  </div>

                  <div className="field-group">
                    <label htmlFor="cloud-auth-email" className="field-label">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Mail size={12} /> Email 信箱
                      </span>
                    </label>
                    <input
                      id="cloud-auth-email"
                      type="email"
                      required
                      className="field-input"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>

                  {authTab !== 'magic' && (
                    <div className="field-group">
                      <label htmlFor="cloud-auth-password" className="field-label">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <KeyRound size={12} /> 密碼（至少 6 碼）
                        </span>
                      </label>
                      <input
                        id="cloud-auth-password"
                        type="password"
                        required
                        minLength={6}
                        className="field-input"
                        placeholder="請輸入密碼"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    id="cloud-auth-submit-btn"
                    className="btn btn-ceremony"
                    style={{ width: '100%' }}
                    disabled={busy}
                  >
                    {busy
                      ? '連線驗證中…'
                      : authTab === 'magic'
                        ? '寄送免密碼登入驗證信'
                        : authTab === 'signup'
                          ? '建立星籍雲端帳號'
                          : '登入並同步星籍'}
                  </button>

                  {activeConfig.source === 'runtime' && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5, color: 'var(--ink-muted)' }}>
                      <span>已連線自訂 Supabase 專案</span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setShowConfigForm(true)}
                      >
                        變更連線設定
                      </button>
                    </div>
                  )}
                </form>
              )}

              {/* Supabase Connection Setup Panel (shown when env vars not yet injected or user edits runtime config) */}
              {(!activeConfig || showConfigForm) && (
                <form
                  onSubmit={handleSaveConfig}
                  style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
                >
                  <div className="inspector-synthesis-box" style={{ fontSize: 12 }}>
                    <strong style={{ color: 'var(--gold-bright)' }}>啟用 Supabase 雲端服務（只需 3 分鐘）</strong>
                    <ol style={{ margin: '6px 0 0', paddingLeft: 18, lineHeight: 1.75, color: 'var(--ink-secondary)' }}>
                      <li>於 Supabase 建立免費專案，在 SQL Editor 執行本專案的 <code>supabase/schema.sql</code> 建立資料表與 RLS 權限隔離。</li>
                      <li>在 <strong>GitHub → Settings → Variables → Actions</strong> 新增公開變數 <code>VITE_SUPABASE_URL</code> 與 <code>VITE_SUPABASE_ANON_KEY</code> 即可全站永久啟用。</li>
                      <li>或先在下方填入公開 URL 與 <code>anon / publishable</code> 金鑰，於本機立即測試登入。</li>
                    </ol>
                  </div>

                  <div className="field-group">
                    <label htmlFor="sb-url-input" className="field-label">
                      Supabase Project URL
                    </label>
                    <input
                      id="sb-url-input"
                      type="url"
                      required
                      className="field-input font-mono-num"
                      placeholder="https://your-project.supabase.co"
                      value={cfgUrl}
                      onChange={(e) => setCfgUrl(e.target.value)}
                    />
                  </div>

                  <div className="field-group">
                    <label htmlFor="sb-key-input" className="field-label">
                      Publishable / anon public 金鑰（禁止填 service_role）
                    </label>
                    <input
                      id="sb-key-input"
                      type="text"
                      required
                      className="field-input font-mono-num"
                      placeholder="eyJ... 或 sb_publishable_..."
                      value={cfgKey}
                      onChange={(e) => setCfgKey(e.target.value)}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button type="submit" id="save-supabase-config-btn" className="btn btn-sm">
                      <CheckCircle2 size={13} /> 驗證並連線 Supabase
                    </button>
                    {activeConfig?.source === 'runtime' && (
                      <>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setShowConfigForm(false)}
                        >
                          返回登入
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm btn-danger"
                          onClick={handleClearRuntimeConfig}
                        >
                          清除連線
                        </button>
                      </>
                    )}
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

interface MigrationModalProps {
  open: boolean;
  userEmail: string;
  localSnapshot: ArchiveSnapshot;
  cloudSnapshot: ArchiveSnapshot;
  busy: boolean;
  onMergeAndSync: () => Promise<void>;
  onUseCloudOnly: (exportBackupFirst: boolean) => Promise<void>;
  onCancelSignOut: () => Promise<void>;
}

export function MigrationModal({
  open,
  userEmail,
  localSnapshot,
  cloudSnapshot,
  busy,
  onMergeAndSync,
  onUseCloudOnly,
  onCancelSignOut,
}: MigrationModalProps) {
  if (!open) return null;

  return (
    <div
      className="glossary-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="本機資料遷移至雲端確認"
      style={{ justifyContent: 'center', alignItems: 'center', padding: 16 }}
    >
      <div
        className="folio-panel folio-fiducial animate-enter"
        style={{ width: 'min(520px, 95vw)', padding: 26, display: 'flex', flexDirection: 'column', gap: 14 }}
      >
        <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <AlertTriangle size={12} /> 首次登入資料遷移確認
        </div>
        <h2 className="font-serif-zh" style={{ margin: 0, fontSize: 20, color: 'var(--gold-bright)' }}>
          偵測到此裝置已有本機星籍資料
        </h2>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.8 }}>
          你已登入帳號 <strong>{userEmail}</strong>。為了避免靜默覆蓋你先前建立的檔案，請選擇本機與雲端資料的同步方式：
        </p>

        <div className="ledger-grid-2">
          <div className="inspector-tip-box">
            <strong style={{ color: 'var(--gold-champagne)' }}>此裝置本機資料</strong>
            <div style={{ marginTop: 6, fontSize: 12, lineHeight: 1.7 }}>
              人物檔案：{localSnapshot.profiles.length} 位<br />
              人生事件：{localSnapshot.lifeEvents.length} 筆<br />
              觀測日誌：{localSnapshot.journalEntries.length} 篇<br />
              收藏合盤：{localSnapshot.savedSynastries.length} 組
            </div>
          </div>
          <div className="inspector-tip-box">
            <strong style={{ color: '#9CB8D4' }}>雲端帳號現有資料</strong>
            <div style={{ marginTop: 6, fontSize: 12, lineHeight: 1.7 }}>
              人物檔案：{cloudSnapshot.profiles.length} 位<br />
              人生事件：{cloudSnapshot.lifeEvents.length} 筆<br />
              觀測日誌：{cloudSnapshot.journalEntries.length} 篇<br />
              收藏合盤：{cloudSnapshot.savedSynastries.length} 組
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
          <button
            type="button"
            className="btn btn-ceremony"
            disabled={busy}
            onClick={onMergeAndSync}
          >
            <Cloud size={15} /> {busy ? '安全合併並上傳中…' : '合併本機與雲端資料（推薦，不遺失紀錄）'}
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => onUseCloudOnly(true)}
          >
            <Download size={14} /> 先下載本機 JSON 備份，再僅載入雲端資料
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={busy}
            onClick={onCancelSignOut}
          >
            暫不遷移並登出（維持訪客模式）
          </button>
        </div>
      </div>
    </div>
  );
}
