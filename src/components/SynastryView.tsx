import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Calendar,
  Compass,
  GitCompare,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  ASPECT_KNOWLEDGE,
  WESTERN_HOUSE_KNOWLEDGE,
  WESTERN_PLANET_KNOWLEDGE,
} from '../data/knowledge';
import {
  RELATIONSHIP_THEMES,
  computeSynastry,
  type RelationshipThemeId,
  type SynastryCrossAspect,
} from '../engines/synastry';
import { ZODIAC_SIGNS, norm360, type AspectTypeId, type PlanetPosition } from '../engines/western';
import { formatPalaceTitle } from '../engines/ziwei';
import { SAMPLE_PROFILES } from '../storage/archiveStorage';
import type {
  BirthProfile,
  CalculationSettings,
  SavedSynastry,
} from '../types/archive';
import { TermHint } from './TermHint';

interface SynastryViewProps {
  profiles: BirthProfile[];
  initialProfileAId: string | null;
  initialProfileBId: string | null;
  settings: CalculationSettings;
  savedSynastries: SavedSynastry[];
  onSaveSynastry: (item: SavedSynastry) => void;
  onDeleteSynastry: (id: string) => void;
  onAddProfilesBatch: (items: BirthProfile[]) => void;
  onOpenNewProfileCeremony: () => void;
  onOpenGlossaryTerm: (termId: string) => void;
}

const ASPECT_COLORS: Record<AspectTypeId, string> = {
  conjunction: '#dfc48d',
  sextile: '#89a5bf',
  square: '#c5786c',
  trine: '#88b392',
  opposition: '#d08275',
};

