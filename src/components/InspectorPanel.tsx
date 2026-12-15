import { BookOpen, Compass, Sparkles } from 'lucide-react';
import {
  ASPECT_KNOWLEDGE,
  WESTERN_HOUSE_KNOWLEDGE,
  WESTERN_PLANET_KNOWLEDGE,
  ZIWEI_MUTAGEN_KNOWLEDGE,
  ZIWEI_PALACE_KNOWLEDGE,
  ZIWEI_STAR_KNOWLEDGE,
  getBrightnessDescription,
} from '../data/knowledge';
import type {
  ChartAspect,
  HouseCusp,
  PlanetPosition,
  ZodiacSignInfo,
} from '../engines/western';
import type { ZiWeiPalaceData, ZiWeiStarData } from '../engines/ziwei';

export type InspectionTarget =
  | { kind: 'ziwei-palace'; palace: ZiWeiPalaceData; sanFangPalaces: ZiWeiPalaceData[] }
  | { kind: 'ziwei-star'; star: ZiWeiStarData; palace: ZiWeiPalaceData }
  | { kind: 'ziwei-mutagen'; mutagen: '祿' | '權' | '科' | '忌'; starName: string; palace: ZiWeiPalaceData }
  | { kind: 'western-planet'; planet: PlanetPosition; aspects: ChartAspect[] }
  | { kind: 'western-house'; house: HouseCusp; planetsInHouse: PlanetPosition[] }
  | { kind: 'western-aspect'; aspect: ChartAspect }
  | { kind: 'western-sign'; sign: ZodiacSignInfo; planetsInSign: PlanetPosition[] };

interface InspectorPanelProps {
  target: InspectionTarget | null;
  onSelectZiWeiStar?: (star: ZiWeiStarData, palace: ZiWeiPalaceData) => void;
  onSelectWesternAspect?: (aspect: ChartAspect) => void;
  onSelectWesternPlanet?: (planet: PlanetPosition) => void;
}

