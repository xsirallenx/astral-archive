import { useRef, useState } from 'react';
import { Download, Plus, Trash2, Upload, CheckCircle2, Database } from 'lucide-react';
import type {
  BirthProfile,
  CalculationSettings,
  WesternHouseSystem,
  WesternOrbPreset,
  ZiWeiAlgorithm,
  ZiWeiDayDivide,
  ZiWeiYearDivide,
} from '../types/archive';

interface SettingsViewProps {
  settings: CalculationSettings;
  profiles: BirthProfile[];
  activeProfileId: string | null;
  onUpdateSettings: (next: CalculationSettings) => void;
  onSelectProfile: (id: string) => void;
  onDeleteProfile: (id: string) => void;
  onOpenNewProfileCeremony: () => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => void;
}

export function SettingsView({
  settings,
  profiles,
  activeProfileId,
  onUpdateSettings,
  onSelectProfile,
  onDeleteProfile,
  onOpenNewProfileCeremony,
  onExportJson,
  onImportJson,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImportJson(String(reader.result ?? ''));
        setStatusMessage('已成功匯入星籍 JSON 備份檔案，所有人物與排盤規則皆已更新。');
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
        <div className="eyebrow">OBSERVATORY CALIBRATION · 排盤流派與檔案管理</div>
        <h1 className="workspace-h1" style={{ marginTop: 4 }}>
          排盤規則與私人檔案庫
        </h1>
        <p style={{ color: 'var(--ink-muted)', margin: '6px 0 0', maxWidth: 740 }}>
          所有命盤運算皆採確定性曆法與星曆演算法。切換下方規則後，個人命盤將即時重新計算並於介面明確標示所採流派與設定。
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

      {/* Calculation Rules Grid */}
      <div className="settings-grid">
        {/* Zi Wei Rules */}
        <section className="folio-panel folio-fiducial settings-card">
          <div className="eyebrow">ZI WEI DOU SHU · 紫微斗數排盤規則</div>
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
              style={{ accentColor: '#DFC48D' }}
            />
            農曆閏月以十五日為界（前十五日歸當月，之後歸下月）
          </label>
        </section>

        {/* Western Rules */}
        <section className="folio-panel folio-fiducial settings-card">
          <div className="eyebrow">WESTERN ASTROLOGY · 西洋占星排盤規則</div>
          <h2 className="font-serif-zh" style={{ margin: 0, fontSize: 18 }}>
            黃道系統、宮位制與容許度
          </h2>

          <div className="field-group">
            <span className="field-label">黃道座標系</span>
            <div
              className="field-input"
              style={{ opacity: 0.85, display: 'flex', justifyContent: 'space-between' }}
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
            <div className="eyebrow">LOCAL ARCHIVE STORAGE · 人物檔案與資料備份</div>
            <h2 className="font-serif-zh" style={{ margin: '4px 0 0', fontSize: 18 }}>
              已儲存的星籍人物（{profiles.length}）
            </h2>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="btn btn-sm" onClick={onOpenNewProfileCeremony}>
              <Plus size={14} /> 新增人物（天球儀式）
            </button>
            <button
              type="button"
              id="export-archive-btn"
              className="btn btn-sm"
              onClick={() => {
                onExportJson();
                setStatusMessage('已下載星籍 JSON 備份檔案，可用於跨裝置匯入或留存。');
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
                    <div className="font-mono-num" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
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

        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
            padding: '11px 13px',
            borderRadius: 'var(--radius-sm)',
            background: 'rgba(6, 10, 20, 0.6)',
            border: '1px solid var(--brass-hairline)',
            fontSize: 12,
            color: 'var(--ink-muted)',
          }}
        >
          <Database size={15} color="var(--brass-antique)" style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            目前採用本機 <code>LocalArchiveStorage</code> 儲存，並已抽象化{' '}
            <code>ArchiveStorageProvider</code> 資料介面；所有私人命盤皆保留於你的瀏覽器端，第二階段可直接無縫銜接
            Supabase Auth 與 PostgreSQL（含 RLS 權限隔離）達成跨裝置雲端同步。
          </span>
        </div>
      </section>
    </div>
  );
}