function polarToXY(cx: number, cy: number, r: number, svgAngleDeg: number) {
  const rad = (svgAngleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function SynastryView({
  profiles,
  initialProfileAId,
  initialProfileBId,
  settings,
  savedSynastries,
  onSaveSynastry,
  onDeleteSynastry,
  onAddProfilesBatch,
  onOpenNewProfileCeremony,
  onOpenGlossaryTerm,
}: SynastryViewProps) {
  const [profileAId, setProfileAId] = useState<string>(
    () => initialProfileAId ?? profiles[0]?.id ?? ''
  );
  const [profileBId, setProfileBId] = useState<string>(
    () =>
      initialProfileBId ??
      profiles.find((p) => p.id !== (initialProfileAId ?? profiles[0]?.id))?.id ??
      profiles[0]?.id ??
      ''
  );
  const [systemTab, setSystemTab] = useState<'western' | 'ziwei'>('western');
  const [westernSubTab, setWesternSubTab] = useState<'biwheel' | 'composite' | 'overlays' | 'matrix'>('biwheel');
  const [activeTheme, setActiveTheme] = useState<RelationshipThemeId>('emotion');
  const [transitDate, setTransitDate] = useState<string>(() => todayStr());
  const [converging, setConverging] = useState(false);
  const [selectedAspect, setSelectedAspect] = useState<SynastryCrossAspect | null>(null);

  // Relationship Timeline new event inputs
  const [newEventDate, setNewEventDate] = useState<string>(() => todayStr());
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventNotes, setNewEventNotes] = useState('');

  useEffect(() => {
    if (initialProfileAId) setProfileAId(initialProfileAId);
    if (initialProfileBId) setProfileBId(initialProfileBId);
  }, [initialProfileAId, initialProfileBId]);

  // Ensure B stays valid when profiles change
  useEffect(() => {
    if (profiles.length >= 2 && profileAId === profileBId) {
      const other = profiles.find((p) => p.id !== profileAId);
      if (other) setProfileBId(other.id);
    }
  }, [profiles, profileAId, profileBId]);

  const profileA = profiles.find((p) => p.id === profileAId) ?? profiles[0] ?? null;
  const profileB =
    profiles.find((p) => p.id === profileBId) ??
    profiles.find((p) => p.id !== profileA?.id) ??
    null;

  const synastry = useMemo(() => {
    if (!profileA || !profileB || profileA.id === profileB.id) return null;
    return computeSynastry(profileA, profileB, settings, transitDate);
  }, [profileA, profileB, settings, transitDate]);

  const themeDef = useMemo(
    () => RELATIONSHIP_THEMES.find((t) => t.id === activeTheme) ?? RELATIONSHIP_THEMES[0],
    [activeTheme]
  );

  const themeCrossAspects = useMemo(() => {
    if (!synastry) return [];
    return synastry.crossAspects.filter((a) => {
      if (activeTheme === 'friction') {
        return (
          a.type.harmony === 'hard' ||
          themeDef.westernPlanets.includes(a.planetA.id) ||
          themeDef.westernPlanets.includes(a.planetB.id)
        );
      }
      return (
        themeDef.westernPlanets.includes(a.planetA.id) ||
        themeDef.westernPlanets.includes(a.planetB.id)
      );
    });
  }, [synastry, activeTheme, themeDef]);

  const existingSaved = useMemo(() => {
    if (!profileA || !profileB) return null;
    return (
      savedSynastries.find(
        (s) =>
          (s.profileAId === profileA.id && s.profileBId === profileB.id) ||
          (s.profileAId === profileB.id && s.profileBId === profileA.id)
      ) ?? null
    );
  }, [savedSynastries, profileA, profileB]);

  const triggerConverge = () => {
    setConverging(true);
    setSelectedAspect(null);
    window.setTimeout(() => setConverging(false), 620);
  };

  const handleSavePair = () => {
    if (!profileA || !profileB) return;
    const now = new Date().toISOString();
    onSaveSynastry({
      id: existingSaved?.id ?? `syn-${profileA.id}-${profileB.id}`,
      profileAId: profileA.id,
      profileBId: profileB.id,
      label: existingSaved?.label ?? `${profileA.name} × ${profileB.name}`,
      metDate: existingSaved?.metDate ?? transitDate,
      notes: existingSaved?.notes ?? '',
      events: existingSaved?.events ?? [],
      createdAt: existingSaved?.createdAt ?? now,
      updatedAt: now,
    });
  };

  const handleAddRelationshipEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileA || !profileB || !newEventTitle.trim()) return;
    const now = new Date().toISOString();
    const base: SavedSynastry = existingSaved ?? {
      id: `syn-${profileA.id}-${profileB.id}`,
      profileAId: profileA.id,
      profileBId: profileB.id,
      label: `${profileA.name} × ${profileB.name}`,
      metDate: newEventDate,
      notes: '',
      events: [],
      createdAt: now,
      updatedAt: now,
    };
    const nextEvents = [
      ...base.events,
      {
        id: `rel-ev-${Date.now()}`,
        date: newEventDate,
        title: newEventTitle.trim(),
        notes: newEventNotes.trim() || undefined,
      },
    ].sort((a, b) => b.date.localeCompare(a.date));

    onSaveSynastry({
      ...base,
      events: nextEvents,
      updatedAt: now,
    });
    setNewEventTitle('');
    setNewEventNotes('');
  };

  const handleDeleteRelationshipEvent = (eventId: string) => {
    if (!existingSaved) return;
    onSaveSynastry({
      ...existingSaved,
      events: existingSaved.events.filter((ev) => ev.id !== eventId),
      updatedAt: new Date().toISOString(),
    });
  };

  // Need at least 2 profiles to run synastry
  if (profiles.length < 2) {
    const missingSamples = SAMPLE_PROFILES.filter((s) => !profiles.some((p) => p.id === s.id));
    return (
      <div className="phase2-stack animate-enter">
        <section className="folio-panel folio-fiducial upcoming-preview">
          <div className="eyebrow">SYNASTRY · 雙星交會合盤</div>
          <h1 className="workspace-h1">需要至少兩位人物才能展開雙星交會</h1>
          <p style={{ margin: 0, color: 'var(--ink-secondary)', lineHeight: 1.8 }}>
            雙星交會不限於你本人與他人，只要群星名冊中有兩位以上人物，即可任選 A、B 兩張命盤進行西洋雙輪比較盤、組合中點盤與紫微斗數合盤對照。
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button type="button" className="btn btn-ceremony" onClick={onOpenNewProfileCeremony}>
              <Plus size={15} /> 新增第二位人物
            </button>
            {missingSamples.length > 0 && (
              <button
                type="button"
                className="btn"
                onClick={() => onAddProfilesBatch(missingSamples)}
              >
                <Sparkles size={14} /> 載入範例星友立即體驗合盤
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  // Bi-Wheel / Composite SVG renderer
  const renderBiWheel = () => {
    if (!synastry) return null;
    const cx = 300;
    const cy = 300;
    const rOuter = 274;
    const rZodiacOuter = 262;
    const rZodiacInner = 228;
    const rOuterPlanets = 204; // Person B
    const rInnerPlanets = 166; // Person A
    const rAspectHub = 140;

    const anchorLon = synastry.westernA.ascendant?.longitude ?? 0;
    const lonToAngle = (lon: number) => norm360(180 - (lon - anchorLon));

    const coreA = synastry.westernA.planets.filter((p) => p.id !== 'northNode');
    const coreB = synastry.westernB.planets.filter((p) => p.id !== 'northNode');
    const chords = themeCrossAspects.slice(0, 18);

    return (
      <div className={`synastry-wheel-stage ${converging ? 'is-converging' : ''}`}>
        <svg viewBox="0 0 600 600" className="western-wheel-svg" role="img" aria-label="雙人比較星盤">
          <circle cx={cx} cy={cy} r={rOuter} fill="rgba(7, 11, 22, 0.94)" stroke="rgba(223,196,141,0.48)" strokeWidth="1.2" />
          <circle cx={cx} cy={cy} r={rZodiacInner} fill="none" stroke="rgba(223,196,141,0.38)" strokeWidth="1" />
          <circle cx={cx} cy={cy} r={185} fill="none" stroke="rgba(137,165,191,0.28)" strokeWidth="0.8" strokeDasharray="2 3" />
          <circle cx={cx} cy={cy} r={rAspectHub} fill="rgba(6,10,20,0.85)" stroke="rgba(223,196,141,0.3)" strokeWidth="0.9" />

          {/* 12 Zodiac Sign Dividers & Glyphs */}
          {ZODIAC_SIGNS.map((sign) => {
            const startAng = lonToAngle(sign.index * 30);
            const midAng = lonToAngle(sign.index * 30 + 15);
            const p1 = polarToXY(cx, cy, rZodiacInner, startAng);
            const p2 = polarToXY(cx, cy, rZodiacOuter, startAng);
            const lbl = polarToXY(cx, cy, (rZodiacInner + rZodiacOuter) / 2, midAng);
            return (
              <g key={sign.id}>
                <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="rgba(223,196,141,0.22)" strokeWidth="0.7" />
                <text
                  x={lbl.x}
                  y={lbl.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="rgba(223,196,141,0.78)"
                  fontSize="14.5"
                  className="astro-glyph"
                >
                  {sign.glyph}
                </text>
              </g>
            );
          })}

          {/* Cross-Aspect Chords */}
          {chords.map((asp) => {
            const ptA = polarToXY(cx, cy, rAspectHub, lonToAngle(asp.planetA.longitude));
            const ptB = polarToXY(cx, cy, rAspectHub, lonToAngle(asp.planetB.longitude));
            const isSel = selectedAspect?.id === asp.id;
            return (
              <line
                key={asp.id}
                x1={ptA.x}
                y1={ptA.y}
                x2={ptB.x}
                y2={ptB.y}
                stroke={ASPECT_COLORS[asp.type.id]}
                strokeWidth={isSel ? 2.2 : 1.05}
                strokeOpacity={isSel ? 1 : selectedAspect ? 0.2 : 0.62}
                strokeDasharray={asp.type.id === 'sextile' ? '3 3' : undefined}
                className="wheel-aspect-line"
                onClick={() => setSelectedAspect(asp)}
              />
            );
          })}

          {/* Inner Ring: Person A Planets (Champagne Gold) */}
          {coreA.map((p) => {
            const pt = polarToXY(cx, cy, rInnerPlanets, lonToAngle(p.longitude));
            return (
              <g key={`A-${p.id}`}>
                <circle cx={pt.x} cy={pt.y} r="10.5" fill="rgba(11,17,31,0.92)" stroke="#DFC48D" strokeWidth="0.95" />
                <text
                  x={pt.x}
                  y={pt.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#EFE0BC"
                  fontSize="11.5"
                  className="astro-glyph"
                >
                  {p.glyph}
                </text>
              </g>
            );
          })}

          {/* Outer Ring: Person B Planets (Celestial Slate Blue) */}
          {coreB.map((p) => {
            const pt = polarToXY(cx, cy, rOuterPlanets, lonToAngle(p.longitude));
            return (
              <g key={`B-${p.id}`}>
                <circle cx={pt.x} cy={pt.y} r="10.5" fill="rgba(11,17,31,0.92)" stroke="#89A5BF" strokeWidth="0.95" />
                <text
                  x={pt.x}
                  y={pt.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#B7D2EC"
                  fontSize="11.5"
                  className="astro-glyph"
                >
                  {p.glyph}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  };

  const renderCompositeWheel = () => {
    if (!synastry) return null;
    const cx = 300;
    const cy = 300;
    const rOuter = 266;
    const rZodiacInner = 224;
    const rPlanets = 186;
    const rHub = 144;
    const anchorLon = synastry.composite.ascendantLon ?? 0;
    const lonToAngle = (lon: number) => norm360(180 - (lon - anchorLon));

    return (
      <div className="synastry-wheel-stage">
        <svg viewBox="0 0 600 600" className="western-wheel-svg" role="img" aria-label="組合中點星盤">
          <circle cx={cx} cy={cy} r={rOuter} fill="rgba(7, 11, 22, 0.94)" stroke="rgba(223,196,141,0.48)" strokeWidth="1.2" />
          <circle cx={cx} cy={cy} r={rZodiacInner} fill="none" stroke="rgba(223,196,141,0.36)" strokeWidth="1" />
          <circle cx={cx} cy={cy} r={rHub} fill="rgba(6,10,20,0.86)" stroke="rgba(223,196,141,0.3)" strokeWidth="0.9" />

          {ZODIAC_SIGNS.map((sign) => {
            const startAng = lonToAngle(sign.index * 30);
            const midAng = lonToAngle(sign.index * 30 + 15);
            const p1 = polarToXY(cx, cy, rZodiacInner, startAng);
            const p2 = polarToXY(cx, cy, rOuter, startAng);
            const lbl = polarToXY(cx, cy, (rZodiacInner + rOuter) / 2, midAng);
            return (
              <g key={sign.id}>
                <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="rgba(223,196,141,0.22)" strokeWidth="0.7" />
                <text x={lbl.x} y={lbl.y} textAnchor="middle" dominantBaseline="central" fill="#DFC48D" fontSize="14.5" className="astro-glyph">
                  {sign.glyph}
                </text>
              </g>
            );
          })}

          {synastry.composite.aspects.slice(0, 16).map((asp) => {
            const pA = synastry.composite.planets.find((p) => p.id === asp.planetA);
            const pB = synastry.composite.planets.find((p) => p.id === asp.planetB);
            if (!pA || !pB) return null;
            const ptA = polarToXY(cx, cy, rHub, lonToAngle(pA.longitude));
            const ptB = polarToXY(cx, cy, rHub, lonToAngle(pB.longitude));
            return (
              <line
                key={asp.id}
                x1={ptA.x}
                y1={ptA.y}
                x2={ptB.x}
                y2={ptB.y}
                stroke={ASPECT_COLORS[asp.type.id]}
                strokeOpacity="0.62"
                strokeWidth="1.05"
              />
            );
          })}

          {synastry.composite.planets.map((p: PlanetPosition) => {
            const pt = polarToXY(cx, cy, rPlanets, lonToAngle(p.longitude));
            return (
              <g key={p.id}>
                <circle cx={pt.x} cy={pt.y} r="11.5" fill="rgba(12,18,34,0.92)" stroke="#DFC48D" strokeWidth="1" />
                <text x={pt.x} y={pt.y} textAnchor="middle" dominantBaseline="central" fill="#EFE0BC" fontSize="12.5" className="astro-glyph">
                  {p.glyph}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  };

  return (
    <div className="phase2-stack animate-enter">
      {/* Header */}
      <div className="workspace-header" style={{ marginBottom: 0 }}>
        <div>
          <div className="eyebrow">SYNASTRY & RELATIONSHIP ARCHIVE · 雙星交會與關係時間軸</div>
          <h1 className="workspace-h1" style={{ marginTop: 4 }}>
            雙星交會合盤探索
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--ink-muted)' }}>
            從群星名冊任選兩位人物進行合盤，分別保留西洋占星與紫微斗數各自的理論體系，著重呈現關係的多元面向而非單一契合分數。
          </p>
        </div>

        {savedSynastries.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>已收藏組合：</span>
            {savedSynastries.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`filter-pill ${existingSaved?.id === s.id ? 'is-on' : ''}`}
                onClick={() => {
                  setProfileAId(s.profileAId);
                  setProfileBId(s.profileBId);
                  triggerConverge();
                }}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Person A × Person B Selector & Converge Ceremony */}
      <section className="folio-panel folio-fiducial synastry-picker-bar">
        <div className="field-group" style={{ flex: '1 1 190px' }}>
          <label htmlFor="synastry-select-a" className="field-label">
            <span style={{ color: 'var(--gold-champagne)' }}>● 人物 A（內輪）</span>
          </label>
          <select
            id="synastry-select-a"
            className="field-select"
            value={profileAId}
            onChange={(e) => setProfileAId(e.target.value)}
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}（{p.birthDate} {p.birthPlace.name}）
              </option>
            ))}
          </select>
        </div>

        <div className="field-group" style={{ flex: '1 1 190px' }}>
          <label htmlFor="synastry-select-b" className="field-label">
            <span style={{ color: '#89A5BF' }}>● 人物 B（外輪）</span>
          </label>
          <select
            id="synastry-select-b"
            className="field-select"
            value={profileBId}
            onChange={(e) => setProfileBId(e.target.value)}
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id} disabled={p.id === profileAId}>
                {p.name}（{p.birthDate} {p.birthPlace.name}）
              </option>
            ))}
          </select>
        </div>

        <div className="field-group" style={{ flex: '0 0 155px' }}>
          <label htmlFor="synastry-transit-date" className="field-label">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Calendar size={12} /> 關係行運日期
            </span>
          </label>
          <input
            id="synastry-transit-date"
            type="date"
            className="field-input font-mono-num"
            value={transitDate}
            onChange={(e) => {
              if (e.target.value) setTransitDate(e.target.value);
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            id="synastry-converge-btn"
            className="btn btn-ceremony"
            style={{ padding: '10px 20px', fontSize: 13.5 }}
            onClick={triggerConverge}
          >
            <GitCompare size={15} /> 交會
          </button>
          <button type="button" id="synastry-save-btn" className="btn" onClick={handleSavePair}>
            <Bookmark size={14} /> {existingSaved ? '已收藏此組合' : '收藏合盤檔案'}
          </button>
        </div>
      </section>

      {synastry && (
        <>
          {/* 7 Relationship Theme Switcher + System Mode */}
          <section className="folio-panel phase2-card">
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <div className="theme-tabs-bar" role="group" aria-label="關係主題切換">
                {RELATIONSHIP_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`filter-pill ${activeTheme === t.id ? 'is-on' : ''}`}
                    onClick={() => {
                      setActiveTheme(t.id);
                      setSelectedAspect(null);
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="segmented" role="group" aria-label="合盤命理體系切換">
                <button
                  type="button"
                  id="synastry-tab-western"
                  className={`segmented-btn ${systemTab === 'western' ? 'is-active' : ''}`}
                  onClick={() => setSystemTab('western')}
                >
                  西洋占星合盤
                </button>
                <button
                  type="button"
                  id="synastry-tab-ziwei"
                  className={`segmented-btn ${systemTab === 'ziwei' ? 'is-active' : ''}`}
                  onClick={() => setSystemTab('ziwei')}
                >
                  紫微斗數合盤
                </button>
              </div>
            </div>

            <div className="inspector-synthesis-box">
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
                <strong style={{ color: 'var(--gold-bright)' }}>
                  主題焦點：{themeDef.label}（{themeDef.subtitle}）
                </strong>
                <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                  不以單一契合度分數定義關係
                </span>
              </div>
              <p style={{ margin: '5px 0 6px', fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                {themeDef.description}
              </p>
              <p style={{ margin: 0, fontSize: 12.5, fontFamily: 'var(--font-serif-zh)', color: 'var(--gold-champagne)' }}>
                思考引導：{themeDef.reflectionPrompt}
              </p>
            </div>
          </section>

          {/* =============================================================
              Western Synastry Mode
             ============================================================= */}
          {systemTab === 'western' && (
            <div className="phase2-grid-2">
              <section className="folio-panel phase2-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div className="segmented">
                    {(
                      [
                        ['biwheel', '雙輪比較盤'],
                        ['composite', '組合中點盤'],
                        ['overlays', '宮位落入'],
                        ['matrix', '相位矩陣'],
                      ] as const
                    ).map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        className={`segmented-btn ${westernSubTab === k ? 'is-active' : ''}`}
                        onClick={() => setWesternSubTab(k)}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <TermHint termId="aspect" label="相位說明" onOpenTerm={onOpenGlossaryTerm} compact />
                </div>

                {westernSubTab === 'biwheel' && (
                  <>
                    <div style={{ display: 'flex', gap: 14, fontSize: 11.5, color: 'var(--ink-muted)' }}>
                      <span>
                        <strong style={{ color: '#DFC48D' }}>● 內輪：</strong>
                        {synastry.profileA.name}
                      </span>
                      <span>
                        <strong style={{ color: '#89A5BF' }}>● 外輪：</strong>
                        {synastry.profileB.name}
                      </span>
                      <span>點擊連線查看詳解</span>
                    </div>
                    {renderBiWheel()}
                  </>
                )}

                {westernSubTab === 'composite' && (
                  <>
                    <p style={{ margin: 0, fontSize: 12, color: 'var(--ink-secondary)', lineHeight: 1.7 }}>
                      組合中點盤（Composite Chart）將兩人同名行星取真實球面短弧中點，象徵「這段關係本身」像一個獨立生命體般散發出的共同氣質與主題。
                    </p>
                    {renderCompositeWheel()}
                  </>
                )}

                {westernSubTab === 'overlays' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div>
                      <div className="eyebrow" style={{ marginBottom: 6 }}>
                        {synastry.profileA.name} 的行星落入 {synastry.profileB.name} 的宮位
                      </div>
                      {synastry.aInBHouses.length === 0 ? (
                        <div className="tag tag-warning">{synastry.profileB.name} 出生時間不明，無法計算宮位落入。</div>
                      ) : (
                        <div className="inspector-list">
                          {synastry.aInBHouses.slice(0, 7).map((ov) => (
                            <div key={`ab-${ov.planet.id}`} className="synastry-aspect-row">
                              <span>
                                <span className="astro-glyph">{ov.planet.glyph}</span> {ov.planet.name} → 第{' '}
                                <strong style={{ color: 'var(--gold-bright)' }}>{ov.targetHouse}</strong> 宮
                              </span>
                              <span style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                                {WESTERN_HOUSE_KNOWLEDGE[ov.targetHouse]?.keywords.slice(0, 2).join('・')}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="eyebrow" style={{ marginBottom: 6 }}>
                        {synastry.profileB.name} 的行星落入 {synastry.profileA.name} 的宮位
                      </div>
                      {synastry.bInAHouses.length === 0 ? (
                        <div className="tag tag-warning">{synastry.profileA.name} 出生時間不明，無法計算宮位落入。</div>
                      ) : (
                        <div className="inspector-list">
                          {synastry.bInAHouses.slice(0, 7).map((ov) => (
                            <div key={`ba-${ov.planet.id}`} className="synastry-aspect-row">
                              <span>
                                <span className="astro-glyph">{ov.planet.glyph}</span> {ov.planet.name} → 第{' '}
                                <strong style={{ color: 'var(--gold-bright)' }}>{ov.targetHouse}</strong> 宮
                              </span>
                              <span style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                                {WESTERN_HOUSE_KNOWLEDGE[ov.targetHouse]?.keywords.slice(0, 2).join('・')}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {westernSubTab === 'matrix' && (
                  <div className="aspect-matrix-wrap" style={{ marginTop: 0 }}>
                    <div className="eyebrow" style={{ marginBottom: 8 }}>
                      縱軸：{synastry.profileA.name} × 橫軸：{synastry.profileB.name}
                    </div>
                    <table className="aspect-matrix-table">
                      <thead>
                        <tr>
                          <th />
                          {synastry.westernB.planets.slice(0, 10).map((p) => (
                            <th key={p.id} title={`${synastry.profileB.name} ${p.name}`}>
                              {p.glyph}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {synastry.westernA.planets.slice(0, 10).map((pA) => (
                          <tr key={pA.id}>
                            <th title={`${synastry.profileA.name} ${pA.name}`}>{pA.glyph}</th>
                            {synastry.westernB.planets.slice(0, 10).map((pB) => {
                              const found = synastry.crossAspects.find(
                                (a) => a.planetA.id === pA.id && a.planetB.id === pB.id
                              );
                              return (
                                <td key={pB.id}>
                                  {found ? (
                                    <button
                                      type="button"
                                      className={`matrix-cell-btn ${selectedAspect?.id === found.id ? 'is-active' : ''}`}
                                      style={{ color: ASPECT_COLORS[found.type.id] }}
                                      onClick={() => setSelectedAspect(found)}
                                      title={`${synastry.profileA.name}${pA.name} ${found.type.name} ${synastry.profileB.name}${pB.name} (${found.orb}°)`}
                                    >
                                      {found.type.glyph}
                                    </button>
                                  ) : null}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Right Column: Theme Cross-Aspects Detail & Relationship Transits */}
              <section className="folio-panel phase2-card">
                <div className="eyebrow">
                  THEME RESONANCE · 「{themeDef.label}」相關雙人相位（{themeCrossAspects.length}）
                </div>

                {selectedAspect && (
                  <div className="inspector-synthesis-box">
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                      <strong style={{ color: 'var(--gold-bright)' }}>
                        {synastry.profileA.name}的{selectedAspect.planetA.name} {selectedAspect.type.glyph}{' '}
                        {synastry.profileB.name}的{selectedAspect.planetB.name}（{selectedAspect.type.name}）
                      </strong>
                      <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--gold-champagne)' }}>
                        夾角 {selectedAspect.exactAngle}° · 容許 {selectedAspect.orb}°
                      </span>
                    </div>
                    <p style={{ margin: '6px 0 0', fontSize: 12.5, color: 'var(--ink-secondary)', lineHeight: 1.78 }}>
                      {synastry.profileA.name}的「
                      {WESTERN_PLANET_KNOWLEDGE[selectedAspect.planetA.id]?.keywords[0]}」與{' '}
                      {synastry.profileB.name}的「
                      {WESTERN_PLANET_KNOWLEDGE[selectedAspect.planetB.id]?.keywords[0]}」產生
                      {selectedAspect.type.name}。{ASPECT_KNOWLEDGE[selectedAspect.type.id]?.summary}
                    </p>
                  </div>
                )}

                <div className="inspector-list" style={{ maxHeight: 340, overflowY: 'auto' }}>
                  {themeCrossAspects.slice(0, 14).map((asp) => (
                    <button
                      key={asp.id}
                      type="button"
                      className="inspector-list-item"
                      style={{
                        borderColor:
                          selectedAspect?.id === asp.id ? 'var(--brass-hairline-strong)' : undefined,
                      }}
                      onClick={() => setSelectedAspect(asp)}
                    >
                      <span>
                        <span style={{ color: '#DFC48D' }}>{synastry.profileA.name} {asp.planetA.glyph}{asp.planetA.name}</span>{' '}
                        <span className="astro-glyph" style={{ color: ASPECT_COLORS[asp.type.id], margin: '0 4px' }}>
                          {asp.type.glyph}
                        </span>{' '}
                        <span style={{ color: '#9CB8D4' }}>{synastry.profileB.name} {asp.planetB.glyph}{asp.planetB.name}</span>
                      </span>
                      <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                        {asp.type.name} · {asp.orb.toFixed(1)}°
                      </span>
                    </button>
                  ))}
                </div>

                <hr className="hairline-divider" />

                <div>
                  <div className="eyebrow" style={{ marginBottom: 6 }}>
                    RELATIONSHIP TRANSITS · {transitDate} 對組合中點盤行運
                  </div>
                  {synastry.relationshipTransits.length === 0 ? (
                    <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                      此日期對組合盤無緊密外行星行運，關係節奏相對平緩穩定。
                    </span>
                  ) : (
                    <div className="inspector-list">
                      {synastry.relationshipTransits.slice(0, 5).map((rt, idx) => (
                        <div key={idx} className="synastry-aspect-row">
                          <span>
                            行運{rt.transitPlanet.name} {rt.type.glyph} 組合盤{rt.compositePlanet.name}（{rt.type.name}）
                          </span>
                          <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                            容許 {rt.orb.toFixed(1)}°
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* =============================================================
              Zi Wei Authentic Dual-Chart Comparison Mode
             ============================================================= */}
          {systemTab === 'ziwei' && (
            <div className="phase2-grid-2">
              <section className="folio-panel phase2-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <div className="eyebrow">ZI WEI PALACE COMPARISON · 相關宮位星曜對照</div>
                    <h2 className="font-serif-zh" style={{ margin: '4px 0 0', fontSize: 17 }}>
                      依「{themeDef.label}」主題比對雙方核心宮位
                    </h2>
                  </div>
                  <span className="tag">{synastry.ziweiA.schoolName}</span>
                </div>

                <p style={{ margin: 0, fontSize: 12, color: 'var(--ink-muted)', lineHeight: 1.7 }}>
                  紫微斗數合盤保留傳統宮位與四化體系，不套用西洋占星相位或單一配對分數，而是觀察雙方在對應生活宮位上的星曜氣質與大限步調。
                </p>

                <div className="inspector-list">
                  {themeDef.ziweiPalaces.map((palaceName) => {
                    const pA = synastry.ziweiA.palaces.find((p) => p.name === palaceName);
                    const pB = synastry.ziweiB.palaces.find((p) => p.name === palaceName);
                    return (
                      <div key={palaceName} className="inspector-tip-box">
                        <div style={{ fontWeight: 600, color: 'var(--gold-bright)', marginBottom: 6 }}>
                          <Compass size={12} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                          {formatPalaceTitle(palaceName)}對照
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                          <div>
                            <div style={{ fontSize: 11, color: 'var(--gold-champagne)' }}>
                              {synastry.profileA.name}（{pA?.heavenlyStem}
                              {pA?.earthlyBranch}）
                            </div>
                            <div style={{ color: 'var(--ink-ivory)', marginTop: 2 }}>
                              {pA && pA.majorStars.length > 0
                                ? pA.majorStars.map((s) => `${s.name}${s.brightness ? `(${s.brightness})` : ''}`).join('・')
                                : '空宮（借對宮）'}
                            </div>
                          </div>
                          <div>
                            <div style={{ fontSize: 11, color: '#9CB8D4' }}>
                              {synastry.profileB.name}（{pB?.heavenlyStem}
                              {pB?.earthlyBranch}）
                            </div>
                            <div style={{ color: 'var(--ink-ivory)', marginTop: 2 }}>
                              {pB && pB.majorStars.length > 0
                                ? pB.majorStars.map((s) => `${s.name}${s.brightness ? `(${s.brightness})` : ''}`).join('・')
                                : '空宮（借對宮）'}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="folio-panel phase2-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <div className="eyebrow">MUTUAL FOUR TRANSFORMATIONS · 雙方命宮宮干互飛</div>
                    <h2 className="font-serif-zh" style={{ margin: '4px 0 0', fontSize: 17 }}>
                      四化互飛與流運階段對照
                    </h2>
                  </div>
                  <TermHint termId="feiru" label="什麼是飛入" onOpenTerm={onOpenGlossaryTerm} compact />
                </div>

                <div>
                  <div style={{ fontSize: 12, color: 'var(--gold-champagne)', marginBottom: 6 }}>
                    {synastry.profileA.name} 命宮宮干 → 飛入 {synastry.profileB.name} 星盤
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    {synastry.ziweiMutualFlights.aSoulToB.map((f, i) => (
                      <div key={i} className="synastry-aspect-row" style={{ padding: '6px 9px' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <span className={`mutagen-badge mutagen-${f.mutagen}`}>{f.mutagen}</span>
                          <span>{f.starName}</span>
                        </span>
                        <span style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                          → {f.targetPalaceInOther}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 12, color: '#9CB8D4', marginBottom: 6 }}>
                    {synastry.profileB.name} 命宮宮干 → 飛入 {synastry.profileA.name} 星盤
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    {synastry.ziweiMutualFlights.bSoulToA.map((f, i) => (
                      <div key={i} className="synastry-aspect-row" style={{ padding: '6px 9px' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <span className={`mutagen-badge mutagen-${f.mutagen}`}>{f.mutagen}</span>
                          <span>{f.starName}</span>
                        </span>
                        <span style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                          → {f.targetPalaceInOther}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <hr className="hairline-divider" />

                <div className="inspector-tip-box">
                  <div style={{ fontWeight: 600, color: 'var(--gold-champagne)', marginBottom: 6 }}>
                    {transitDate} 雙方大限與流年階段對照
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12 }}>
                    <div>
                      <strong>{synastry.profileA.name}：</strong>
                      大限 {synastry.ziweiA.horoscope.decadal.heavenlyStem}
                      {synastry.ziweiA.horoscope.decadal.earthlyBranch}（
                      {synastry.ziweiA.palaces[synastry.ziweiA.horoscope.decadal.palaceIndex]?.name}宮） · 流年{' '}
                      {synastry.ziweiA.horoscope.yearly.heavenlyStem}
                      {synastry.ziweiA.horoscope.yearly.earthlyBranch}（
                      {synastry.ziweiA.palaces[synastry.ziweiA.horoscope.yearly.palaceIndex]?.name}宮）
                    </div>
                    <div>
                      <strong>{synastry.profileB.name}：</strong>
                      大限 {synastry.ziweiB.horoscope.decadal.heavenlyStem}
                      {synastry.ziweiB.horoscope.decadal.earthlyBranch}（
                      {synastry.ziweiB.palaces[synastry.ziweiB.horoscope.decadal.palaceIndex]?.name}宮） · 流年{' '}
                      {synastry.ziweiB.horoscope.yearly.heavenlyStem}
                      {synastry.ziweiB.horoscope.yearly.earthlyBranch}（
                      {synastry.ziweiB.palaces[synastry.ziweiB.horoscope.yearly.palaceIndex]?.name}宮）
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* =============================================================
              Section 10: Relationship Timeline Archive (關係時間軸)
             ============================================================= */}
          <section className="folio-panel folio-fiducial phase2-card" aria-label="關係時間軸">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div>
                <div className="eyebrow">RELATIONSHIP TIMELINE · 雙人關係檔案與共同紀事</div>
                <h2 className="font-serif-zh" style={{ margin: '4px 0 0', fontSize: 18 }}>
                  {synastry.profileA.name} × {synastry.profileB.name} 的關係時間軸
                </h2>
              </div>
              {existingSaved && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm btn-danger"
                  onClick={() => onDeleteSynastry(existingSaved.id)}
                >
                  <Trash2 size={13} /> 移除此收藏檔案
                </button>
              )}
            </div>

            <form
              onSubmit={handleAddRelationshipEvent}
              style={{ display: 'grid', gridTemplateColumns: '150px 1fr 1fr auto', gap: 10, alignItems: 'end' }}
            >
              <div className="field-group">
                <label className="field-label">事件日期</label>
                <input
                  type="date"
                  className="field-input font-mono-num"
                  value={newEventDate}
                  onChange={(e) => setNewEventDate(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label">共同經歷／節點（不限戀愛，亦適用親友夥伴）</label>
                <input
                  type="text"
                  className="field-input"
                  placeholder="例如：第一次認識、一起旅行、共同完成專案..."
                  value={newEventTitle}
                  onChange={(e) => setNewEventTitle(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label">私人心得備註</label>
                <input
                  type="text"
                  className="field-input"
                  placeholder="選填當時心情或關係變化"
                  value={newEventNotes}
                  onChange={(e) => setNewEventNotes(e.target.value)}
                />
              </div>
              <button type="submit" className="btn">
                <Plus size={14} /> 紀錄節點
              </button>
            </form>

            {existingSaved && existingSaved.events.length > 0 ? (
              <div className="inspector-list">
                {existingSaved.events.map((ev) => (
                  <div
                    key={ev.id}
                    className="synastry-aspect-row"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setTransitDate(ev.date)}
                    title="點擊可切換上方合盤行運與流年到這一天"
                  >
                    <div>
                      <strong className="font-mono-num" style={{ color: 'var(--gold-bright)', marginRight: 10 }}>
                        {ev.date}
                      </strong>
                      <strong>{ev.title}</strong>
                      {ev.notes && (
                        <span style={{ color: 'var(--ink-muted)', marginLeft: 8, fontSize: 12 }}>
                          — {ev.notes}
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="tag tag-muted">查看當日行運</span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteRelationshipEvent(ev.id);
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                尚未紀錄這對組合的關係節點。新增任一重要日期後，日後隨時點擊即可回溯當天的雙方流年與關係行運。
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
