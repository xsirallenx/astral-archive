import { useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  BirthProfile,
  CalculationSettings,
  WesternHouseSystem,
  WesternOrbPreset,
  ZiWeiAlgorithm,
  ZiWeiDayDivide,
  ZiWeiYearDivide,
} from '../types/archive';
import type { SyncStatus } from './CloudAccountModal';

interface SettingsViewProps {
  settings: CalculationSettings;
  profiles: BirthProfile[];
  activeProfileId: string | null;
  cloudUser: User | null;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  onUpdateSettings: (next: CalculationSettings) => void;
  onSelectProfile: (id: string) => void;
  onDeleteProfile: (id: string) => void;
  onOpenNewProfileCeremony: () => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => void;
  onOpenCloudModal: () => void;
  onManualSync: () => Promise<void>;
  onClearLocalData: () => void;
}

export function SettingsView({
  settings,
  profiles,
  activeProfileId,
  cloudUser,
  syncStatus,
  lastSyncedAt,
  onUpdateSettings,
  onSelectProfile,
  onDeleteProfile,
  onOpenNewProfileCeremony,
  onExportJson,
  onImportJson,
  onOpenCloudModal,
  onManualSync,
  onClearLocalData,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmClearLocal, setConfirmClearLocal] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImportJson(String(reader.result ?? ''));
        setStatusMessage('已成功匯入星籍 JSON 備份檔案，所有人物、事件、日誌與排盤規則皆已還原。');
      } catch (err) {
        setStatusMessage(err instanceof Error ? err.message : '匯入失敗，請確認檔案格式。');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="page-container animate-enter">
      <div>
        <div className="eyebrow">排盤流派 · 帳號同步與資料隱私</div>
        <h1 className="workspace-h1" style={{ marginTop: 4 }}>
          排盤規則、帳號與檔案管理
        </h1>
        <p style={{ color: 'var(--ink-secondary)', margin: '6px 0 0', maxWidth: 760 }}>
          所有命盤運算皆採確定性曆法與星曆演算法。你可以在此切換排盤流派、管理跨裝置雲端同步帳號，或匯出完整 JSON 備份。
        </p>
      </div>

      {statusMessage && (
        <div
          className="folio-panel"
          style={{
            padding: '12px 16px',
            borderColor: 'var(--brass-hairline-mid)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            color: 'var(--gold-bright)',
            fontSize: 13,
          }}
        >
          <CheckCircle2 size={15} />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Account & Cloud Sync Panel */}
      <section className="folio-panel folio-fiducial settings-card">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div>
            <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <ShieldCheck size={12} /> 跨裝置雲端同步與隱私保護
            </div>
            <h2 className="font-serif-zh" style={{ margin: '4px 0 0', fontSize: 18 }}>
              {cloudUser ? `已登入：${cloudUser.email}` : '目前為本機訪客模式（免登入可使用）'}
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--ink-secondary)' }}>
              {cloudUser
                ? lastSyncedAt
                  ? `Supabase RLS 帳號隔離啟用中 · 最近同步：${new Date(lastSyncedAt).toLocaleString('zh-TW', { hour12: false })}`
                  : 'Supabase RLS 帳號隔離啟用中，所有變更將自動跨裝置同步。'
                : '資料目前保存於此瀏覽器本機；登入 Email 帳號即可跨手機、平板與電腦自動同步，並支援本機資料安全遷移。'}
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              id="settings-cloud-account-btn"
              className="btn"
              onClick={onOpenCloudModal}
            >
              {cloudUser ? <Cloud size={14} /> : <CloudOff size={14} />}
              {cloudUser ? '管理雲端帳號與隱私' : '登入／設定雲端同步'}
            </button>
            {cloudUser && (
              <button
                type="button"
                className="btn btn-sm"
                disabled={syncStatus === 'syncing'}
                onClick={async () => {
                  await onManualSync();
                  setStatusMessage('已完成雲端雙向同步。');
                }}
              >
                <RefreshCw size={13} /> 立即同步
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Calculation Rules Grid */}
      <div className="settings-grid">
        {/* Zi Wei Rules */}
        <section className="folio-panel folio-fiducial settings-card">
          <div className="eyebrow">紫微斗數排盤規則</div>
          <h2 className="font-serif-zh" style={{ margin: 0, fontSize: 18 }}>
            安星流派與分界設定
          </h2>

          <div className="field-group">
            <label htmlFor="setting-ziwei-algo" className="field-label">
              安星與四化流派
            </label>
            <select
              id="setting-ziwei-algo"
              className="field-select"
              value={settings.ziwei.algorithm}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  ziwei: { ...settings.ziwei, algorithm: e.target.value as ZiWeiAlgorithm },
                })
              }
            >
              <option value="default">三合通行主流（全書／通行安星與四化表）</option>
              <option value="zhongzhou">中州派體系（王亭之中州派安星與四化）</option>
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="setting-ziwei-year" className="field-label">
              流年／生年換年分界
            </label>
            <select
              id="setting-ziwei-year"
              className="field-select"
              value={settings.ziwei.yearDivide}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  ziwei: { ...settings.ziwei, yearDivide: e.target.value as ZiWeiYearDivide },
                })
              }
            >
              <option value="normal">農曆正月初一換年（主流傳統）</option>
              <option value="exact">節氣立春換年</option>
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="setting-ziwei-day" className="field-label">
              晚子時（23:00–23:59）換日規則
            </label>
            <select
              id="setting-ziwei-day"
              className="field-select"
              value={settings.ziwei.dayDivide}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  ziwei: { ...settings.ziwei, dayDivide: e.target.value as ZiWeiDayDivide },
                })
              }
            >
              <option value="forward">晚子時歸屬次日（通行）</option>
              <option value="current">晚子時仍算當日</option>
            </select>
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 13,
              color: 'var(--ink-secondary)',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={settings.ziwei.fixLeap}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  ziwei: { ...settings.ziwei, fixLeap: e.target.checked },
                })
              }
            />
            農曆閏月以十五日為界（前十五日歸當月，之後歸下月）
          </label>
        </section>

        {/* Western Rules */}
        <section className="folio-panel folio-fiducial settings-card">
          <div className="eyebrow">西洋占星排盤規則</div>
          <h2 className="font-serif-zh" style={{ margin: 0, fontSize: 18 }}>
            黃道系統、宮位制與容許度
          </h2>

          <div className="field-group">
            <span className="field-label">黃道座標系</span>
            <div
              className="field-input"
              style={{ opacity: 0.88, display: 'flex', justifyContent: 'space-between' }}
            >
              <span>回歸黃道（Tropical Zodiac）</span>
              <span className="tag">已啟用</span>
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="setting-western-house" className="field-label">
              後天宮位制（House System）
            </label>
            <select
              id="setting-western-house"
              className="field-select"
              value={settings.western.houseSystem}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  western: {
                    ...settings.western,
                    houseSystem: e.target.value as WesternHouseSystem,
                  },
                })
              }
            >
              <option value="placidus">普拉西德制 Placidus（現代主流預設）</option>
              <option value="whole-sign">整宮制 Whole Sign（古典占星推薦）</option>
              <option value="equal">等宮制 Equal House（以上升點起每宮 30°）</option>
              <option value="porphyry">波菲利制 Porphyry（四軸間三等分）</option>
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="setting-western-orb" className="field-label">
              行星相位容許度（Orb）
            </label>
            <select
              id="setting-western-orb"
              className="field-select"
              value={settings.western.orbPreset}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  western: {
                    ...settings.western,
                    orbPreset: e.target.value as WesternOrbPreset,
                  },
                })
              }
            >
              <option value="standard">標準容許度（合／對 8°、三／四 7°、六 5°）</option>
              <option value="tight">嚴謹容許度（聚焦緊密核心相位）</option>
              <option value="wide">寬鬆容許度（保留較廣相位共振）</option>
            </select>
          </div>
        </section>
      </div>

      {/* Saved Profiles & JSON Backup */}
      <section className="folio-panel settings-card">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div>
            <div className="eyebrow">星籍備份與人物檔案管理</div>
            <h2 className="font-serif-zh" style={{ margin: '4px 0 0', fontSize: 18 }}>
              已儲存的星籍人物（{profiles.length}）
            </h2>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="btn btn-sm" onClick={onOpenNewProfileCeremony}>
              <Plus size={14} /> 新增人物
            </button>
            <button
              type="button"
              id="export-archive-btn"
              className="btn btn-sm"
              onClick={() => {
                onExportJson();
                setStatusMessage('已下載完整星籍 JSON 備份檔（包含人物、合盤、星空座標、人生事件與觀測日誌）。');
              }}
            >
              <Download size={14} /> 匯出 JSON 備份
            </button>
            <button
              type="button"
              id="import-archive-btn"
              className="btn btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} /> 匯入 JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
          </div>
        </div>

        <div className="inspector-list">
          {profiles.map((p) => {
            const isActive = p.id === activeProfileId;
            return (
              <div
                key={p.id}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '11px 14px',
                  borderRadius: 'var(--radius-sm)',
                  border: `1px solid ${isActive ? 'var(--brass-hairline-strong)' : 'var(--brass-hairline)'}`,
                  background: isActive ? 'rgba(223, 196, 141, 0.09)' : 'rgba(8, 13, 25, 0.55)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                  <span
                    className="profile-avatar-dot"
                    style={{ width: 28, height: 28, fontSize: 12, background: p.avatarTint }}
                  >
                    {p.name.slice(0, 1)}
                  </span>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong className="font-serif-zh" style={{ fontSize: 15 }}>
                        {p.name}
                      </strong>
                      {isActive && <span className="tag">目前觀測中</span>}
                      {p.relationTag && <span className="tag tag-muted">{p.relationTag}</span>}
                    </div>
                    <div className="font-mono-num" style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                      {p.birthDate} {p.timeUnknown ? '時間不明' : p.birthTime} · {p.birthPlace.name}（
                      {p.birthPlace.timezone}）
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  {!isActive && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onSelectProfile(p.id)}
                    >
                      切換觀測
                    </button>
                  )}
                  {profiles.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => onDeleteProfile(p.id)}
                      aria-label={`刪除 ${p.name}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <hr className="hairline-divider" />

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
            需要清空此瀏覽器的本機快取檔案？（不會影響已同步至雲端帳號的資料）
          </span>
          {!confirmClearLocal ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm btn-danger"
              onClick={() => setConfirmClearLocal(true)}
            >
              <Trash2 size={13} /> 清除本機資料
            </button>
          ) : (
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => {
                  onClearLocalData();
                  setConfirmClearLocal(false);
                }}
              >
                確認清除並回到開場
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setConfirmClearLocal(false)}
              >
                取消
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
