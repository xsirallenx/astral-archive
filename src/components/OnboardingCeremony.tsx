import { useMemo, useState } from 'react';
import { Compass, MapPin, Sparkles, Clock, AlertCircle } from 'lucide-react';
import { DEFAULT_BIRTH_PLACE, PRESET_CITIES } from '../data/cities';
import { formatCoordinates, resolveBirthInstant } from '../engines/timezone';
import { SAMPLE_PROFILES } from '../storage/archiveStorage';
import type { BirthPlace, BirthProfile, Gender } from '../types/archive';
import { ArmillarySphere } from './ArmillarySphere';

interface OnboardingCeremonyProps {
  existingProfiles: BirthProfile[];
  onComplete: (profile: BirthProfile) => void;
  onCancel?: () => void;
}

const AVATAR_TINTS = ['#DFC48D', '#8FA7C4', '#C4957D', '#8DB19A', '#B8A2C6'];

export function OnboardingCeremony({
  existingProfiles,
  onComplete,
  onCancel,
}: OnboardingCeremonyProps) {
  const [name, setName] = useState('');
  const [birthDate, setBirthDate] = useState('1996-05-18');
  const [birthTime, setBirthTime] = useState('08:15');
  const [timeUnknown, setTimeUnknown] = useState(false);
  const [gender, setGender] = useState<Gender>('female');
  const [birthPlace, setBirthPlace] = useState<BirthPlace>(DEFAULT_BIRTH_PLACE);
  const [cityQuery, setCityQuery] = useState(`${DEFAULT_BIRTH_PLACE.name}・${DEFAULT_BIRTH_PLACE.country}`);
  const [cityMenuOpen, setCityMenuOpen] = useState(false);
  const [customCoordsOpen, setCustomCoordsOpen] = useState(false);
  const [igniting, setIgniting] = useState(false);

  const filteredCities = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    if (!q) return PRESET_CITIES.slice(0, 14);
    return PRESET_CITIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.region && c.region.toLowerCase().includes(q)) ||
        c.country.toLowerCase().includes(q) ||
        c.timezone.toLowerCase().includes(q)
    ).slice(0, 16);
  }, [cityQuery]);

  const previewInstant = useMemo(() => {
    if (!birthDate) return null;
    return resolveBirthInstant(birthDate, birthTime, birthPlace.timezone, timeUnknown);
  }, [birthDate, birthTime, birthPlace.timezone, timeUnknown]);

  const handleSelectCity = (city: BirthPlace) => {
    setBirthPlace(city);
    setCityQuery(`${city.name}・${city.country}`);
    setCityMenuOpen(false);
  };

  const launchProfile = (profile: BirthProfile) => {
    setIgniting(true);
    window.setTimeout(() => {
      onComplete(profile);
    }, 760);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!birthDate) return;

    const nowIso = new Date().toISOString();
    const profile: BirthProfile = {
      id: `profile-${Date.now()}`,
      name: name.trim() || '觀星者',
      birthDate,
      birthTime: timeUnknown ? '12:00' : birthTime || '12:00',
      timeUnknown,
      gender,
      birthPlace,
      avatarTint: AVATAR_TINTS[existingProfiles.length % AVATAR_TINTS.length],
      relationTag: existingProfiles.length === 0 ? '本人檔案' : '收藏人物',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    launchProfile(profile);
  };

  return (
    <main className={`ceremony-stage ${igniting ? 'is-launching' : ''}`}>
      {/* Left: Ceremonial Armillary Sphere */}
      <section className="ceremony-visual" aria-label="天球儀視覺">
        <ArmillarySphere igniting={igniting} />
        <div className="ceremony-caption">
          <div className="eyebrow">ROYAL OBSERVATORY · PERSONAL ARCHIVE</div>
          <h1 className="ceremony-brand">
            <span className="font-serif-zh">星籍</span>
            <span className="ceremony-brand-en">Astral Archive</span>
          </h1>
          <p className="ceremony-subtitle">東西方命理 × 個人宇宙 × 私人星象檔案館</p>
          <p className="ceremony-desc">
            以真實天文星曆與明確流派曆法，為你展開紫微斗數與西洋占星的雙重觀測台。
            不依賴生成式模型消耗，讓命盤本身成為可長久探索與收藏的星辰手札。
          </p>
        </div>
      </section>

      {/* Right: Archival Birth Ledger Card */}
      <section className="folio-panel folio-fiducial ceremony-ledger" aria-label="建立命盤檔案">
        <div className="ledger-header">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="eyebrow">FOLIO NO. 01 · NATAL ENTRY</span>
            {onCancel && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
                返回天文台
              </button>
            )}
          </div>
          <h2 className="ledger-title">建立你的第一份星籍檔案</h2>
        </div>

        <hr className="hairline-divider" />

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="ledger-grid-2">
            <div className="field-group">
              <label htmlFor="ceremony-name" className="field-label">
                姓名或暱稱
              </label>
              <input
                id="ceremony-name"
                type="text"
                className="field-input"
                placeholder="例如：星語"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="field-group">
              <span className="field-label">
                性別 <span style={{ fontSize: 11, color: 'var(--ink-muted)' }}>紫微大限順逆用</span>
              </span>
              <div className="segmented" style={{ width: '100%' }}>
                <button
                  type="button"
                  id="gender-female"
                  className={`segmented-btn ${gender === 'female' ? 'is-active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setGender('female')}
                >
                  女（坤造）
                </button>
                <button
                  type="button"
                  id="gender-male"
                  className={`segmented-btn ${gender === 'male' ? 'is-active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setGender('male')}
                >
                  男（乾造）
                </button>
              </div>
            </div>
          </div>

          <div className="ledger-grid-2">
            <div className="field-group">
              <label htmlFor="ceremony-date" className="field-label">
                陽曆出生日期
              </label>
              <input
                id="ceremony-date"
                type="date"
                required
                min="1900-01-01"
                max="2099-12-31"
                className="field-input font-mono-num"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="ceremony-time" className="field-label">
                <span>出生時間（當地）</span>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    cursor: 'pointer',
                    color: 'var(--gold-champagne)',
                    fontSize: 11,
                  }}
                >
                  <input
                    id="ceremony-time-unknown"
                    type="checkbox"
                    checked={timeUnknown}
                    onChange={(e) => setTimeUnknown(e.target.checked)}
                    style={{ accentColor: '#DFC48D' }}
                  />
                  時間不明
                </label>
              </label>
              <input
                id="ceremony-time"
                type="time"
                className="field-input font-mono-num"
                value={birthTime}
                disabled={timeUnknown}
                onChange={(e) => setBirthTime(e.target.value)}
              />
            </div>
          </div>

          {timeUnknown && (
            <div className="ceremony-notice" role="status">
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  出生時間不明時：系統仍可精確計算西洋占星的行星黃經與主要相位，但
                  <strong>上升點、天頂、後天十二宮位</strong>以及
                  <strong>紫微斗數十二宮排列、身宮與生時星曜</strong>將明確標示為無法準確計算。
                </span>
              </div>
            </div>
          )}

          {/* Birth City Search */}
          <div className="field-group city-dropdown-wrap">
            <label htmlFor="ceremony-city" className="field-label">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <MapPin size={13} color="var(--brass-antique)" /> 出生地點（自動對應經緯度與歷史時區）
              </span>
              <button
                type="button"
                className="btn-ghost"
                style={{
                  border: 'none',
                  fontSize: 11,
                  color: 'var(--brass-antique)',
                  cursor: 'pointer',
                  padding: 0,
                }}
                onClick={() => setCustomCoordsOpen((v) => !v)}
              >
                {customCoordsOpen ? '收合經緯度' : '手動微調座標'}
              </button>
            </label>
            <input
              id="ceremony-city"
              type="text"
              className="field-input"
              placeholder="搜尋城市，例如：台北、高雄、東京、倫敦、紐約..."
              value={cityQuery}
              onFocus={() => setCityMenuOpen(true)}
              onBlur={() => window.setTimeout(() => setCityMenuOpen(false), 160)}
              onChange={(e) => {
                setCityQuery(e.target.value);
                setCityMenuOpen(true);
              }}
            />

            {cityMenuOpen && filteredCities.length > 0 && (
              <div className="city-results" role="listbox">
                {filteredCities.map((c) => (
                  <button
                    key={`${c.country}-${c.name}`}
                    type="button"
                    className="city-option"
                    onMouseDown={() => handleSelectCity(c)}
                  >
                    <span>
                      {c.name}{' '}
                      <span style={{ color: 'var(--ink-muted)', fontSize: 12 }}>
                        {c.region && c.region !== c.name ? `${c.region}, ` : ''}
                        {c.country}
                      </span>
                    </span>
                    <span className="city-option-meta">{c.timezone}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {customCoordsOpen && (
            <div className="ledger-grid-2">
              <div className="field-group">
                <label htmlFor="custom-lat" className="field-label">
                  緯度 Latitude
                </label>
                <input
                  id="custom-lat"
                  type="number"
                  step="0.01"
                  min="-89"
                  max="89"
                  className="field-input font-mono-num"
                  value={birthPlace.lat}
                  onChange={(e) =>
                    setBirthPlace({ ...birthPlace, lat: Number(e.target.value) || 0 })
                  }
                />
              </div>
              <div className="field-group">
                <label htmlFor="custom-lng" className="field-label">
                  經度 Longitude
                </label>
                <input
                  id="custom-lng"
                  type="number"
                  step="0.01"
                  min="-180"
                  max="180"
                  className="field-input font-mono-num"
                  value={birthPlace.lng}
                  onChange={(e) =>
                    setBirthPlace({ ...birthPlace, lng: Number(e.target.value) || 0 })
                  }
                />
              </div>
            </div>
          )}

          {/* Live Ephemeris Calibration Readout */}
          {previewInstant && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: '6px 12px',
                padding: '9px 12px',
                borderRadius: 'var(--radius-sm)',
                background: 'rgba(6, 10, 20, 0.65)',
                border: '1px solid rgba(223, 196, 141, 0.14)',
                fontSize: 11,
                color: 'var(--ink-muted)',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Compass size={12} color="var(--brass-antique)" />
                <span className="font-mono-num">
                  {formatCoordinates(birthPlace.lat, birthPlace.lng)} · {previewInstant.offsetLabel}
                  {previewInstant.isDstActive ? ' (歷史夏令時間)' : ''}
                </span>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--gold-champagne)' }}>
                <Clock size={12} />
                {previewInstant.ziweiShichenLabel}
              </span>
            </div>
          )}

          <button
            id="launch-universe-btn"
            type="submit"
            className="btn btn-ceremony"
            disabled={igniting}
            style={{ width: '100%', marginTop: 4 }}
          >
            <Sparkles size={16} />
            {igniting ? '星軌對齊中…' : '展開我的宇宙'}
          </button>
        </form>

        <hr className="hairline-divider" />

        {/* Quick Sample Profiles for effortless first-run exploration */}
        <div>
          <div style={{ fontSize: 11, color: 'var(--ink-muted)', marginBottom: 8 }}>
            或直接使用天文台範例檔案快速體驗雙盤互動：
          </div>
          <div className="sample-profiles-row">
            {SAMPLE_PROFILES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                className="btn btn-sm"
                onClick={() => launchProfile(sample)}
                disabled={igniting}
              >
                <span
                  className="profile-avatar-dot"
                  style={{ width: 16, height: 16, fontSize: 9, background: sample.avatarTint }}
                >
                  {sample.name.slice(0, 1)}
                </span>
                {sample.name}（{sample.birthDate.slice(0, 4)} {sample.birthPlace.name}）
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
