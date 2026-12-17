import { useMemo, useState } from 'react';
import { BookOpen, Search, Sparkles } from 'lucide-react';
import {
  ASPECT_KNOWLEDGE,
  WESTERN_HOUSE_KNOWLEDGE,
  WESTERN_PLANET_KNOWLEDGE,
  WESTERN_SIGN_KNOWLEDGE,
  ZIWEI_MUTAGEN_KNOWLEDGE,
  ZIWEI_PALACE_KNOWLEDGE,
  ZIWEI_STAR_KNOWLEDGE,
  type SymbolicEntry,
} from '../data/knowledge';
import { ZODIAC_SIGNS, computeWesternChart } from '../engines/western';
import { computeZiWeiChart, formatPalaceTitle } from '../engines/ziwei';
import type { BirthProfile, CalculationSettings } from '../types/archive';

interface CodexViewProps {
  profile: BirthProfile;
  settings: CalculationSettings;
}

type CodexTab =
  | 'ziwei-major'
  | 'ziwei-minor'
  | 'ziwei-palaces'
  | 'western-planets'
  | 'western-signs'
  | 'western-houses-aspects';

interface CodexItem {
  id: string;
  emblem: string;
  categoryLabel: string;
  entry: SymbolicEntry;
  inChartNote?: string;
}

const MAJOR_STAR_NAMES = [
  '紫微', '天機', '太陽', '武曲', '天同', '廉貞', '天府',
  '太陰', '貪狼', '巨門', '天相', '天梁', '七殺', '破軍',
];

const MINOR_STAR_NAMES = [
  '左輔', '右弼', '文昌', '文曲', '天魁', '天鉞', '祿存',
  '天馬', '擎羊', '陀羅', '火星', '鈴星', '地空', '地劫',
];

