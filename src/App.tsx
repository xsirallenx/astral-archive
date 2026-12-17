import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Eye,
  GitCompare,
  GraduationCap,
  Layers,
  Menu,
  Moon,
  Palette,
  Plus,
  Settings,
  Sparkles,
  Sun,
  Users,
  Clock,
  X,
} from 'lucide-react';
import { ArmillarySphere } from './components/ArmillarySphere';
import { DesignSystemView } from './components/DesignSystemView';
import { GlossaryDrawer, GlossaryView } from './components/GlossaryView';
import { InspectorPanel, type InspectionTarget } from './components/InspectorPanel';
import { OnboardingCeremony } from './components/OnboardingCeremony';
import { SettingsView } from './components/SettingsView';
import { StarfieldCanvas } from './components/StarfieldCanvas';
import { WesternChart } from './components/WesternChart';
import { ZiWeiChart } from './components/ZiWeiChart';
import { formatCoordinates } from './engines/timezone';
import {
  computeCurrentSky,
  computeWesternChart,
  type ChartAspect,
  type HouseCusp,
  type PlanetId,
  type PlanetPosition,
  type ZodiacSignInfo,
} from './engines/western';
import {
  computeZiWeiChart,
  getSanFangSiZhengIndices,
  type ZiWeiPalaceData,
  type ZiWeiStarData,
} from './engines/ziwei';
import { archiveStorage } from './storage/archiveStorage';
import type {
  ActiveRoom,
  BirthProfile,
  CalculationSettings,
  ChartViewMode,
  ReadingDensity,
} from './types/archive';

const UPCOMING_ROOMS: Record<
  Exclude<ActiveRoom, 'chart' | 'glossary' | 'design-system' | 'settings'>,
  { title: string; subtitle: string; summary: string; highlights: string[] }
> = {
  today: {
    title: '今日天象 · Daily Observatory',
    subtitle: '每日流日、行運相位與個人反思手札',
    summary: '確認第一階段視覺美學與排盤核心後，將以本系統真實星曆與紫微流日為基礎，打造每日首頁與任意日期切換。',
    highlights: ['當日行星黃經、月相與逆行視覺提示', '西洋行運 × 本命盤相位對照', '紫微流日宮位與四化連動'],
  },
  roster: {
    title: '群星名冊 · Star Archive',
    subtitle: '人物收藏卡片與互動式星系關係網',
    summary: '長久收藏家人、朋友、伴侶與重要夥伴的命盤檔案，支援卡片視圖與可自由拖曳排列的星空模式（Constellation）。',
    highlights: ['自訂關係標籤與私密備註', '一般卡片模式 / 星空星群模式切換', '點選任意兩顆星辰即刻進入雙星交會'],
  },
  synastry: {
    title: '雙星交會 · Synastry',
    subtitle: '東西方各自獨立理論的雙人合盤探索',
    summary: '從群星名冊任選兩位人物進行旋轉交會動畫，分別以西占雙輪比較盤／中點盤與紫微宮位四化規則探索七大關係面向。',
    highlights: ['不以單一契合度分數簡化關係', '西占雙輪比較盤、宮位落入與相位矩陣', '情感、吸引、溝通、友誼、共事、長期、摩擦主題切換'],
  },
  timeline: {
    title: '人生長廊 · Life Corridor',
    subtitle: '以星辰為索引的過去、現在與未來紀事軸',
    summary: '拖曳時間軸同步檢視紫微大限、流年與西占重要週期，並在人生關鍵日期留下事件紀錄、心情與私人備註。',
    highlights: ['紫微大限 × 西占土星回歸／行運時間軸', '自訂人生事件與命理觀察日記對照', '支援已收藏合盤的獨立關係時間軸'],
  },
  convergence: {
    title: '東西方交會 · East Meets West',
    subtitle: '同一人生主題下的雙重視角並陳',
    summary: '針對自我、感情、財富、事業、家庭、人際、精神世界與轉折八大主題，並列呈現紫微與西占各自的觀察切角與差異。',
    highlights: ['不強行一對一對應兩套系統', '並陳共同關注點與理論視角差異', '提供引導式自我思考問題'],
  },
  codex: {
    title: '星曜圖鑑 · Celestial Codex',
    subtitle: '具備收藏感的東西方命理知識館',
    summary: '系統化收錄紫微十四主星、輔煞四化十二宮與西占行星、星座、宮位、相位圖鑑，並與命盤中的點擊互動雙向連結。',
    highlights: ['每個星曜與星座專屬符號與色彩檔案', '命盤點選即刻跳轉對應圖鑑條目', '純本機結構化知識庫，零 AI 額度消耗'],
  },
};

