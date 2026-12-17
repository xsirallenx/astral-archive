import { useMemo, useRef, useState } from 'react';
import {
  Compass,
  Edit3,
  GitCompare,
  LayoutGrid,
  Link2,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { computeWesternChart, type ZodiacElement } from '../engines/western';
import { computeZiWeiChart } from '../engines/ziwei';
import { SAMPLE_PROFILES } from '../storage/archiveStorage';
import type {
  BirthProfile,
  CalculationSettings,
  ConstellationState,
} from '../types/archive';

interface RosterViewProps {
  profiles: BirthProfile[];
  activeProfileId: string | null;
  settings: CalculationSettings;
  constellation: ConstellationState;
  onSelectProfile: (id: string) => void;
  onUpdateProfile: (profile: BirthProfile) => void;
  onDeleteProfile: (id: string) => void;
  onAddProfilesBatch: (items: BirthProfile[]) => void;
  onOpenNewProfileCeremony: () => void;
  onStartSynastry: (profileAId: string, profileBId: string) => void;
  onUpdateConstellation: (next: ConstellationState) => void;
}

type DisplayMode = 'cards' | 'constellation';
type ConstellationGrouping = 'free' | 'relation' | 'zodiac' | 'element' | 'ziwei' | 'decade';

const RELATION_COLOR_MAP: Record<string, string> = {
  本人檔案: '#DFC48D',
  伴侶: '#D48C86',
  家人: '#C8A86B',
  摯友: '#89A5BF',
  朋友: '#89A5BF',
  夥伴: '#88B392',
  同事: '#88B392',
};

const ELEMENT_POSITIONS: Record<ZodiacElement, { x: number; y: number; label: string }> = {
  fire: { x: 25, y: 28, label: '火象星域' },
  earth: { x: 75, y: 28, label: '土象星域' },
  air: { x: 25, y: 74, label: '風象星域' },
  water: { x: 75, y: 74, label: '水象星域' },
};

const RELATION_PRESETS = ['本人檔案', '家人', '伴侶', '摯友', '朋友', '同事', '夥伴', '靈感人物'];
const TINT_PRESETS = ['#DFC48D', '#8FA7C4', '#8DB19A', '#D48C86', '#C8A86B', '#B09BC4'];

export function RosterView({
  profiles,
  activeProfileId,
  settings,
  constellation,
  onSelectProfile,
  onUpdateProfile,
  onDeleteProfile,
  onAddProfilesBatch,
  onOpenNewProfileCeremony,
  onStartSynastry,
  onUpdateConstellation,
}: RosterViewProps) {
  const [displayMode, setDisplayMode] = useState<DisplayMode>('cards');
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  // Edit profile modal state
  const [editingProfile, setEditingProfile] = useState<BirthProfile | null>(null);

  // Constellation states
  const [grouping, setGrouping] = useState<ConstellationGrouping>('free');
  const [selectedStarIds, setSelectedStarIds] = useState<string[]>([]);
  const [linkMeaning, setLinkMeaning] = useState('');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Precompute chart summaries for all saved profiles
  const enrichedProfiles = useMemo(() => {
    return profiles.map((p) => {
      const w = computeWesternChart(p, settings.western);
      const z = computeZiWeiChart(p, settings.ziwei, new Date());
      const sun = w.planets.find((pl) => pl.id === 'sun');
      const moon = w.planets.find((pl) => pl.id === 'moon');
      const soulPalace = z.palaces[z.soulPalaceIndex];
      const bodyPalace = z.palaces[z.bodyPalaceIndex];
      const ziweiMajor =
        soulPalace && soulPalace.majorStars.length > 0
          ? soulPalace.majorStars.map((s) => s.name).join('・')
          : '空宮（借對宮）';

      return {
        profile: p,
        sunSign: sun?.sign,
        moonSign: moon?.sign,
        ascSign: w.ascendant?.sign ?? null,
        ziweiMajor,
        bodyPalaceName: bodyPalace?.name ?? z.bodyBranch,
        birthDecade: `${Math.floor(Number(p.birthDate.slice(0, 4)) / 10) * 10}s`,
      };
    });
  }, [profiles, settings]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    profiles.forEach((p) => {
      if (p.relationTag) set.add(p.relationTag);
    });
    return Array.from(set);
  }, [profiles]);

  const filteredProfiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedProfiles.filter(({ profile, ziweiMajor, sunSign }) => {
      if (onlyFavorites && !profile.isFavorite) return false;
      if (tagFilter !== 'all' && profile.relationTag !== tagFilter) return false;
      if (!q) return true;
      return (
        profile.name.toLowerCase().includes(q) ||
        (profile.relationTag ?? '').toLowerCase().includes(q) ||
        (profile.customGroup ?? '').toLowerCase().includes(q) ||
        (profile.notes ?? '').toLowerCase().includes(q) ||
        ziweiMajor.toLowerCase().includes(q) ||
        (sunSign?.name ?? '').toLowerCase().includes(q)
      );
    });
  }, [enrichedProfiles, search, tagFilter, onlyFavorites]);

  // Compute star coordinates for Constellation view based on active grouping
  const starCoordinates = useMemo(() => {
    const coords: Record<string, { x: number; y: number; color: string; clusterLabel?: string }> = {};
    const total = enrichedProfiles.length || 1;

    enrichedProfiles.forEach((item, idx) => {
      const { profile, sunSign, ziweiMajor, birthDecade } = item;
      const color =
        (profile.relationTag && RELATION_COLOR_MAP[profile.relationTag]) ||
        profile.avatarTint ||
        '#DFC48D';

      if (grouping === 'free') {
        const saved = constellation.positions[profile.id];
        if (saved) {
          coords[profile.id] = { x: saved.x, y: saved.y, color };
        } else {
          const ang = (idx / total) * Math.PI * 2 - Math.PI / 2;
          const r = total === 1 ? 0 : 28 + (idx % 2) * 8;
          coords[profile.id] = {
            x: 50 + r * Math.cos(ang),
            y: 50 + r * Math.sin(ang),
            color,
          };
        }
      } else if (grouping === 'zodiac') {
        const signIdx = sunSign?.index ?? idx % 12;
        const ang = (signIdx / 12) * Math.PI * 2 - Math.PI / 2;
        const offsetR = 32 + (idx % 3) * 5;
        coords[profile.id] = {
          x: 50 + offsetR * Math.cos(ang),
          y: 50 + offsetR * Math.sin(ang),
          color,
          clusterLabel: sunSign?.name,
        };
      } else if (grouping === 'element') {
        const el = sunSign?.element ?? 'fire';
        const anchor = ELEMENT_POSITIONS[el];
        const jitterAng = idx * 2.1;
        coords[profile.id] = {
          x: anchor.x + Math.cos(jitterAng) * 9,
          y: anchor.y + Math.sin(jitterAng) * 8,
          color,
          clusterLabel: anchor.label,
        };
      } else {
        // Group by relation / ziwei / decade
        const groupKey =
          grouping === 'relation'
            ? profile.relationTag || '未分類'
            : grouping === 'ziwei'
              ? ziweiMajor.split('・')[0]
              : birthDecade;
        const distinctKeys = Array.from(
          new Set(
            enrichedProfiles.map((e) =>
              grouping === 'relation'
                ? e.profile.relationTag || '未分類'
                : grouping === 'ziwei'
                  ? e.ziweiMajor.split('・')[0]
                  : e.birthDecade
            )
          )
        );
        const gIdx = distinctKeys.indexOf(groupKey);
        const gAng = (gIdx / Math.max(1, distinctKeys.length)) * Math.PI * 2 - Math.PI / 2;
        const cx = distinctKeys.length === 1 ? 50 : 50 + 27 * Math.cos(gAng);
        const cy = distinctKeys.length === 1 ? 50 : 50 + 25 * Math.sin(gAng);
        coords[profile.id] = {
          x: Math.max(10, Math.min(90, cx + Math.cos(idx * 2.4) * 7)),
          y: Math.max(12, Math.min(88, cy + Math.sin(idx * 2.4) * 7)),
          color,
          clusterLabel: groupKey,
        };
      }
    });

    return coords;
  }, [enrichedProfiles, grouping, constellation.positions]);

  const handleStarPointerDown = (id: string, e: React.PointerEvent) => {
    e.stopPropagation();
    if (grouping === 'free') {
      setDraggingId(id);
    }
    setSelectedStarIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingId || grouping !== 'free' || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = Math.max(6, Math.min(94, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(8, Math.min(92, ((e.clientY - rect.top) / rect.height) * 100));
    onUpdateConstellation({
      ...constellation,
      positions: {
        ...constellation.positions,
        [draggingId]: { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) },
      },
    });
  };

  const handleSvgPointerUp = () => {
    setDraggingId(null);
  };

  const handleCreateCustomLink = () => {
    if (selectedStarIds.length !== 2) return;
    const [a, b] = selectedStarIds;
    const meaning = linkMeaning.trim() || '重要連結';
    const nextLinks = [
      ...constellation.links.filter(
        (l) =>
          !((l.fromProfileId === a && l.toProfileId === b) || (l.fromProfileId === b && l.toProfileId === a))
      ),
      {
        id: `link-${Date.now()}`,
        fromProfileId: a,
        toProfileId: b,
        meaning,
      },
    ];
    onUpdateConstellation({ ...constellation, links: nextLinks });
    setLinkMeaning('');
  };

  const handleDeleteLink = (id: string) => {
    onUpdateConstellation({
      ...constellation,
      links: constellation.links.filter((l) => l.id !== id),
    });
  };

  const missingSamples = SAMPLE_PROFILES.filter(
    (s) => !profiles.some((p) => p.id === s.id)
  );

  return (
    <div className="phase2-stack animate-enter">
      {/* Header */}
      <div className="workspace-header" style={{ marginBottom: 0 }}>
        <div>
          <div className="eyebrow">STAR ARCHIVE & CONSTELLATION · 群星名冊與關係星系</div>
          <h1 className="workspace-h1" style={{ marginTop: 4 }}>
            群星名冊（{profiles.length} 位星籍人物）
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--ink-muted)' }}>
            長期收藏自己與重要人物的命盤卡片，可隨時調閱個人命盤、排列專屬星系，或點選任意兩人展開雙星交會。
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <div className="segmented" role="group" aria-label="名冊顯示模式">
            <button
              type="button"
              id="roster-mode-cards"
              className={`segmented-btn ${displayMode === 'cards' ? 'is-active' : ''}`}
              onClick={() => setDisplayMode('cards')}
            >
              <LayoutGrid size={12} style={{ marginRight: 4, verticalAlign: '-2px' }} />
              名冊卡片
            </button>
            <button
              type="button"
              id="roster-mode-constellation"
              className={`segmented-btn ${displayMode === 'constellation' ? 'is-active' : ''}`}
              onClick={() => setDisplayMode('constellation')}
            >
              <Sparkles size={12} style={{ marginRight: 4, verticalAlign: '-2px' }} />
              星空關係網
            </button>
          </div>

          <button type="button" className="btn btn-sm" onClick={onOpenNewProfileCeremony}>
            <Plus size={14} /> 新增人物
          </button>

          {missingSamples.length > 0 && (
            <button
              type="button"
              id="load-sample-companions-btn"
              className="btn btn-ghost btn-sm"
              onClick={() => onAddProfilesBatch(missingSamples)}
            >
              + 載入範例同行星友（{missingSamples.length}）
            </button>
          )}
        </div>
      </div>

      {/* =================================================================
          Mode A: Card Archive View
         ================================================================= */}
      {displayMode === 'cards' && (
        <>
          <div
            className="folio-panel"
            style={{
              padding: '12px 16px',
              display: 'flex',
              flexWrap: 'wrap',
              gap: 10,
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ position: 'relative', flex: '1 1 240px' }}>
              <Search
                size={14}
                color="var(--ink-muted)"
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                type="text"
                className="field-input"
                style={{ paddingLeft: 32, paddingTop: 7, paddingBottom: 7, fontSize: 13 }}
                placeholder="搜尋姓名、關係標籤、太陽星座、紫微主星或備註..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <button
                type="button"
                className={`filter-pill ${onlyFavorites ? 'is-on' : ''}`}
                onClick={() => setOnlyFavorites((v) => !v)}
              >
                <Star size={11} /> 常用收藏
              </button>
              <button
                type="button"
                className={`filter-pill ${tagFilter === 'all' ? 'is-on' : ''}`}
                onClick={() => setTagFilter('all')}
              >
                全部
              </button>
              {allTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`filter-pill ${tagFilter === tag ? 'is-on' : ''}`}
                  onClick={() => setTagFilter(tag)}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <div className="roster-grid">
            {filteredProfiles.map(({ profile, sunSign, moonSign, ascSign, ziweiMajor, bodyPalaceName }) => {
              const isCurrent = profile.id === activeProfileId;
              const partnerCandidate = profiles.find((other) => other.id !== profile.id);

              return (
                <article
                  key={profile.id}
                  className={`folio-panel folio-fiducial roster-card ${isCurrent ? 'is-current' : ''}`}
                >
                  <div className="roster-card-head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                      <span
                        className="profile-avatar-dot"
                        style={{ width: 34, height: 34, fontSize: 14, background: profile.avatarTint }}
                      >
                        {profile.name.slice(0, 1)}
                      </span>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <h2 className="font-serif-zh" style={{ margin: 0, fontSize: 17 }}>
                            {profile.name}
                          </h2>
                          {profile.relationTag && <span className="tag">{profile.relationTag}</span>}
                          {profile.customGroup && (
                            <span className="tag tag-muted">{profile.customGroup}</span>
                          )}
                        </div>
                        <div className="font-mono-num" style={{ fontSize: 11, color: 'var(--ink-muted)', marginTop: 2 }}>
                          {profile.birthDate} {profile.timeUnknown ? '時辰不明' : profile.birthTime} ·{' '}
                          {profile.birthPlace.name}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ padding: '4px 6px' }}
                      onClick={() =>
                        onUpdateProfile({
                          ...profile,
                          isFavorite: !profile.isFavorite,
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      aria-label="切換收藏"
                      title={profile.isFavorite ? '取消常用收藏' : '加入常用收藏'}
                    >
                      <Star
                        size={15}
                        color={profile.isFavorite ? '#DFC48D' : 'var(--ink-muted)'}
                        fill={profile.isFavorite ? '#DFC48D' : 'none'}
                      />
                    </button>
                  </div>

                  {/* Real Computed Eastern + Western Summary */}
                  <div className="roster-summary-pills">
                    <div className="roster-summary-cell">
                      <span style={{ color: 'var(--ink-muted)' }}>太陽</span>
                      <span>
                        <span className="astro-glyph">{sunSign?.glyph}</span> {sunSign?.name}
                      </span>
                    </div>
                    <div className="roster-summary-cell">
                      <span style={{ color: 'var(--ink-muted)' }}>月亮</span>
                      <span>
                        <span className="astro-glyph">{moonSign?.glyph}</span> {moonSign?.name}
                      </span>
                    </div>
                    <div className="roster-summary-cell">
                      <span style={{ color: 'var(--ink-muted)' }}>上升</span>
                      <span>
                        {ascSign ? (
                          <>
                            <span className="astro-glyph">{ascSign.glyph}</span> {ascSign.name}
                          </>
                        ) : (
                          '時間不明'
                        )}
                      </span>
                    </div>
                    <div className="roster-summary-cell">
                      <span style={{ color: 'var(--ink-muted)' }}>身宮</span>
                      <span>{bodyPalaceName}</span>
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '6px 9px',
                      borderRadius: 'var(--radius-xs)',
                      background: 'rgba(223, 196, 141, 0.06)',
                      border: '1px solid var(--brass-hairline)',
                      fontSize: 12,
                      display: 'flex',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span style={{ color: 'var(--ink-muted)' }}>紫微命宮主星</span>
                    <strong className="font-serif-zh" style={{ color: 'var(--gold-bright)' }}>
                      {ziweiMajor}
                    </strong>
                  </div>

                  {profile.notes && (
                    <p style={{ margin: 0, fontSize: 12, color: 'var(--ink-secondary)', lineHeight: 1.68 }}>
                      {profile.notes}
                    </p>
                  )}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 'auto', paddingTop: 4 }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onSelectProfile(profile.id)}
                    >
                      <Compass size={13} /> {isCurrent ? '目前觀測盤' : '查看命盤'}
                    </button>
                    {partnerCandidate && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          onStartSynastry(
                            activeProfileId && activeProfileId !== profile.id
                              ? activeProfileId
                              : profile.id,
                            activeProfileId && activeProfileId !== profile.id
                              ? profile.id
                              : partnerCandidate.id
                          )
                        }
                      >
                        <GitCompare size={13} /> 雙星合盤
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setEditingProfile(profile)}
                      aria-label={`編輯 ${profile.name}`}
                    >
                      <Edit3 size={13} />
                    </button>
                    {profiles.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onDeleteProfile(profile.id)}
                        aria-label={`刪除 ${profile.name}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* =================================================================
          Mode B: Interactive Constellation Star Map (群星關係網)
         ================================================================= */}
      {displayMode === 'constellation' && (
        <section className="folio-panel phase2-card">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <div>
              <div className="eyebrow">CONSTELLATION VIEW · 互動式群星關係網</div>
              <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--ink-muted)' }}>
                「自由排列」下可直接拖曳星辰調整星系位置；點選任意兩顆星辰即可建立自訂意義連線，或直接進入雙星交會合盤。星辰距離與連線意義完全由你自行定義。
              </p>
            </div>

            <div className="segmented" role="group" aria-label="星空分類視圖">
              {(
                [
                  ['free', '自由排列'],
                  ['relation', '人際關係'],
                  ['zodiac', '十二星座'],
                  ['element', '四元素'],
                  ['ziwei', '紫微主星'],
                  ['decade', '出生年代'],
                ] as Array<[ConstellationGrouping, string]>
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  className={`segmented-btn ${grouping === k ? 'is-active' : ''}`}
                  onClick={() => setGrouping(k)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="constellation-stage">
            <svg
              ref={svgRef}
              viewBox="0 0 100 100"
              preserveAspectRatio="xMidYMid meet"
              className="constellation-svg"
              onPointerMove={handleSvgPointerMove}
              onPointerUp={handleSvgPointerUp}
              onPointerLeave={handleSvgPointerUp}
            >
              {/* Faint observatory celestial reference circles */}
              <circle cx="50" cy="50" r="38" fill="none" stroke="rgba(223,196,141,0.1)" strokeWidth="0.18" strokeDasharray="0.8 1.2" />
              <circle cx="50" cy="50" r="22" fill="none" stroke="rgba(223,196,141,0.08)" strokeWidth="0.15" />
              <line x1="50" y1="6" x2="50" y2="94" stroke="rgba(223,196,141,0.06)" strokeWidth="0.15" />
              <line x1="6" y1="50" x2="94" y2="50" stroke="rgba(223,196,141,0.06)" strokeWidth="0.15" />

              {/* Quadrant labels in Four Elements view */}
              {grouping === 'element' &&
                Object.values(ELEMENT_POSITIONS).map((q) => (
                  <text
                    key={q.label}
                    x={q.x}
                    y={q.y - 14}
                    textAnchor="middle"
                    fill="rgba(223,196,141,0.42)"
                    fontSize="2.4"
                    fontFamily="var(--font-serif-zh)"
                  >
                    {q.label}
                  </text>
                ))}

              {/* User-defined Constellation Links */}
              {constellation.links.map((link) => {
                const a = starCoordinates[link.fromProfileId];
                const b = starCoordinates[link.toProfileId];
                if (!a || !b) return null;
                const mx = (a.x + b.x) / 2;
                const my = (a.y + b.y) / 2;
                return (
                  <g key={link.id}>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke="rgba(223, 196, 141, 0.52)"
                      strokeWidth="0.28"
                      strokeDasharray="1.1 0.6"
                    />
                    <text
                      x={mx}
                      y={my - 1.2}
                      textAnchor="middle"
                      fill="#DFC48D"
                      fontSize="2.1"
                      fontFamily="var(--font-sans)"
                    >
                      {link.meaning}
                    </text>
                  </g>
                );
              })}

              {/* Person Stars */}
              {enrichedProfiles.map(({ profile, sunSign }) => {
                const pt = starCoordinates[profile.id];
                if (!pt) return null;
                const isSelected = selectedStarIds.includes(profile.id);
                return (
                  <g
                    key={profile.id}
                    className="constellation-star-node"
                    onPointerDown={(e) => handleStarPointerDown(profile.id, e)}
                  >
                    {isSelected && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r="4.2"
                        fill="none"
                        stroke="#EFE0BC"
                        strokeWidth="0.32"
                        strokeDasharray="0.9 0.5"
                      />
                    )}
                    <circle cx={pt.x} cy={pt.y} r="2.7" fill={pt.color} opacity="0.18" />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 1.8 : 1.45}
                      fill={pt.color}
                      stroke="#FFF7E4"
                      strokeWidth="0.22"
                    />
                    <text
                      x={pt.x}
                      y={pt.y + 4.5}
                      textAnchor="middle"
                      fill="#F2ECE0"
                      fontSize="2.55"
                      fontFamily="var(--font-serif-zh)"
                    >
                      {profile.name}
                    </text>
                    <text
                      x={pt.x}
                      y={pt.y + 7.1}
                      textAnchor="middle"
                      fill="rgba(201,193,178,0.68)"
                      fontSize="1.85"
                    >
                      {pt.clusterLabel ?? profile.relationTag ?? sunSign?.name ?? ''}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selection Action Bar for Constellation */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 10,
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '10px 14px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--brass-hairline)',
              background: 'rgba(7, 11, 22, 0.72)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12.5 }}>
              <span style={{ color: 'var(--ink-muted)' }}>已選星辰（{selectedStarIds.length}/2）：</span>
              {selectedStarIds.length === 0 && (
                <span style={{ color: 'var(--ink-secondary)' }}>點擊星圖上任一顆或兩顆星辰</span>
              )}
              {selectedStarIds.map((id) => {
                const p = profiles.find((x) => x.id === id);
                return p ? (
                  <span key={id} className="tag">
                    {p.name}
                  </span>
                ) : null;
              })}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              {selectedStarIds.length === 1 && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onSelectProfile(selectedStarIds[0])}
                >
                  <Compass size={13} /> 查看此人命盤
                </button>
              )}
              {selectedStarIds.length === 2 && (
                <>
                  <input
                    type="text"
                    className="field-input"
                    style={{ width: 155, padding: '5px 9px', fontSize: 12 }}
                    placeholder="自訂星線意義（如摯友）"
                    value={linkMeaning}
                    onChange={(e) => setLinkMeaning(e.target.value)}
                  />
                  <button type="button" className="btn btn-sm" onClick={handleCreateCustomLink}>
                    <Link2 size={13} /> 建立自訂星線
                  </button>
                  <button
                    type="button"
                    className="btn btn-ceremony btn-sm"
                    style={{ padding: '6px 14px', fontSize: 12 }}
                    onClick={() => onStartSynastry(selectedStarIds[0], selectedStarIds[1])}
                  >
                    <GitCompare size={13} /> 進入雙星交會
                  </button>
                </>
              )}
            </div>
          </div>

          {constellation.links.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>自訂星線：</span>
              {constellation.links.map((l) => {
                const nameA = profiles.find((p) => p.id === l.fromProfileId)?.name ?? '?';
                const nameB = profiles.find((p) => p.id === l.toProfileId)?.name ?? '?';
                return (
                  <span key={l.id} className="tag">
                    {nameA} — {l.meaning} — {nameB}
                    <button
                      type="button"
                      onClick={() => handleDeleteLink(l.id)}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: 'inherit',
                        cursor: 'pointer',
                        padding: 0,
                        marginLeft: 4,
                      }}
                      aria-label="移除星線"
                    >
                      ×
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Inline Edit Profile Modal */}
      {editingProfile && (
        <div
          className="glossary-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingProfile(null)}
        >
          <div
            className="folio-panel glossary-drawer-sheet animate-enter"
            style={{ width: 'min(440px, 94vw)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="glossary-drawer-header">
              <div>
                <div className="eyebrow">EDIT STAR PROFILE</div>
                <h2 className="font-serif-zh" style={{ margin: '4px 0 0', fontSize: 18 }}>
                  編輯「{editingProfile.name}」檔案
                </h2>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setEditingProfile(null)}
              >
                <X size={16} />
              </button>
            </div>
            <hr className="hairline-divider" />
            <div className="glossary-drawer-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="field-group">
                <label className="field-label">姓名或暱稱</label>
                <input
                  type="text"
                  className="field-input"
                  value={editingProfile.name}
                  onChange={(e) => setEditingProfile({ ...editingProfile, name: e.target.value })}
                />
              </div>

              <div className="field-group">
                <label className="field-label">關係標籤（可自由輸入或點選）</label>
                <input
                  type="text"
                  className="field-input"
                  value={editingProfile.relationTag ?? ''}
                  onChange={(e) =>
                    setEditingProfile({ ...editingProfile, relationTag: e.target.value })
                  }
                />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 4 }}>
                  {RELATION_PRESETS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`filter-pill ${editingProfile.relationTag === r ? 'is-on' : ''}`}
                      onClick={() => setEditingProfile({ ...editingProfile, relationTag: r })}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-group">
                <label className="field-label">自訂星群名稱</label>
                <input
                  type="text"
                  className="field-input"
                  placeholder="例如：家人圈、大學好友、設計夥伴"
                  value={editingProfile.customGroup ?? ''}
                  onChange={(e) =>
                    setEditingProfile({ ...editingProfile, customGroup: e.target.value })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">星辰標記色</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {TINT_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setEditingProfile({ ...editingProfile, avatarTint: hex })}
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: '50%',
                        background: hex,
                        border:
                          editingProfile.avatarTint === hex
                            ? '2px solid #FFF7E4'
                            : '1px solid rgba(255,255,255,0.2)',
                        cursor: 'pointer',
                      }}
                      aria-label={`選擇顏色 ${hex}`}
                    />
                  ))}
                </div>
              </div>

              <div className="field-group">
                <label className="field-label">私人備註</label>
                <textarea
                  rows={3}
                  className="field-textarea"
                  value={editingProfile.notes ?? ''}
                  onChange={(e) => setEditingProfile({ ...editingProfile, notes: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    onUpdateProfile({
                      ...editingProfile,
                      updatedAt: new Date().toISOString(),
                    });
                    setEditingProfile(null);
                  }}
                >
                  儲存變更
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setEditingProfile(null)}
                >
                  取消
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