export function CodexView({ profile, settings }: CodexViewProps) {
  const [tab, setTab] = useState<CodexTab>('ziwei-major');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const ziwei = useMemo(
    () => computeZiWeiChart(profile, settings.ziwei, new Date()),
    [profile, settings.ziwei]
  );
  const western = useMemo(
    () => computeWesternChart(profile, settings.western),
    [profile, settings.western]
  );

  // Build lookup of where each Zi Wei star sits in the active profile's chart
  const ziweiStarPlacement = useMemo(() => {
    const map: Record<string, string> = {};
    ziwei.palaces.forEach((p) => {
      [...p.majorStars, ...p.minorStars].forEach((s) => {
        map[s.name] = `落於你的「${formatPalaceTitle(p.name)}」${s.brightness ? `（${s.brightness}）` : ''}${s.mutagen ? ` · 化${s.mutagen}` : ''}`;
      });
    });
    return map;
  }, [ziwei]);

  const items: CodexItem[] = useMemo(() => {
    if (tab === 'ziwei-major') {
      return MAJOR_STAR_NAMES.map((name) => ({
        id: `zw-major-${name}`,
        emblem: name.slice(0, 1),
        categoryLabel: '十四主星',
        entry: ZIWEI_STAR_KNOWLEDGE[name],
        inChartNote: ziweiStarPlacement[name],
      })).filter((x) => Boolean(x.entry));
    }
    if (tab === 'ziwei-minor') {
      return MINOR_STAR_NAMES.map((name) => ({
        id: `zw-minor-${name}`,
        emblem: name.slice(0, 1),
        categoryLabel: '輔佐／煞星',
        entry: ZIWEI_STAR_KNOWLEDGE[name],
        inChartNote: ziweiStarPlacement[name],
      })).filter((x) => Boolean(x.entry));
    }
    if (tab === 'ziwei-palaces') {
      const palaces = Object.entries(ZIWEI_PALACE_KNOWLEDGE).map(([k, entry]) => {
        const found = ziwei.palaces.find((p) => p.name === k);
        return {
          id: `zw-palace-${k}`,
          emblem: found?.earthlyBranch ?? k.slice(0, 1),
          categoryLabel: '紫微十二宮',
          entry,
          inChartNote: found
            ? `你的盤中位於「${found.heavenlyStem}${found.earthlyBranch}」 · ${
                found.majorStars.length > 0 ? found.majorStars.map((s) => s.name).join('・') : '空宮'
              }`
            : undefined,
        };
      });
      const mutagens = Object.entries(ZIWEI_MUTAGEN_KNOWLEDGE).map(([k, entry]) => {
        const m = ziwei.natalMutagens.find((x) => x.mutagen === k);
        return {
          id: `zw-mutagen-${k}`,
          emblem: k,
          categoryLabel: '生年四化',
          entry,
          inChartNote: m ? `你的生年化${k}：${m.starName}（${m.palaceName}宮）` : undefined,
        };
      });
      return [...palaces, ...mutagens];
    }
    if (tab === 'western-planets') {
      return western.planets.map((p) => ({
        id: `w-planet-${p.id}`,
        emblem: p.glyph,
        categoryLabel: p.isOuter ? '外行星／交點' : '古典星體',
        entry: WESTERN_PLANET_KNOWLEDGE[p.id],
        inChartNote: `你的本命盤：${p.sign.name} ${p.formattedDegree}${p.house ? ` · 第 ${p.house} 宮` : ''}${p.retrograde ? ' ℞' : ''}`,
      }));
    }
    if (tab === 'western-signs') {
      return ZODIAC_SIGNS.map((sign) => {
        const ps = western.planets.filter((p) => p.signIndex === sign.index);
        return {
          id: `w-sign-${sign.id}`,
          emblem: sign.glyph,
          categoryLabel: `${sign.elementName}象 · ${sign.modalityName}`,
          entry: WESTERN_SIGN_KNOWLEDGE[sign.id],
          inChartNote:
            ps.length > 0
              ? `你的落入行星：${ps.map((p) => p.name).join('、')}`
              : undefined,
        };
      });
    }
    // western-houses-aspects
    const houses = Object.entries(WESTERN_HOUSE_KNOWLEDGE).map(([num, entry]) => {
      const hNum = Number(num);
      const cusp = western.houses.find((h) => h.house === hNum);
      return {
        id: `w-house-${hNum}`,
        emblem: String(hNum),
        categoryLabel: '後天十二宮',
        entry,
        inChartNote: cusp ? `你的宮頭：${cusp.sign.name} ${cusp.formattedDegree}` : undefined,
      };
    });
    const aspects = Object.entries(ASPECT_KNOWLEDGE).map(([k, entry]) => {
      const count = western.aspects.filter((a) => a.type.id === k).length;
      return {
        id: `w-aspect-${k}`,
        emblem: k === 'conjunction' ? '☌' : k === 'sextile' ? '⚹' : k === 'square' ? '□' : k === 'trine' ? '△' : '☍',
        categoryLabel: '主要相位',
        entry,
        inChartNote: count > 0 ? `你的本命盤共有 ${count} 組此相位` : undefined,
      };
    });
    return [...houses, ...aspects];
  }, [tab, ziwei, western, ziweiStarPlacement]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.entry.title.toLowerCase().includes(q) ||
        i.entry.subtitle.toLowerCase().includes(q) ||
        i.entry.keywords.some((k) => k.toLowerCase().includes(q)) ||
        i.entry.summary.toLowerCase().includes(q)
    );
  }, [items, query]);

  const activeItem =
    filtered.find((i) => i.id === selectedId) ?? filtered[0] ?? null;

  return (
    <div className="phase2-stack animate-enter">
      <div>
        <div className="eyebrow">CELESTIAL CODEX · 星曜圖鑑與典藏知識館</div>
        <h1 className="workspace-h1" style={{ marginTop: 4 }}>
          星曜圖鑑
        </h1>
        <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--ink-muted)' }}>
          系統典藏紫微斗數與西洋占星的核心星曜、宮位、星座與相位，並自動標註正活躍於「{profile.name}」本命盤中的座標位置。
        </p>
      </div>

      {/* Category Tabs & Search */}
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
        <div className="segmented" style={{ flexWrap: 'wrap' }}>
          {(
            [
              ['ziwei-major', '紫微十四主星'],
              ['ziwei-minor', '紫微輔煞星'],
              ['ziwei-palaces', '紫微宮位與四化'],
              ['western-planets', '西占行星'],
              ['western-signs', '十二星座'],
              ['western-houses-aspects', '宮位與相位'],
            ] as Array<[CodexTab, string]>
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              className={`segmented-btn ${tab === k ? 'is-active' : ''}`}
              onClick={() => {
                setTab(k);
                setSelectedId(null);
              }}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', flex: '0 1 240px', width: '100%' }}>
          <Search
            size={14}
            color="var(--ink-muted)"
            style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            type="text"
            className="field-input"
            style={{ paddingLeft: 32, paddingTop: 7, paddingBottom: 7, fontSize: 13 }}
            placeholder="篩選圖鑑條目或關鍵字..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Master-Detail Codex Layout */}
      <div className="workspace-grid">
        <div className="codex-grid">
          {filtered.map((item) => {
            const isSel = activeItem?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`codex-card ${item.inChartNote ? 'is-in-chart' : ''}`}
                style={{
                  borderColor: isSel ? 'var(--brass-hairline-strong)' : undefined,
                  boxShadow: isSel ? '0 0 0 1px rgba(223,196,141,0.35)' : undefined,
                }}
                onClick={() => setSelectedId(item.id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span
                    className="astro-glyph font-serif-zh"
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: '50%',
                      border: '1px solid var(--brass-hairline-mid)',
                      background: 'rgba(223,196,141,0.1)',
                      color: 'var(--gold-bright)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 16,
                    }}
                  >
                    {item.emblem}
                  </span>
                  <span className="tag tag-muted">{item.categoryLabel}</span>
                </div>

                <div>
                  <div className="font-serif-zh" style={{ fontSize: 16, fontWeight: 600, color: 'var(--ink-ivory)' }}>
                    {item.entry.title}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 2 }}>
                    {item.entry.subtitle}
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {item.entry.keywords.slice(0, 3).map((kw) => (
                    <span key={kw} className="tag tag-muted" style={{ fontSize: 10 }}>
                      {kw}
                    </span>
                  ))}
                </div>

                {item.inChartNote && (
                  <div
                    style={{
                      marginTop: 'auto',
                      paddingTop: 6,
                      borderTop: '1px dashed rgba(223,196,141,0.18)',
                      fontSize: 11,
                      color: 'var(--gold-champagne)',
                    }}
                  >
                    <Sparkles size={10} style={{ verticalAlign: '-1px', marginRight: 4 }} />
                    {item.inChartNote}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Right Detail Specimen Card */}
        {activeItem && (
          <aside className="folio-panel folio-fiducial inspector-panel animate-enter">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="eyebrow">
                <BookOpen size={11} style={{ verticalAlign: '-1px', marginRight: 5 }} />
                CODEX ENTRY · 圖鑑詳解
              </span>
              <span className="tag">{activeItem.categoryLabel}</span>
            </div>

            <div>
              <h2 className="inspector-title">
                <span className="astro-glyph" style={{ marginRight: 6 }}>
                  {activeItem.emblem}
                </span>
                {activeItem.entry.title}
              </h2>
              <p className="inspector-subtitle">{activeItem.entry.subtitle}</p>
            </div>

            {activeItem.inChartNote && (
              <div className="inspector-synthesis-box">
                <strong style={{ color: 'var(--gold-bright)' }}>{profile.name} 的本命盤對應：</strong>
                {activeItem.inChartNote}
              </div>
            )}

            <div className="inspector-keywords">
              {activeItem.entry.keywords.map((kw) => (
                <span key={kw} className="tag tag-muted">
                  {kw}
                </span>
              ))}
            </div>

            <hr className="hairline-divider" />

            <div className="inspector-section">
              <div className="inspector-section-heading">核心象意與原型</div>
              <p className="inspector-body">{activeItem.entry.summary}</p>
            </div>

            <div className="inspector-section">
              <div className="inspector-section-heading">日常展現與內在張力</div>
              <p className="inspector-body">{activeItem.entry.manifestation}</p>
            </div>

            <div className="inspector-tip-box">
              <strong style={{ color: 'var(--gold-champagne)' }}>觀盤切角：</strong>
              {activeItem.entry.readingTip}
            </div>

            <div className="inspector-reflection">
              <div className="inspector-reflection-label">SELF-INQUIRY · 延伸思考</div>
              <p className="inspector-reflection-intro">{activeItem.entry.reflectionIntro}</p>
              <p style={{ fontWeight: 500 }}>{activeItem.entry.reflection}</p>
              <div className="reflection-examples-wrap">
                <span style={{ fontSize: 11.5, color: 'var(--gold-champagne)' }}>參考思考方向：</span>
                <ul className="reflection-examples-list">
                  {activeItem.entry.reflectionExamples.map((ex, i) => (
                    <li key={i} className="reflection-example-item">
                      {ex}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