export function App() {
  const [profiles, setProfiles] = useState<BirthProfile[]>(() => archiveStorage.loadProfiles());
  const [activeProfileId, setActiveProfileId] = useState<string | null>(() => {
    const stored = archiveStorage.loadActiveProfileId();
    const list = archiveStorage.loadProfiles();
    if (stored && list.some((p) => p.id === stored)) return stored;
    return list[0]?.id ?? null;
  });
  const [settings, setSettings] = useState<CalculationSettings>(() => archiveStorage.loadSettings());

  const [showCeremony, setShowCeremony] = useState<boolean>(() => profiles.length === 0);
  const [activeRoom, setActiveRoom] = useState<ActiveRoom>('chart');
  const [chartMode, setChartMode] = useState<ChartViewMode>('split');
  const [density, setDensity] = useState<ReadingDensity>('complete');
  const [horoscopeYear, setHoroscopeYear] = useState<number>(() => new Date().getFullYear());
  const [stargazing, setStargazing] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Glossary slide-over drawer state
  const [glossaryDrawerOpen, setGlossaryDrawerOpen] = useState(false);
  const [glossaryTermId, setGlossaryTermId] = useState<string | null>(null);

  // Interactive selection states
  const [inspection, setInspection] = useState<InspectionTarget | null>(null);
  const [selectedZiWeiPalaceIdx, setSelectedZiWeiPalaceIdx] = useState<number | null>(null);
  const [selectedZiWeiStarName, setSelectedZiWeiStarName] = useState<string | null>(null);
  const [selectedWesternPlanetId, setSelectedWesternPlanetId] = useState<PlanetId | null>(null);
  const [selectedWesternAspectId, setSelectedWesternAspectId] = useState<string | null>(null);
  const [selectedWesternHouseNum, setSelectedWesternHouseNum] = useState<number | null>(null);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? profiles[0] ?? null,
    [profiles, activeProfileId]
  );

  const currentSky = useMemo(() => computeCurrentSky(new Date()), []);

  const horoscopeDate = useMemo(() => {
    const now = new Date();
    return new Date(horoscopeYear, now.getMonth(), now.getDate());
  }, [horoscopeYear]);

  const ziweiChart = useMemo(() => {
    if (!activeProfile) return null;
    return computeZiWeiChart(activeProfile, settings.ziwei, horoscopeDate);
  }, [activeProfile, settings.ziwei, horoscopeDate]);

  const westernChart = useMemo(() => {
    if (!activeProfile) return null;
    return computeWesternChart(activeProfile, settings.western);
  }, [activeProfile, settings.western]);

  // Reset viewport scroll cleanly when switching rooms
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeRoom]);

  // Set default inspection target to Soul Palace when switching profile
  useEffect(() => {
    if (!ziweiChart) return;
    const soul = ziweiChart.palaces[ziweiChart.soulPalaceIndex];
    if (soul) {
      const sf = getSanFangSiZhengIndices(soul.index);
      const sfPalaces = sf.all.map((i) => ziweiChart.palaces[i]).filter(Boolean);
      setSelectedZiWeiPalaceIdx(soul.index);
      setSelectedZiWeiStarName(null);
      setSelectedWesternPlanetId(null);
      setSelectedWesternAspectId(null);
      setSelectedWesternHouseNum(null);
      setInspection({ kind: 'ziwei-palace', palace: soul, sanFangPalaces: sfPalaces });
    }
  }, [activeProfile?.id, settings.ziwei.algorithm]);

  const handleOpenGlossaryTerm = (termId: string) => {
    setGlossaryTermId(termId);
    setGlossaryDrawerOpen(true);
  };

  const handleCeremonyComplete = (newProfile: BirthProfile) => {
    const exists = profiles.some((p) => p.id === newProfile.id);
    const updated = exists ? profiles : [...profiles, newProfile];
    setProfiles(updated);
    setActiveProfileId(newProfile.id);
    archiveStorage.saveProfiles(updated);
    archiveStorage.saveActiveProfileId(newProfile.id);
    setShowCeremony(false);
    setActiveRoom('chart');
  };

  const handleUpdateSettings = (next: CalculationSettings) => {
    setSettings(next);
    archiveStorage.saveSettings(next);
  };

  const handleSelectProfile = (id: string) => {
    setActiveProfileId(id);
    archiveStorage.saveActiveProfileId(id);
    setActiveRoom('chart');
  };

  const handleDeleteProfile = (id: string) => {
    const next = profiles.filter((p) => p.id !== id);
    setProfiles(next);
    archiveStorage.saveProfiles(next);
    if (activeProfileId === id) {
      const fallback = next[0]?.id ?? null;
      setActiveProfileId(fallback);
      archiveStorage.saveActiveProfileId(fallback);
    }
  };

  const handleExportJson = () => {
    const json = archiveStorage.exportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `astral-archive-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (raw: string) => {
    const imported = archiveStorage.importJson(raw);
    setProfiles(imported.profiles);
    setActiveProfileId(imported.activeProfileId);
    setSettings(imported.settings);
    if (imported.profiles.length > 0) {
      setShowCeremony(false);
    }
  };

  // Selection callbacks syncing charts <-> inspector
  const handleSelectZiWeiPalace = (palace: ZiWeiPalaceData, sanFangPalaces: ZiWeiPalaceData[]) => {
    setSelectedZiWeiPalaceIdx(palace.index);
    setSelectedZiWeiStarName(null);
    setSelectedWesternPlanetId(null);
    setSelectedWesternAspectId(null);
    setSelectedWesternHouseNum(null);
    setInspection({ kind: 'ziwei-palace', palace, sanFangPalaces });
  };

  const handleSelectZiWeiStar = (star: ZiWeiStarData, palace: ZiWeiPalaceData) => {
    setSelectedZiWeiPalaceIdx(palace.index);
    setSelectedZiWeiStarName(star.name);
    setSelectedWesternPlanetId(null);
    setSelectedWesternAspectId(null);
    setSelectedWesternHouseNum(null);
    setInspection({ kind: 'ziwei-star', star, palace });
  };

  const handleSelectZiWeiMutagen = (
    mutagen: '祿' | '權' | '科' | '忌',
    starName: string,
    palace: ZiWeiPalaceData
  ) => {
    setSelectedZiWeiPalaceIdx(palace.index);
    setSelectedZiWeiStarName(starName);
    setInspection({ kind: 'ziwei-mutagen', mutagen, starName, palace });
  };

  const handleSelectWesternPlanet = (planet: PlanetPosition, relatedAspects: ChartAspect[]) => {
    setSelectedWesternPlanetId(planet.id);
    setSelectedWesternAspectId(null);
    setSelectedWesternHouseNum(planet.house);
    setInspection({ kind: 'western-planet', planet, aspects: relatedAspects });
  };

  const handleSelectWesternHouse = (house: HouseCusp, planetsInHouse: PlanetPosition[]) => {
    setSelectedWesternHouseNum(house.house);
    setSelectedWesternPlanetId(null);
    setSelectedWesternAspectId(null);
    setInspection({ kind: 'western-house', house, planetsInHouse });
  };

  const handleSelectWesternAspect = (aspect: ChartAspect) => {
    setSelectedWesternAspectId(aspect.id);
    setSelectedWesternPlanetId(null);
    setInspection({ kind: 'western-aspect', aspect });
  };

  const handleSelectWesternSign = (sign: ZodiacSignInfo, planetsInSign: PlanetPosition[]) => {
    setSelectedWesternPlanetId(null);
    setSelectedWesternAspectId(null);
    setSelectedWesternHouseNum(null);
    setInspection({ kind: 'western-sign', sign, planetsInSign });
  };

  if (showCeremony || !activeProfile) {
    return (
      <>
        <StarfieldCanvas />
        <OnboardingCeremony
          existingProfiles={profiles}
          onComplete={handleCeremonyComplete}
          onCancel={profiles.length > 0 ? () => setShowCeremony(false) : undefined}
        />
      </>
    );
  }

  return (
    <>
      <StarfieldCanvas stargazingMode={stargazing} />

      {/* Slide-over Glossary Quick Reference Drawer */}
      <GlossaryDrawer
        open={glossaryDrawerOpen}
        termId={glossaryTermId}
        onClose={() => setGlossaryDrawerOpen(false)}
        onOpenFullRoom={() => setActiveRoom('glossary')}
      />

      {/* Centered floating Armillary Sphere during Stargazing Mode */}
      {stargazing && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 4,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <ArmillarySphere />
          <div style={{ textAlign: 'center', marginTop: -8 }}>
            <div className="eyebrow">STARGAZING MODE · 觀星靜謐模式</div>
            <div className="font-serif-zh" style={{ color: 'var(--gold-bright)', marginTop: 4, letterSpacing: '0.14em' }}>
              今日天象 · ☉ {currentSky.sunSign.name} {currentSky.sunDegree} · {currentSky.moonPhaseName}
            </div>
          </div>
        </div>
      )}

      {stargazing && (
        <div className="stargaze-exit-pill">
          <span>正在靜觀星空</span>
          <button
            type="button"
            id="exit-stargazing-btn"
            className="btn btn-sm"
            onClick={() => setStargazing(false)}
          >
            返回命盤介面
          </button>
        </div>
      )}

      <div className={`observatory-shell ${stargazing ? 'is-stargazing' : ''}`}>
        {/* Top Observatory Bar */}
        <header className="observatory-topbar observatory-chrome">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-ghost btn-sm mobile-menu-btn"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="切換側邊導覽"
            >
              {mobileNavOpen ? <X size={17} /> : <Menu size={17} />}
            </button>

            <button
              type="button"
              className="brand-mark"
              onClick={() => setActiveRoom('chart')}
            >
              <Compass size={20} color="var(--gold-champagne)" strokeWidth={1.5} />
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.15 }}>
                <span className="brand-mark-title">星籍</span>
                <span className="brand-mark-en">Astral Archive</span>
              </div>
            </button>

            {/* Live Astronomical Sky Ticker */}
            <div className="sky-ticker" title="依真實星曆即時運算之此刻天象">
              <span className="sky-ticker-item">
                <Sun size={12} color="var(--gold-champagne)" />
                <span>
                  太陽 {currentSky.sunSign.name}{' '}
                  <span className="font-mono-num">{currentSky.sunDegree}</span>
                </span>
              </span>
              <span className="sky-ticker-dot" />
              <span className="sky-ticker-item">
                <Moon size={12} color="var(--gold-champagne)" />
                <span>
                  {currentSky.moonPhaseName.split('·')[0].trim()}（{currentSky.moonIllumination}%）
                </span>
              </span>
              {currentSky.retrogradePlanets.length > 0 && (
                <>
                  <span className="sky-ticker-dot" />
                  <span className="sky-ticker-item" style={{ color: '#dfa69c' }}>
                    ℞ 逆行：{currentSky.retrogradePlanets.map((r) => r.name).join('・')}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              id="open-glossary-drawer-btn"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setGlossaryTermId(null);
                setGlossaryDrawerOpen(true);
              }}
              title="隨時查詢飛入、自化、三方四正、容許度等名詞解釋"
            >
              <GraduationCap size={15} color="var(--gold-champagne)" />
              <span>小學堂</span>
            </button>

            <button
              type="button"
              id="enter-stargazing-btn"
              className="btn btn-ghost btn-sm"
              onClick={() => setStargazing(true)}
              title="隱藏介面，純粹欣賞天球與星空"
            >
              <Eye size={14} />
              <span>觀星模式</span>
            </button>

            <button
              type="button"
              id="open-ceremony-btn"
              className="btn btn-sm"
              onClick={() => setShowCeremony(true)}
              title="重溫開場天球儀式或建立新人物"
            >
              <Plus size={13} />
              <span>新建星籍</span>
            </button>

            <button
              type="button"
              className="profile-pill"
              onClick={() => setActiveRoom('settings')}
              title="切換人物或檢視排盤設定"
            >
              <span
                className="profile-avatar-dot"
                style={{ background: activeProfile.avatarTint }}
              >
                {activeProfile.name.slice(0, 1)}
              </span>
              <span>{activeProfile.name}</span>
            </button>
          </div>
        </header>

        {/* Body Layout */}
        <div className="observatory-body observatory-chrome">
          {/* Sidebar Navigation */}
          <nav
            className={`observatory-sidebar ${mobileNavOpen ? 'is-open' : ''}`}
            aria-label="星籍導覽"
          >
            <div>
              <div className="nav-section-title">PHASE 01 · 核心原型</div>
              <div className="nav-list">
                <button
                  type="button"
                  id="nav-chart"
                  className={`nav-item ${activeRoom === 'chart' ? 'is-active' : ''}`}
                  onClick={() => {
                    setActiveRoom('chart');
                    setMobileNavOpen(false);
                  }}
                >
                  <span className="nav-item-main">
                    <Compass size={15} /> 個人命盤
                  </span>
                </button>
                <button
                  type="button"
                  id="nav-glossary"
                  className={`nav-item ${activeRoom === 'glossary' ? 'is-active' : ''}`}
                  onClick={() => {
                    setActiveRoom('glossary');
                    setMobileNavOpen(false);
                  }}
                >
                  <span className="nav-item-main">
                    <GraduationCap size={15} /> 星象小學堂
                  </span>
                </button>
                <button
                  type="button"
                  id="nav-design-system"
                  className={`nav-item ${activeRoom === 'design-system' ? 'is-active' : ''}`}
                  onClick={() => {
                    setActiveRoom('design-system');
                    setMobileNavOpen(false);
                  }}
                >
                  <span className="nav-item-main">
                    <Palette size={15} /> 視覺規範
                  </span>
                </button>
                <button
                  type="button"
                  id="nav-settings"
                  className={`nav-item ${activeRoom === 'settings' ? 'is-active' : ''}`}
                  onClick={() => {
                    setActiveRoom('settings');
                    setMobileNavOpen(false);
                  }}
                >
                  <span className="nav-item-main">
                    <Settings size={15} /> 排盤與檔案
                  </span>
                </button>
              </div>
            </div>

            <hr className="hairline-divider" />

            <div>
              <div className="nav-section-title">PHASE 02 · 擴展展廳</div>
              <div className="nav-list">
                {(
                  [
                    ['today', '今日天象', Sun],
                    ['roster', '群星名冊', Users],
                    ['synastry', '雙星交會', GitCompare],
                    ['timeline', '人生長廊', Clock],
                    ['convergence', '東西方交會', Layers],
                    ['codex', '星曜圖鑑', BookOpen],
                  ] as const
                ).map(([room, label, Icon]) => (
                  <button
                    key={room}
                    type="button"
                    className={`nav-item is-upcoming ${activeRoom === room ? 'is-active' : ''}`}
                    onClick={() => {
                      setActiveRoom(room);
                      setMobileNavOpen(false);
                    }}
                  >
                    <span className="nav-item-main">
                      <Icon size={15} /> {label}
                    </span>
                    <span className="nav-phase-pill">P2</span>
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginTop: 'auto', paddingTop: 12 }}>
              <div
                style={{
                  padding: '10px 11px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--brass-hairline)',
                  background: 'rgba(11, 17, 31, 0.55)',
                  fontSize: 11,
                  color: 'var(--ink-muted)',
                  lineHeight: 1.65,
                }}
              >
                <div style={{ color: 'var(--gold-champagne)', marginBottom: 3 }}>
                  零 AI 額度純運算模式
                </div>
                紫微由 <code>iztro</code> 曆法引擎運算，西占由 <code>astronomy-engine</code> 即時解算。
              </div>
            </div>
          </nav>

          {/* Main Workspace Area */}
          <main className="observatory-main">
            {activeRoom === 'chart' && ziweiChart && westernChart && (
              <div className="animate-enter">
                {/* Workspace Header */}
                <div className="workspace-header">
                  <div className="workspace-subject">
                    <div className="eyebrow">PERSONAL OBSERVATORY · 個人雙重命盤</div>
                    <div className="workspace-title-row">
                      <h1 className="workspace-h1">{activeProfile.name} 的本命星籍</h1>
                      <span className="tag font-mono-num">
                        {activeProfile.birthDate}{' '}
                        {activeProfile.timeUnknown ? '時辰不明' : activeProfile.birthTime}
                      </span>
                    </div>
                    <div className="workspace-meta">
                      <span>
                        出生地：{activeProfile.birthPlace.name}（
                        {formatCoordinates(
                          activeProfile.birthPlace.lat,
                          activeProfile.birthPlace.lng
                        )}
                        ）
                      </span>
                      <span>·</span>
                      <span className="font-mono-num">
                        {westernChart.instant.offsetLabel}
                        {westernChart.instant.isDstActive ? ' 歷史夏令時間' : ''}
                      </span>
                    </div>
                  </div>

                  {/* View Mode & Reading Density Controls */}
                  <div className="workspace-controls">
                    <div className="segmented" role="group" aria-label="命盤視圖切換">
                      <button
                        type="button"
                        id="view-mode-ziwei"
                        className={`segmented-btn ${chartMode === 'ziwei' ? 'is-active' : ''}`}
                        onClick={() => setChartMode('ziwei')}
                      >
                        紫微斗數
                      </button>
                      <button
                        type="button"
                        id="view-mode-western"
                        className={`segmented-btn ${chartMode === 'western' ? 'is-active' : ''}`}
                        onClick={() => setChartMode('western')}
                      >
                        西洋占星
                      </button>
                      <button
                        type="button"
                        id="view-mode-split"
                        className={`segmented-btn ${chartMode === 'split' ? 'is-active' : ''}`}
                        onClick={() => setChartMode('split')}
                      >
                        東西並排
                      </button>
                    </div>

                    <div className="segmented" role="group" aria-label="命盤閱讀模式">
                      <button
                        type="button"
                        id="density-simple"
                        className={`segmented-btn ${density === 'simple' ? 'is-active' : ''}`}
                        onClick={() => setDensity('simple')}
                      >
                        簡易模式
                      </button>
                      <button
                        type="button"
                        id="density-complete"
                        className={`segmented-btn ${density === 'complete' ? 'is-active' : ''}`}
                        onClick={() => setDensity('complete')}
                      >
                        完整模式
                      </button>
                      <button
                        type="button"
                        id="density-explore"
                        className={`segmented-btn ${density === 'explore' ? 'is-active' : ''}`}
                        onClick={() => setDensity('explore')}
                      >
                        探索模式
                      </button>
                    </div>
                  </div>
                </div>

                {/* Transparent School & Calculation Declaration Bar */}
                <div className="rule-strip">
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px' }}>
                    <span>
                      <strong style={{ color: 'var(--gold-champagne)', fontWeight: 500 }}>紫微規則：</strong>
                      {ziweiChart.ruleSummary}
                    </span>
                    <span>
                      <strong style={{ color: 'var(--gold-champagne)', fontWeight: 500 }}>西占規則：</strong>
                      {westernChart.ruleSummary}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setActiveRoom('settings')}
                  >
                    調整流派與宮位制 →
                  </button>
                </div>

                {/* Chart Stage + Archival Inspector */}
                {chartMode === 'split' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                    <div className="split-charts-row">
                      <ZiWeiChart
                        chart={ziweiChart}
                        density={density}
                        horoscopeYear={horoscopeYear}
                        onHoroscopeYearChange={setHoroscopeYear}
                        selectedPalaceIndex={selectedZiWeiPalaceIdx}
                        selectedStarName={selectedZiWeiStarName}
                        onSelectPalace={handleSelectZiWeiPalace}
                        onSelectStar={handleSelectZiWeiStar}
                        onSelectMutagen={handleSelectZiWeiMutagen}
                        onOpenGlossaryTerm={handleOpenGlossaryTerm}
                      />
                      <WesternChart
                        chart={westernChart}
                        density={density}
                        selectedPlanetId={selectedWesternPlanetId}
                        selectedAspectId={selectedWesternAspectId}
                        selectedHouseNum={selectedWesternHouseNum}
                        onSelectPlanet={handleSelectWesternPlanet}
                        onSelectHouse={handleSelectWesternHouse}
                        onSelectAspect={handleSelectWesternAspect}
                        onSelectSign={handleSelectWesternSign}
                        onOpenGlossaryTerm={handleOpenGlossaryTerm}
                      />
                    </div>
                    <InspectorPanel
                      target={inspection}
                      onSelectZiWeiStar={handleSelectZiWeiStar}
                      onSelectWesternAspect={handleSelectWesternAspect}
                      onSelectWesternPlanet={(p) =>
                        handleSelectWesternPlanet(
                          p,
                          westernChart.aspects.filter((a) => a.planetA === p.id || a.planetB === p.id)
                        )
                      }
                      onOpenGlossaryTerm={handleOpenGlossaryTerm}
                    />
                  </div>
                ) : (
                  <div className="workspace-grid">
                    <div>
                      {chartMode === 'ziwei' ? (
                        <ZiWeiChart
                          chart={ziweiChart}
                          density={density}
                          horoscopeYear={horoscopeYear}
                          onHoroscopeYearChange={setHoroscopeYear}
                          selectedPalaceIndex={selectedZiWeiPalaceIdx}
                          selectedStarName={selectedZiWeiStarName}
                          onSelectPalace={handleSelectZiWeiPalace}
                          onSelectStar={handleSelectZiWeiStar}
                          onSelectMutagen={handleSelectZiWeiMutagen}
                          onOpenGlossaryTerm={handleOpenGlossaryTerm}
                        />
                      ) : (
                        <WesternChart
                          chart={westernChart}
                          density={density}
                          selectedPlanetId={selectedWesternPlanetId}
                          selectedAspectId={selectedWesternAspectId}
                          selectedHouseNum={selectedWesternHouseNum}
                          onSelectPlanet={handleSelectWesternPlanet}
                          onSelectHouse={handleSelectWesternHouse}
                          onSelectAspect={handleSelectWesternAspect}
                          onSelectSign={handleSelectWesternSign}
                          onOpenGlossaryTerm={handleOpenGlossaryTerm}
                        />
                      )}
                    </div>
                    <InspectorPanel
                      target={inspection}
                      onSelectZiWeiStar={handleSelectZiWeiStar}
                      onSelectWesternAspect={handleSelectWesternAspect}
                      onSelectWesternPlanet={(p) =>
                        handleSelectWesternPlanet(
                          p,
                          westernChart.aspects.filter((a) => a.planetA === p.id || a.planetB === p.id)
                        )
                      }
                      onOpenGlossaryTerm={handleOpenGlossaryTerm}
                    />
                  </div>
                )}
              </div>
            )}

            {activeRoom === 'glossary' && <GlossaryView initialTermId={glossaryTermId} />}

            {activeRoom === 'design-system' && <DesignSystemView />}

            {activeRoom === 'settings' && (
              <SettingsView
                settings={settings}
                profiles={profiles}
                activeProfileId={activeProfile.id}
                onUpdateSettings={handleUpdateSettings}
                onSelectProfile={handleSelectProfile}
                onDeleteProfile={handleDeleteProfile}
                onOpenNewProfileCeremony={() => setShowCeremony(true)}
                onExportJson={handleExportJson}
                onImportJson={handleImportJson}
              />
            )}

            {activeRoom !== 'chart' &&
              activeRoom !== 'glossary' &&
              activeRoom !== 'design-system' &&
              activeRoom !== 'settings' && (
                <section className="folio-panel folio-fiducial upcoming-preview animate-enter">
                  <div className="eyebrow">PHASE 02 ROADMAP · 展廳預留</div>
                  <h1 className="workspace-h1">{UPCOMING_ROOMS[activeRoom].title}</h1>
                  <p style={{ margin: 0, color: 'var(--gold-champagne)', fontSize: 14 }}>
                    {UPCOMING_ROOMS[activeRoom].subtitle}
                  </p>
                  <hr className="hairline-divider" />
                  <p style={{ margin: 0, color: 'var(--ink-secondary)', lineHeight: 1.85 }}>
                    {UPCOMING_ROOMS[activeRoom].summary}
                  </p>
                  <ul
                    style={{
                      margin: '4px 0 8px',
                      paddingLeft: 18,
                      color: 'var(--ink-ivory)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    {UPCOMING_ROOMS[activeRoom].highlights.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                  <div>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setActiveRoom('chart')}
                    >
                      <Sparkles size={14} /> 回到個人雙重命盤
                    </button>
                  </div>
                </section>
              )}
          </main>
        </div>
      </div>
    </>
  );
}

export default App;
