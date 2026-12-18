import { useMemo, useRef, useState } from 'react';
import {
  Compass,
  Edit3,
  FolderPlus,
  GitCompare,
  LayoutGrid,
  Link2,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { computeWesternChart, type ZodiacElement } from '../engines/western';
import { computeZiWeiChart, formatPalaceTitle } from '../engines/ziwei';
import { SAMPLE_PROFILES } from '../storage/archiveStorage';
import type {
  BirthProfile,
  CalculationSettings,
  ConstellationLink,
  ConstellationState,
} from '../types/archive';
import { formatZhDateTime } from '../utils/formatters';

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
type ConstellationGrouping = 'free' | 'group' | 'relation' | 'zodiac' | 'element' | 'ziwei' | 'decade';
type StarColorMode = 'element' | 'zodiac' | 'custom';

const DEFAULT_STAR_GROUPS = ['家人', '朋友', '同事', '戀人', '樂團夥伴', '軍中同袍'];
const RELATION_PRESETS = ['本人檔案', '家人', '戀人', '伴侶', '摯友', '朋友', '同事', '樂團夥伴', '軍中同袍'];
const LINK_CATEGORIES = ['家人', '朋友', '戀人', '同事', '樂團夥伴', '軍中同袍', '自訂'];
const TINT_PRESETS = ['#DFC48D', '#7FB2D9', '#88B392', '#D48C86', '#C8A86B', '#B09BC4'];

const ELEMENT_COLORS: Record<ZodiacElement, string> = {
  fire: '#D4836A',
  earth: '#C9AE74',
  air: '#7FB2D9',
  water: '#75A9A6',
};

const ZODIAC_COLORS: string[] = [
  '#D97C67', '#C8AE74', '#86B5D9', '#75A9A6',
  '#DFB56B', '#A9B886', '#98A8D6', '#A87EA6',
  '#D69168', '#9BA892', '#7BAED4', '#859BC4',
];

const RELATION_COLOR_MAP: Record<string, string> = {
  本人檔案: '#DFC48D',
  戀人: '#D48C86',
  伴侶: '#D48C86',
  家人: '#C8A86B',
  摯友: '#7FB2D9',
  朋友: '#7FB2D9',
  夥伴: '#88B392',
  樂團夥伴: '#B09BC4',
  軍中同袍: '#88B392',
  同事: '#88B392',
};

const ELEMENT_POSITIONS: Record<ZodiacElement, { x: number; y: number; label: string }> = {
  fire: { x: 25, y: 28, label: '火象星域' },
  earth: { x: 75, y: 28, label: '土象星域' },
  air: { x: 25, y: 74, label: '風象星域' },
  water: { x: 75, y: 74, label: '水象星域' },
};

function getProfileGroups(p: BirthProfile): string[] {
  const list = new Set<string>();
  if (Array.isArray(p.groups)) {
    p.groups.forEach((g) => {
      if (g.trim()) list.add(g.trim());
    });
  }
  if (p.customGroup && p.customGroup.trim()) {
    list.add(p.customGroup.trim());
  }
  if (list.size === 0 && p.relationTag && p.relationTag !== '本人檔案') {
    list.add(p.relationTag);
  }
  return Array.from(list);
}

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
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  // Custom group creation
  const [newGroupInput, setNewGroupInput] = useState('');

  // Edit profile modal state
  const [editingProfile, setEditingProfile] = useState<BirthProfile | null>(null);

  // Constellation states
  const [grouping, setGrouping] = useState<ConstellationGrouping>('free');
  const [colorMode, setColorMode] = useState<StarColorMode>('element');
  const [selectedStarIds, setSelectedStarIds] = useState<string[]>([]);
  const [linkMeaning, setLinkMeaning] = useState('');
  const [linkCategory, setLinkCategory] = useState('朋友');
  const [linkColor, setLinkColor] = useState('#DFC48D');
  const [editingLinkId, setEditingLinkId] = useState<string | null>(null);

  // Constellation pan & zoom
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panOriginRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const didDragStarRef = useRef(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  // All available star clusters (default presets + custom + existing profile groups)
  const allGroups = useMemo(() => {
    const set = new Set<string>(DEFAULT_STAR_GROUPS);
    (constellation.customGroups ?? []).forEach((g) => {
      if (g.trim()) set.add(g.trim());
    });
    profiles.forEach((p) => {
      getProfileGroups(p).forEach((g) => set.add(g));
      if (p.relationTag) set.add(p.relationTag);
    });
    return Array.from(set);
  }, [profiles, constellation.customGroups]);

  // Precompute deterministic chart summaries for all saved profiles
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
        groups: getProfileGroups(p),
        sunSign: sun?.sign,
        moonSign: moon?.sign,
        ascSign: w.ascendant?.sign ?? null,
        ziweiMajor,
        ziweiLeadStar: soulPalace?.majorStars[0]?.name ?? '空宮',
        bodyPalaceName: bodyPalace ? formatPalaceTitle(bodyPalace.name) : z.bodyBranch,
        fiveElementsClass: z.fiveElementsClass,
        birthDecade: `${Math.floor(Number(p.birthDate.slice(0, 4)) / 10) * 10}s`,
      };
    });
  }, [profiles, settings]);

  const filteredProfiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedProfiles.filter(({ profile, groups, ziweiMajor, sunSign }) => {
      if (onlyFavorites && !profile.isFavorite) return false;
      if (
        groupFilter !== 'all' &&
        !groups.includes(groupFilter) &&
        profile.relationTag !== groupFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        profile.name.toLowerCase().includes(q) ||
        (profile.relationTag ?? '').toLowerCase().includes(q) ||
        groups.some((g) => g.toLowerCase().includes(q)) ||
        (profile.notes ?? '').toLowerCase().includes(q) ||
        ziweiMajor.toLowerCase().includes(q) ||
        (sunSign?.name ?? '').toLowerCase().includes(q)
      );
    });
  }, [enrichedProfiles, search, groupFilter, onlyFavorites]);

  const filteredIdSet = useMemo(
    () => new Set(filteredProfiles.map((x) => x.profile.id)),
    [filteredProfiles]
  );

  // Compute star coordinates & data-driven visual color for Constellation view
  const starCoordinates = useMemo(() => {
    const coords: Record<
      string,
      { x: number; y: number; color: string; clusterLabel?: string }
    > = {};
    const total = enrichedProfiles.length || 1;

    enrichedProfiles.forEach((item, idx) => {
      const { profile, sunSign } = item;

      // Data-driven star color based on active color mode (never random)
      const color =
        colorMode === 'element'
          ? ELEMENT_COLORS[sunSign?.element ?? 'fire']
          : colorMode === 'zodiac'
            ? ZODIAC_COLORS[(sunSign?.index ?? idx) % 12]
            : profile.avatarTint ||
              (profile.relationTag && RELATION_COLOR_MAP[profile.relationTag]) ||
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
        const keyOf = (e: (typeof enrichedProfiles)[number]) =>
          grouping === 'group'
            ? e.groups[0] || e.profile.relationTag || '未分群'
            : grouping === 'relation'
              ? e.profile.relationTag || '未分類'
              : grouping === 'ziwei'
                ? e.ziweiLeadStar
                : e.birthDecade;

        const groupKey = keyOf(item);
        const distinctKeys = Array.from(new Set(enrichedProfiles.map(keyOf)));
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
  }, [enrichedProfiles, grouping, colorMode, constellation.positions]);

  // Convert screen pointer coordinates into SVG 0..100 coordinates accounting for zoom & pan
  const clientToSvgCoord = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 50, y: 50 };
    const rect = svg.getBoundingClientRect();
    const vbWidth = 100 / zoom;
    const vbHeight = 100 / zoom;
    const vbX = 50 - vbWidth / 2 - pan.x;
    const vbY = 50 - vbHeight / 2 - pan.y;
    const normX = (clientX - rect.left) / rect.width;
    const normY = (clientY - rect.top) / rect.height;
    return {
      x: Math.max(4, Math.min(96, vbX + normX * vbWidth)),
      y: Math.max(6, Math.min(94, vbY + normY * vbHeight)),
    };
  };

  const handleStarPointerDown = (id: string, e: React.PointerEvent) => {
    e.stopPropagation();
    didDragStarRef.current = false;
    if (grouping === 'free') {
      setDraggingId(id);
    }
  };

  const handleStarClick = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (didDragStarRef.current) {
      didDragStarRef.current = false;
      return;
    }
    setEditingLinkId(null);
    setSelectedStarIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    setIsPanning(true);
    panOriginRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingId && grouping === 'free') {
      didDragStarRef.current = true;
      const pt = clientToSvgCoord(e.clientX, e.clientY);
      onUpdateConstellation({
        ...constellation,
        positions: {
          ...constellation.positions,
          [draggingId]: { x: Number(pt.x.toFixed(1)), y: Number(pt.y.toFixed(1)) },
        },
      });
      return;
    }

    if (isPanning && panOriginRef.current && svgRef.current) {
      const rect = svgRef.current.getBoundingClientRect();
      const dxSvg = ((e.clientX - panOriginRef.current.x) / rect.width) * (100 / zoom);
      const dySvg = ((e.clientY - panOriginRef.current.y) / rect.height) * (100 / zoom);
      setPan({
        x: Math.max(-45, Math.min(45, panOriginRef.current.panX + dxSvg)),
        y: Math.max(-45, Math.min(45, panOriginRef.current.panY + dySvg)),
      });
    }
  };

  const handleSvgPointerUp = () => {
    setDraggingId(null);
    setIsPanning(false);
    panOriginRef.current = null;
  };

  const handleCreateOrUpdateLink = () => {
    if (selectedStarIds.length !== 2) return;
    const [a, b] = selectedStarIds;
    const meaning = linkMeaning.trim() || linkCategory || '重要連結';

    const nextLink: ConstellationLink = {
      id: editingLinkId ?? `link-${Date.now()}`,
      fromProfileId: a,
      toProfileId: b,
      meaning,
      color: linkColor,
      category: linkCategory,
    };

    const nextLinks = [
      ...constellation.links.filter(
        (l) =>
          l.id !== editingLinkId &&
          !(
            (l.fromProfileId === a && l.toProfileId === b) ||
            (l.fromProfileId === b && l.toProfileId === a)
          )
      ),
      nextLink,
    ];
    onUpdateConstellation({ ...constellation, links: nextLinks });
    setLinkMeaning('');
    setEditingLinkId(null);
  };

  const handleEditExistingLink = (link: ConstellationLink) => {
    setSelectedStarIds([link.fromProfileId, link.toProfileId]);
    setLinkMeaning(link.meaning);
    setLinkCategory(link.category ?? '自訂');
    setLinkColor(link.color ?? '#DFC48D');
    setEditingLinkId(link.id);
  };

  const handleDeleteLink = (id: string) => {
    onUpdateConstellation({
      ...constellation,
      links: constellation.links.filter((l) => l.id !== id),
    });
    if (editingLinkId === id) {
      setEditingLinkId(null);
      setLinkMeaning('');
    }
  };

  const handleAddCustomGroup = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newGroupInput.trim();
    if (!name) return;
    const existing = constellation.customGroups ?? [];
    if (!existing.includes(name) && !DEFAULT_STAR_GROUPS.includes(name)) {
      onUpdateConstellation({
        ...constellation,
        customGroups: [...existing, name],
      });
    }
    setGroupFilter(name);
    setNewGroupInput('');
  };

  const toggleProfileGroup = (profile: BirthProfile, groupName: string) => {
    const current = getProfileGroups(profile);
    const nextGroups = current.includes(groupName)
      ? current.filter((g) => g !== groupName)
      : [...current, groupName];
    onUpdateProfile({
      ...profile,
      groups: nextGroups,
      customGroup: nextGroups[0] ?? undefined,
      updatedAt: new Date().toISOString(),
    });
  };

  const missingSamples = SAMPLE_PROFILES.filter(
    (s) => !profiles.some((p) => p.id === s.id)
  );

  // Active dossier when 1 star is focused in Constellation View
  const focusedStarEntry =
    selectedStarIds.length >= 1
      ? enrichedProfiles.find((x) => x.profile.id === selectedStarIds[selectedStarIds.length - 1]) ?? null
      : null;

  const vbSize = 100 / zoom;
  const vbX = 50 - vbSize / 2 - pan.x;
  const vbY = 50 - vbSize / 2 - pan.y;

  return (
    <div className="phase2-stack animate-enter">
      {/* Header */}
      <div className="workspace-header" style={{ marginBottom: 0 }}>
        <div>
          <div className="eyebrow">群星名冊與關係星系</div>
          <h1 className="workspace-h1" style={{ marginTop: 4 }}>
            群星名冊（{profiles.length} 位星籍人物）
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--ink-muted)' }}>
            將收藏的每一位人物化為私人宇宙裡的星辰：自由建立多個星群、排列星系、標註自訂關係線，或點選兩人直接進入雙星交會。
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

          <button type="button" className="btn btn-ceremony btn-sm" onClick={onOpenNewProfileCeremony}>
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

      {/* Shared Search, Multi-Group Star Cluster Filter & Create Group Bar */}
      <div
        className="folio-panel surface-warm"
        style={{
          padding: '16px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ position: 'relative', flex: '1 1 240px' }}>
            <Search
              size={14}
              color="var(--ink-muted)"
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              id="roster-search-input"
              className="field-input"
              style={{ paddingLeft: 32, paddingTop: 8, paddingBottom: 8, fontSize: 13 }}
              placeholder="搜尋姓名、星群標籤、太陽星座、紫微主星或備註..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <form
            onSubmit={handleAddCustomGroup}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <input
              type="text"
              id="new-star-group-input"
              className="field-input"
              style={{ width: 162, padding: '7px 11px', fontSize: 12.5 }}
              placeholder="建立新星群（如樂團）"
              value={newGroupInput}
              onChange={(e) => setNewGroupInput(e.target.value)}
            />
            <button type="submit" id="add-star-group-btn" className="btn btn-sm">
              <FolderPlus size={13} /> 新增星群
            </button>
          </form>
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
            className={`filter-pill ${groupFilter === 'all' ? 'is-on' : ''}`}
            onClick={() => setGroupFilter('all')}
          >
            全部星系（{profiles.length}）
          </button>
          {allGroups.map((g) => (
            <button
              key={g}
              type="button"
              className={`filter-pill ${groupFilter === g ? 'is-on' : ''}`}
              onClick={() => setGroupFilter(g)}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {/* =================================================================
          Mode A: Art Catalogue Archive Plates
         ================================================================= */}
      {displayMode === 'cards' && (
        <div className="roster-grid">
          {filteredProfiles.map(
            ({ profile, groups, sunSign, moonSign, ascSign, ziweiMajor, bodyPalaceName }) => {
              const isCurrent = profile.id === activeProfileId;
              const partnerCandidate = profiles.find((other) => other.id !== profile.id);

              return (
                <article
                  key={profile.id}
                  className={`folio-panel roster-card ${isCurrent ? 'is-current' : ''}`}
                >
                  <div className="roster-card-head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
                      <span
                        className="profile-avatar-dot"
                        style={{ width: 40, height: 40, fontSize: 16, borderRadius: 10, background: profile.avatarTint }}
                      >
                        {profile.name.slice(0, 1)}
                      </span>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                          <h2 className="font-serif-zh" style={{ margin: 0, fontSize: 20, letterSpacing: '0.06em' }}>
                            {profile.name}
                          </h2>
                          {profile.relationTag && <span className="tag">{profile.relationTag}</span>}
                          {groups
                            .filter((g) => g !== profile.relationTag)
                            .map((g) => (
                              <span key={g} className="tag tag-muted">
                                {g}
                              </span>
                            ))}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                          <span className="font-mono-num">
                            {formatZhDateTime(profile.birthDate, profile.birthTime, profile.timeUnknown)}
                          </span>{' '}
                          · {profile.birthPlace.name}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() =>
                        onUpdateProfile({
                          ...profile,
                          isFavorite: !profile.isFavorite,
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      aria-label={profile.isFavorite ? '取消常用收藏' : '加入常用收藏'}
                      title={profile.isFavorite ? '已加入常用收藏' : '加入常用收藏'}
                    >
                      <Star
                        size={14}
                        fill={profile.isFavorite ? '#DFC48D' : 'none'}
                        color={profile.isFavorite ? '#DFC48D' : 'var(--ink-muted)'}
                      />
                    </button>
                  </div>

                  {/* Key Eastern & Western Signature */}
                  <div className="roster-signature-grid">
                    <div className="roster-sig-cell">
                      <span className="roster-sig-label">太陽／月亮／上升</span>
                      <span className="roster-sig-val">
                        <span className="astro-glyph">{sunSign?.glyph}</span> {sunSign?.name ?? '—'} ·{' '}
                        <span className="astro-glyph">{moonSign?.glyph}</span> {moonSign?.name ?? '—'} ·{' '}
                        {ascSign ? (
                          <>
                            <span className="astro-glyph">{ascSign.glyph}</span> {ascSign.name}
                          </>
                        ) : (
                          '時辰不明'
                        )}
                      </span>
                    </div>
                    <div className="roster-sig-cell">
                      <span className="roster-sig-label">紫微命宮主星 · 身宮</span>
                      <span className="roster-sig-val">
                        {ziweiMajor} · 身宮{bodyPalaceName}
                      </span>
                    </div>
                  </div>

                  {profile.notes && (
                    <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-secondary)', lineHeight: 1.7 }}>
                      {profile.notes}
                    </p>
                  )}

                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 'auto' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onSelectProfile(profile.id)}
                    >
                      <Compass size={13} /> {isCurrent ? '查看命盤' : '切換觀測'}
                    </button>

                    {partnerCandidate && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() =>
                          onStartSynastry(
                            activeProfileId && activeProfileId !== profile.id
                              ? activeProfileId
                              : partnerCandidate.id,
                            profile.id
                          )
                        }
                      >
                        <GitCompare size={13} /> 合盤
                      </button>
                    )}

                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() =>
                        setEditingProfile({
                          ...profile,
                          groups: getProfileGroups(profile),
                        })
                      }
                    >
                      <Edit3 size={13} /> 編輯
                    </button>

                    {profiles.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ marginLeft: 'auto', padding: '6px 8px' }}
                        onClick={() => onDeleteProfile(profile.id)}
                        aria-label={`刪除 ${profile.name}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </article>
              );
            }
          )}
        </div>
      )}

      {/* =================================================================
          Mode B: Deepened Interactive Constellation Star Network (星空關係網)
         ================================================================= */}
      {displayMode === 'constellation' && (
        <section className="folio-panel phase2-card">
          <div className="constellation-toolbar-row">
            <div>
              <div className="eyebrow">互動式群星關係網</div>
              <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--ink-muted)' }}>
                單擊星辰檢視摘要、雙擊進入個人命盤、拖曳星辰自由排列（背景拖曳可平移星空）；外圈金環標示紫微命宮主星。親疏與連線完全由你自行定義。
              </p>
            </div>

            {/* Zoom & Pan Reset Controls */}
            <div className="viewport-zoom-controls">
              <button
                type="button"
                id="constellation-zoom-out"
                className="btn btn-ghost btn-sm"
                onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.18).toFixed(2))))}
                aria-label="縮小星圖"
              >
                <ZoomOut size={14} />
              </button>
              <span className="viewport-scale-label font-mono-num">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                id="constellation-zoom-in"
                className="btn btn-ghost btn-sm"
                onClick={() => setZoom((z) => Math.min(2, Number((z + 0.18).toFixed(2))))}
                aria-label="放大星圖"
              >
                <ZoomIn size={14} />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                aria-label="重置星空視角"
                title="重置縮放與平移"
              >
                <RotateCcw size={13} />
              </button>
            </div>
          </div>

          {/* Grouping & Color Encoding Controls */}
          <div className="constellation-toolbar-row">
            <div className="segmented" role="group" aria-label="星空分類視圖">
              {(
                [
                  ['free', '自由排列'],
                  ['group', '星系分群'],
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
                  id={`constellation-group-${k}`}
                  className={`segmented-btn ${grouping === k ? 'is-active' : ''}`}
                  onClick={() => setGrouping(k)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="segmented" role="group" aria-label="星辰色彩對應模式">
              {(
                [
                  ['element', '四元素色'],
                  ['zodiac', '太陽星座色'],
                  ['custom', '自訂分類色'],
                ] as Array<[StarColorMode, string]>
              ).map(([m, lbl]) => (
                <button
                  key={m}
                  type="button"
                  id={`constellation-color-${m}`}
                  className={`segmented-btn ${colorMode === m ? 'is-active' : ''}`}
                  onClick={() => setColorMode(m)}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Pan & Zoom SVG Starfield */}
          <div className={`constellation-stage ${isPanning ? 'is-panning' : ''}`}>
            <svg
              ref={svgRef}
              viewBox={`${vbX.toFixed(2)} ${vbY.toFixed(2)} ${vbSize.toFixed(2)} ${vbSize.toFixed(2)}`}
              preserveAspectRatio="xMidYMid meet"
              className="constellation-svg"
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleSvgPointerMove}
              onPointerUp={handleSvgPointerUp}
              onPointerLeave={handleSvgPointerUp}
            >
              {/* Faint observatory celestial reference circles */}
              <circle cx="50" cy="50" r="39" fill="none" stroke="rgba(223,196,141,0.11)" strokeWidth="0.18" strokeDasharray="0.8 1.2" />
              <circle cx="50" cy="50" r="24" fill="none" stroke="rgba(223,196,141,0.08)" strokeWidth="0.15" />
              <line x1="50" y1="5" x2="50" y2="95" stroke="rgba(223,196,141,0.06)" strokeWidth="0.15" />
              <line x1="5" y1="50" x2="95" y2="50" stroke="rgba(223,196,141,0.06)" strokeWidth="0.15" />

              {/* Quadrant labels in Four Elements view */}
              {grouping === 'element' &&
                Object.values(ELEMENT_POSITIONS).map((q) => (
                  <text
                    key={q.label}
                    x={q.x}
                    y={q.y - 14}
                    textAnchor="middle"
                    fill="rgba(223,196,141,0.46)"
                    fontSize="2.4"
                    fontFamily="var(--font-serif-zh)"
                  >
                    {q.label}
                  </text>
                ))}

              {/* User-defined Relationship Links (editable color, label & category) */}
              {constellation.links.map((link) => {
                const a = starCoordinates[link.fromProfileId];
                const b = starCoordinates[link.toProfileId];
                if (!a || !b) return null;
                const mx = (a.x + b.x) / 2;
                const my = (a.y + b.y) / 2;
                const strokeColor = link.color || '#DFC48D';
                const isEditing = editingLinkId === link.id;
                return (
                  <g
                    key={link.id}
                    style={{ cursor: 'pointer' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleEditExistingLink(link);
                    }}
                  >
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke="transparent"
                      strokeWidth="2.2"
                    />
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={strokeColor}
                      strokeOpacity={isEditing ? 0.95 : 0.62}
                      strokeWidth={isEditing ? 0.55 : 0.3}
                      strokeDasharray="1.1 0.6"
                    />
                    <text
                      x={mx}
                      y={my - 1.2}
                      textAnchor="middle"
                      fill={strokeColor}
                      fontSize="2.05"
                      fontFamily="var(--font-sans)"
                    >
                      {link.meaning}
                    </text>
                  </g>
                );
              })}

              {/* Person Star Nodes with Outer Zi Wei Orbital Ring */}
              {enrichedProfiles.map(({ profile, sunSign, ziweiLeadStar }) => {
                const pt = starCoordinates[profile.id];
                if (!pt) return null;
                const isSelected = selectedStarIds.includes(profile.id);
                const matchesFilter = filteredIdSet.has(profile.id);
                return (
                  <g
                    key={profile.id}
                    id={`constellation-star-${profile.id}`}
                    className="constellation-star-node"
                    opacity={matchesFilter ? 1 : 0.2}
                    onPointerDown={(e) => handleStarPointerDown(profile.id, e)}
                    onClick={(e) => handleStarClick(profile.id, e)}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      onSelectProfile(profile.id);
                    }}
                  >
                    <title>
                      {profile.name}｜太陽{sunSign?.name ?? '—'}｜紫微命宮：{ziweiLeadStar}（雙擊進入個人命盤）
                    </title>

                    {/* Outer Zi Wei signature brass orbital ring */}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 4.3 : 3.4}
                      fill="none"
                      stroke={isSelected ? '#FFF4D8' : 'rgba(223, 196, 141, 0.45)'}
                      strokeWidth={isSelected ? 0.34 : 0.2}
                      strokeDasharray={isSelected ? '1.1 0.55' : '2.2 0.9'}
                    />

                    {/* Soft starlight halo */}
                    <circle cx={pt.x} cy={pt.y} r="2.7" fill={pt.color} opacity="0.22" />

                    {/* Star core */}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 1.95 : 1.6}
                      fill={pt.color}
                      stroke="#FFF7E4"
                      strokeWidth="0.22"
                    />

                    {/* Name & Zi Wei Outer Ring Characteristic Label */}
                    <text
                      x={pt.x}
                      y={pt.y + 5.6}
                      textAnchor="middle"
                      fill="#F5EFE3"
                      fontSize="2.55"
                      fontFamily="var(--font-serif-zh)"
                    >
                      {profile.name}
                    </text>
                    <text
                      x={pt.x}
                      y={pt.y + 8.1}
                      textAnchor="middle"
                      fill="rgba(223, 196, 141, 0.78)"
                      fontSize="1.75"
                    >
                      {ziweiLeadStar} · {sunSign?.name ?? ''}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selection Action Bar & Custom Link Builder/Editor */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              padding: '16px 18px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-recessed)',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12.5 }}>
                <span style={{ color: 'var(--ink-muted)' }}>已選星辰（{selectedStarIds.length}/2）：</span>
                {selectedStarIds.length === 0 && (
                  <span style={{ color: 'var(--ink-secondary)' }}>
                    單擊星辰查看星籍摘要 · 雙擊進入個人命盤 · 選取兩顆建立星線或合盤
                  </span>
                )}
                {selectedStarIds.map((id) => {
                  const p = profiles.find((x) => x.id === id);
                  return p ? (
                    <span key={id} className="tag">
                      {p.name}
                    </span>
                  ) : null;
                })}
                {selectedStarIds.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setSelectedStarIds([]);
                      setEditingLinkId(null);
                    }}
                  >
                    清除選取
                  </button>
                )}
              </div>

              {selectedStarIds.length === 2 && (
                <button
                  type="button"
                  id="constellation-start-synastry-btn"
                  className="btn btn-ceremony btn-sm"
                  style={{ padding: '7px 14px' }}
                  onClick={() => onStartSynastry(selectedStarIds[0], selectedStarIds[1])}
                >
                  <GitCompare size={14} /> 進入雙星交會
                </button>
              )}
            </div>

            {selectedStarIds.length === 2 && (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 8,
                  alignItems: 'center',
                  paddingTop: 8,
                  borderTop: '1px solid rgba(223, 196, 141, 0.14)',
                }}
              >
                <span style={{ fontSize: 12, color: 'var(--gold-champagne)' }}>
                  {editingLinkId ? '編輯關係連線：' : '建立關係連線：'}
                </span>
                <input
                  type="text"
                  id="constellation-link-meaning"
                  className="field-input"
                  style={{ width: 165, padding: '6px 9px', fontSize: 12.5 }}
                  placeholder="自訂關係名稱（如摯友）"
                  value={linkMeaning}
                  onChange={(e) => setLinkMeaning(e.target.value)}
                />
                <select
                  aria-label="連線類別"
                  className="field-select"
                  style={{ width: 112, padding: '6px 8px', fontSize: 12.5 }}
                  value={linkCategory}
                  onChange={(e) => setLinkCategory(e.target.value)}
                >
                  {LINK_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  {TINT_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      className={`color-dot-btn ${linkColor === hex ? 'is-active' : ''}`}
                      style={{ background: hex }}
                      onClick={() => setLinkColor(hex)}
                      aria-label={`連線顏色 ${hex}`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  id="constellation-save-link-btn"
                  className="btn btn-sm"
                  onClick={handleCreateOrUpdateLink}
                >
                  <Link2 size={13} /> {editingLinkId ? '更新星線' : '建立星線'}
                </button>
              </div>
            )}
          </div>

          {/* Single-click Inline Star Dossier Card */}
          {focusedStarEntry && (
            <div className="constellation-dossier animate-enter" id="constellation-dossier">
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span
                    className="profile-avatar-dot"
                    style={{ width: 32, height: 32, fontSize: 14, background: focusedStarEntry.profile.avatarTint }}
                  >
                    {focusedStarEntry.profile.name.slice(0, 1)}
                  </span>
                  <div>
                    <strong className="font-serif-zh" style={{ fontSize: 16, color: 'var(--ink-ivory)' }}>
                      {focusedStarEntry.profile.name}
                    </strong>
                    <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                      太陽 {focusedStarEntry.sunSign?.name ?? '—'} · 月亮 {focusedStarEntry.moonSign?.name ?? '—'} · 紫微命宮 {focusedStarEntry.ziweiMajor}（{focusedStarEntry.fiveElementsClass}）
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onSelectProfile(focusedStarEntry.profile.id)}
                  >
                    <Compass size={13} /> 進入個人命盤
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      setEditingProfile({
                        ...focusedStarEntry.profile,
                        groups: focusedStarEntry.groups,
                      })
                    }
                  >
                    <Edit3 size={13} /> 編輯星籍
                  </button>
                </div>
              </div>

              {/* Quick Multi-Group Toggle directly inside Dossier */}
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>所屬星群（可複選）：</span>
                {allGroups.map((g) => {
                  const active = focusedStarEntry.groups.includes(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      className={`filter-pill ${active ? 'is-on' : ''}`}
                      onClick={() => toggleProfileGroup(focusedStarEntry.profile, g)}
                    >
                      {g}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Existing Custom Links Pill List (click to edit, × to remove) */}
          {constellation.links.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>已建立星線（點擊可編輯）：</span>
              {constellation.links.map((l) => {
                const nameA = profiles.find((p) => p.id === l.fromProfileId)?.name ?? '?';
                const nameB = profiles.find((p) => p.id === l.toProfileId)?.name ?? '?';
                return (
                  <span
                    key={l.id}
                    className="tag"
                    style={{
                      borderColor: l.color || undefined,
                      cursor: 'pointer',
                    }}
                    onClick={() => handleEditExistingLink(l)}
                  >
                    <span style={{ color: l.color || 'var(--gold-champagne)', marginRight: 4 }}>●</span>
                    {nameA} — {l.meaning}
                    {l.category ? `（${l.category}）` : ''} — {nameB}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteLink(l.id);
                      }}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: 'inherit',
                        cursor: 'pointer',
                        padding: 0,
                        marginLeft: 6,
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

      {/* Inline Edit Profile Modal (with Multi-Group Star Clusters) */}
      {editingProfile && (
        <div
          className="glossary-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingProfile(null)}
        >
          <div
            className="folio-panel glossary-drawer-sheet animate-enter"
            style={{ width: 'min(460px, 94vw)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="glossary-drawer-header">
              <div>
                <div className="eyebrow">編輯星籍資料</div>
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
                <label className="field-label">主要關係標籤</label>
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
                <label className="field-label">所屬星系分群（同一人物可同時屬於多個群組）</label>
                <div className="group-chip-picker">
                  {allGroups.map((g) => {
                    const current = editingProfile.groups ?? [];
                    const active = current.includes(g);
                    return (
                      <button
                        key={g}
                        type="button"
                        className={`filter-pill ${active ? 'is-on' : ''}`}
                        onClick={() => {
                          const next = active
                            ? current.filter((x) => x !== g)
                            : [...current, g];
                          setEditingProfile({
                            ...editingProfile,
                            groups: next,
                            customGroup: next[0] ?? undefined,
                          });
                        }}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="field-group">
                <label className="field-label">自訂星辰色（於「自訂分類色」模式下顯示）</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {TINT_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      className={`color-dot-btn ${editingProfile.avatarTint === hex ? 'is-active' : ''}`}
                      onClick={() => setEditingProfile({ ...editingProfile, avatarTint: hex })}
                      style={{ width: 24, height: 24, background: hex }}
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