export function InspectorPanel({
  target,
  onSelectZiWeiStar,
  onSelectWesternAspect,
  onSelectWesternPlanet,
}: InspectorPanelProps) {
  if (!target) {
    return (
      <aside className="folio-panel folio-fiducial inspector-panel" aria-label="探索手札">
        <div className="eyebrow">ARCHIVAL NOTES · 探索手札</div>
        <h3 className="inspector-title">點選星盤中的任意座標</h3>
        <p className="inspector-subtitle">讓命盤本身成為可對話的觀測儀器</p>
        <hr className="hairline-divider" />
        <p className="inspector-body">
          點擊紫微斗數的任一宮位、主星或四化標記，或點擊西洋占星圓盤上的行星、宮位、星座與相位線，即可在此展開對應的象徵解讀與自我觀察提問。
        </p>
        <div className="inspector-reflection">
          <div className="inspector-reflection-label">OBSERVATORY PRINCIPLE</div>
          <p>
            天文星曆提供精準而可重現的座標；命理解讀則是象徵性的語言與自我探索的鏡子，不以單一宿命或分數定義人生。
          </p>
        </div>
      </aside>
    );
  }

  if (target.kind === 'ziwei-palace') {
    const { palace, sanFangPalaces } = target;
    const entry = ZIWEI_PALACE_KNOWLEDGE[palace.name] ?? {
      title: `${palace.name}宮`,
      subtitle: '紫微十二宮位',
      keywords: ['本命宮位', '三方四正'],
      summary: '此宮位與對宮及三合宮位共同形成生命結構的互動網絡。',
      reflection: '這個生活面向在你近期的日常裡佔據了什麼位置？',
    };

    return (
      <aside className="folio-panel folio-fiducial inspector-panel animate-enter" aria-label="宮位解讀">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span className="eyebrow">ZI WEI PALACE · 紫微宮位</span>
          <span className="tag font-mono-num">
            {palace.heavenlyStem}
            {palace.earthlyBranch} · {palace.decadalRange[0]}–{palace.decadalRange[1]}歲
          </span>
        </div>

        <div>
          <h3 className="inspector-title">
            {entry.title}
            {palace.isBodyPalace && (
              <span className="palace-body-badge" style={{ marginLeft: 8, verticalAlign: 'middle' }}>
                身宮同座
              </span>
            )}
          </h3>
          <p className="inspector-subtitle">{entry.subtitle}</p>
        </div>

        <div className="inspector-keywords">
          {entry.keywords.map((kw) => (
            <span key={kw} className="tag tag-muted">
              {kw}
            </span>
          ))}
        </div>

        <hr className="hairline-divider" />

        <p className="inspector-body">{entry.summary}</p>

        {/* Stars inside this palace */}
        <div>
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            本宮星曜（點擊可深入觀照）
          </div>
          {palace.majorStars.length === 0 ? (
            <div className="tag tag-muted" style={{ padding: '6px 10px', width: '100%' }}>
              此宮無主星（空宮），紫微規則中常借對宮星曜作為參照。
            </div>
          ) : (
            <div className="inspector-list">
              {palace.majorStars.map((star) => (
                <button
                  key={star.name}
                  type="button"
                  className="inspector-list-item"
                  onClick={() => onSelectZiWeiStar?.(star, palace)}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Sparkles size={13} color="var(--gold-champagne)" />
                    <strong className="font-serif-zh" style={{ fontSize: 14, color: 'var(--gold-bright)' }}>
                      {star.name}
                    </strong>
                    {star.brightness && <span className="tag">{star.brightness}</span>}
                    {star.mutagen && (
                      <span className={`mutagen-badge mutagen-${star.mutagen}`}>{star.mutagen}</span>
                    )}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--ink-muted)' }}>查看星曜 →</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* San Fang Si Zheng summary */}
        <div>
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            三方四正連動宮位
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {sanFangPalaces.map((p, i) => (
              <span key={p.index} className="tag">
                {i === 0 ? '本宮' : i === 1 ? '對宮' : '三合'}：{p.name}（{p.earthlyBranch}）
              </span>
            ))}
          </div>
        </div>

        {/* Flying mutagens of this palace stem */}
        {palace.flyingMutagens.length > 0 && (
          <div>
            <div className="eyebrow" style={{ marginBottom: 8 }}>
              宮干「{palace.heavenlyStem}」四化飛向
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {palace.flyingMutagens.map((f) => (
                <div
                  key={`${f.mutagen}-${f.targetPalaceIndex}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '5px 8px',
                    borderRadius: 'var(--radius-xs)',
                    background: 'rgba(8,13,25,0.55)',
                    border: '1px solid var(--brass-hairline)',
                    fontSize: 12,
                  }}
                >
                  <span className={`mutagen-badge mutagen-${f.mutagen}`}>{f.mutagen}</span>
                  <span>
                    {f.isSelfMutaged ? '自化本宮' : `飛入${f.targetPalaceName}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="inspector-reflection">
          <div className="inspector-reflection-label">SELF-INQUIRY · 自我觀察提問</div>
          <p>{entry.reflection}</p>
        </div>
      </aside>
    );
  }

  if (target.kind === 'ziwei-star') {
    const { star, palace } = target;
    const entry = ZIWEI_STAR_KNOWLEDGE[star.name] ?? {
      title: `${star.name}`,
      subtitle: `落於 ${palace.name}宮（${palace.heavenlyStem}${palace.earthlyBranch}）`,
      keywords: [star.type === 'major' ? '主星' : '輔佐／雜曜', palace.name],
      summary: `${star.name}落於${palace.name}宮，為該宮位增添細微的氣韻與互動變化，適合搭配同宮主星與三方四正共同觀照。`,
      reflection: `在「${palace.name}」所代表的生命面向裡，你是否曾感受到這股細緻特質的運作？`,
    };
    const mutagenEntry = star.mutagen ? ZIWEI_MUTAGEN_KNOWLEDGE[star.mutagen] : null;

    return (
      <aside className="folio-panel folio-fiducial inspector-panel animate-enter" aria-label="星曜解讀">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span className="eyebrow">ZI WEI STAR · 紫微星曜</span>
          <span className="tag">
            落於 {palace.name}（{palace.earthlyBranch}）
          </span>
        </div>

        <div>
          <h3 className="inspector-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {entry.title}
            {star.brightness && <span className="tag">{star.brightness}</span>}
            {star.mutagen && (
              <span className={`mutagen-badge mutagen-${star.mutagen}`}>{star.mutagen}</span>
            )}
          </h3>
          <p className="inspector-subtitle">{entry.subtitle}</p>
        </div>

        <div className="inspector-keywords">
          {entry.keywords.map((kw) => (
            <span key={kw} className="tag tag-muted">
              {kw}
            </span>
          ))}
        </div>

        <hr className="hairline-divider" />

        <p className="inspector-body">{entry.summary}</p>

        {star.brightness && (
          <div
            style={{
              padding: '9px 11px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--brass-hairline)',
              background: 'rgba(8, 13, 25, 0.58)',
              fontSize: 12,
              color: 'var(--ink-secondary)',
            }}
          >
            <strong style={{ color: 'var(--gold-champagne)' }}>廟旺狀態：</strong>
            {getBrightnessDescription(star.brightness)}
          </div>
        )}

        {mutagenEntry && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--brass-hairline-mid)',
              background: 'rgba(223, 196, 141, 0.06)',
              fontSize: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <span className={`mutagen-badge mutagen-${star.mutagen}`}>{star.mutagen}</span>
              <strong style={{ color: 'var(--gold-bright)' }}>生年{mutagenEntry.title}</strong>
            </div>
            <div style={{ color: 'var(--ink-secondary)', lineHeight: 1.7 }}>{mutagenEntry.summary}</div>
          </div>
        )}

        <div className="inspector-reflection">
          <div className="inspector-reflection-label">SELF-INQUIRY · 自我觀察提問</div>
          <p>{entry.reflection}</p>
        </div>
      </aside>
    );
  }

  if (target.kind === 'ziwei-mutagen') {
    const entry = ZIWEI_MUTAGEN_KNOWLEDGE[target.mutagen];
    return (
      <aside className="folio-panel folio-fiducial inspector-panel animate-enter" aria-label="四化解讀">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="eyebrow">FOUR TRANSFORMATIONS · 生年四化</span>
          <span className={`mutagen-badge mutagen-${target.mutagen}`}>{target.mutagen}</span>
        </div>
        <div>
          <h3 className="inspector-title">
            {target.starName} · {entry.title}
          </h3>
          <p className="inspector-subtitle">
            落於 {target.palace.name}宮（{target.palace.heavenlyStem}
            {target.palace.earthlyBranch}）
          </p>
        </div>
        <div className="inspector-keywords">
          {entry.keywords.map((kw) => (
            <span key={kw} className="tag tag-muted">
              {kw}
            </span>
          ))}
        </div>
        <hr className="hairline-divider" />
        <p className="inspector-body">{entry.summary}</p>
        <div className="inspector-reflection">
          <div className="inspector-reflection-label">SELF-INQUIRY · 自我觀察提問</div>
          <p>{entry.reflection}</p>
        </div>
      </aside>
    );
  }

  if (target.kind === 'western-planet') {
    const { planet, aspects } = target;
    const entry = WESTERN_PLANET_KNOWLEDGE[planet.id];
    return (
      <aside className="folio-panel folio-fiducial inspector-panel animate-enter" aria-label="行星解讀">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '6px 10px',
          }}
        >
          <span className="eyebrow" style={{ whiteSpace: 'nowrap' }}>
            NATAL PLANET · 本命行星
          </span>
          <span className="tag font-mono-num" style={{ whiteSpace: 'nowrap' }}>
            {planet.sign.glyph} {planet.sign.name} {planet.formattedDegree}
            {planet.retrograde ? ' ℞' : ''}
          </span>
        </div>

        <div>
          <h3 className="inspector-title">
            {planet.glyph} {entry.title}
          </h3>
          <p className="inspector-subtitle">
            {planet.sign.name}（{planet.sign.elementName}象・{planet.sign.modalityName}）
            {planet.house ? ` · 第 ${planet.house} 宮` : ' · 宮位待出生時間確認'}
          </p>
        </div>

        {planet.retrograde && (
          <div className="tag tag-warning" style={{ padding: '5px 9px' }}>
            ℞ 本命逆行（日行 {planet.speedDegPerDay.toFixed(2)}°）：象徵能量更傾向內省與反覆沉澱
          </div>
        )}

        <div className="inspector-keywords">
          {entry.keywords.map((kw) => (
            <span key={kw} className="tag tag-muted">
              {kw}
            </span>
          ))}
        </div>

        <hr className="hairline-divider" />
        <p className="inspector-body">{entry.summary}</p>

        {aspects.length > 0 && (
          <div>
            <div className="eyebrow" style={{ marginBottom: 8 }}>
              此行星形成的主要相位（{aspects.length}）
            </div>
            <div className="inspector-list">
              {aspects.map((asp) => {
                const otherName = asp.planetA === planet.id ? asp.planetBName : asp.planetAName;
                return (
                  <button
                    key={asp.id}
                    type="button"
                    className="inspector-list-item"
                    onClick={() => onSelectWesternAspect?.(asp)}
                  >
                    <span>
                      <span style={{ color: 'var(--gold-champagne)', marginRight: 6 }}>{asp.type.glyph}</span>
                      {asp.type.name} {otherName}
                    </span>
                    <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                      容許 {asp.orb.toFixed(1)}° · {asp.applying ? '入相' : '出相'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="inspector-reflection">
          <div className="inspector-reflection-label">SELF-INQUIRY · 自我觀察提問</div>
          <p>{entry.reflection}</p>
        </div>
      </aside>
    );
  }

  if (target.kind === 'western-house') {
    const { house, planetsInHouse } = target;
    const entry = WESTERN_HOUSE_KNOWLEDGE[house.house];
    return (
      <aside className="folio-panel folio-fiducial inspector-panel animate-enter" aria-label="宮位解讀">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="eyebrow">ASTROLOGICAL HOUSE · 後天宮位</span>
          <span className="tag font-mono-num">
            宮頭 {house.sign.glyph} {house.formattedDegree}
          </span>
        </div>
        <div>
          <h3 className="inspector-title">{entry.title}</h3>
          <p className="inspector-subtitle">{entry.subtitle}</p>
        </div>
        <div className="inspector-keywords">
          {entry.keywords.map((kw) => (
            <span key={kw} className="tag tag-muted">
              {kw}
            </span>
          ))}
        </div>
        <hr className="hairline-divider" />
        <p className="inspector-body">{entry.summary}</p>
        <div>
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            落入此宮的行星（{planetsInHouse.length}）
          </div>
          {planetsInHouse.length === 0 ? (
            <div className="tag tag-muted" style={{ padding: '6px 10px', width: '100%' }}>
              此宮目前無本命行星落入，可觀察宮頭星座「{house.sign.name}」的氣質底色。
            </div>
          ) : (
            <div className="inspector-list">
              {planetsInHouse.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="inspector-list-item"
                  onClick={() => onSelectWesternPlanet?.(p)}
                >
                  <span>
                    {p.glyph} {p.name}
                  </span>
                  <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                    {p.sign.name} {p.formattedDegree}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="inspector-reflection">
          <div className="inspector-reflection-label">SELF-INQUIRY · 自我觀察提問</div>
          <p>{entry.reflection}</p>
        </div>
      </aside>
    );
  }

  if (target.kind === 'western-aspect') {
    const { aspect } = target;
    const entry = ASPECT_KNOWLEDGE[aspect.type.id];
    return (
      <aside className="folio-panel folio-fiducial inspector-panel animate-enter" aria-label="相位解讀">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="eyebrow">PLANETARY ASPECT · 行星相位</span>
          <span className="tag font-mono-num">
            夾角 {aspect.exactAngle.toFixed(1)}° · 容許 {aspect.orb.toFixed(1)}°
          </span>
        </div>
        <div>
          <h3 className="inspector-title">
            {aspect.planetAName} {aspect.type.glyph} {aspect.planetBName}
          </h3>
          <p className="inspector-subtitle">
            {entry.title} · {aspect.applying ? '入相位 (Applying)' : '出相位 (Separating)'}
          </p>
        </div>
        <div className="inspector-keywords">
          {entry.keywords.map((kw) => (
            <span key={kw} className="tag tag-muted">
              {kw}
            </span>
          ))}
        </div>
        <hr className="hairline-divider" />
        <p className="inspector-body">{entry.summary}</p>
        <div className="inspector-reflection">
          <div className="inspector-reflection-label">SELF-INQUIRY · 自我觀察提問</div>
          <p>{entry.reflection}</p>
        </div>
      </aside>
    );
  }

  // western-sign
  const { sign, planetsInSign } = target;
  return (
    <aside className="folio-panel folio-fiducial inspector-panel animate-enter" aria-label="星座解讀">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="eyebrow">ZODIAC ARCHETYPE · 黃道星座</span>
        <span className="tag">
          {sign.elementName}象 · {sign.modalityName}模式
        </span>
      </div>
      <div>
        <h3 className="inspector-title">
          {sign.glyph} {sign.name} · {sign.latin}
        </h3>
        <p className="inspector-subtitle">回歸黃道第 {sign.index + 1} 星座區間（{sign.index * 30}°–{(sign.index + 1) * 30}°）</p>
      </div>
      <hr className="hairline-divider" />
      <p className="inspector-body">
        {sign.name}屬於{sign.elementName}象與{sign.modalityName}模式，為落於此黃道區間的行星與宮頭賦予獨特的表現韻律與色彩。
      </p>
      <div>
        <div className="eyebrow" style={{ marginBottom: 8 }}>
          落於{sign.name}的本命行星（{planetsInSign.length}）
        </div>
        {planetsInSign.length === 0 ? (
          <div className="tag tag-muted" style={{ padding: '6px 10px', width: '100%' }}>
            本命行星未落於{sign.name}，但黃道十二星座的象徵仍透過對應宮位運作。
          </div>
        ) : (
          <div className="inspector-list">
            {planetsInSign.map((p) => (
              <button
                key={p.id}
                type="button"
                className="inspector-list-item"
                onClick={() => onSelectWesternPlanet?.(p)}
              >
                <span>
                  {p.glyph} {p.name}
                </span>
                <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                  {p.formattedDegree}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="inspector-reflection">
        <div className="inspector-reflection-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <BookOpen size={11} /> <Compass size={11} /> OBSERVATORY NOTE
        </div>
        <p>點擊任一落入行星或宮位，可進一步檢視它在這張本命星盤裡的相位共振。</p>
      </div>
    </aside>
  );
}
