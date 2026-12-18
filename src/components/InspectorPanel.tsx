import { useEffect, useState } from 'react';
import { BookOpen, Check, ChevronDown, ChevronUp, Edit3, PanelRightClose, Sparkles } from 'lucide-react';
import {
  ASPECT_KNOWLEDGE,
  WESTERN_HOUSE_KNOWLEDGE,
  WESTERN_PLANET_KNOWLEDGE,
  WESTERN_SIGN_KNOWLEDGE,
  ZIWEI_MUTAGEN_KNOWLEDGE,
  ZIWEI_PALACE_KNOWLEDGE,
  ZIWEI_STAR_KNOWLEDGE,
  getBrightnessDescription,
  type SymbolicEntry,
} from '../data/knowledge';
import type {
  ChartAspect,
  HouseCusp,
  PlanetPosition,
  ZodiacSignInfo,
} from '../engines/western';
import { formatPalaceTitle, type ZiWeiPalaceData, type ZiWeiStarData } from '../engines/ziwei';
import { TermHint } from './TermHint';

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
  profileId?: string;
  customNotes?: Record<string, string>;
  onSaveCustomNote?: (noteKey: string, text: string) => void;
  onSelectZiWeiPalace?: (palace: ZiWeiPalaceData) => void;
  onSelectZiWeiStar?: (star: ZiWeiStarData, palace: ZiWeiPalaceData) => void;
  onSelectWesternAspect?: (aspect: ChartAspect) => void;
  onSelectWesternPlanet?: (planet: PlanetPosition) => void;
  onOpenGlossaryTerm: (termId: string) => void;
  onCollapse?: () => void;
}

function getInspectionNoteKey(profileId: string, target: InspectionTarget): { key: string; label: string } {
  switch (target.kind) {
    case 'ziwei-palace':
      return { key: `${profileId}:zw-palace:${target.palace.name}`, label: formatPalaceTitle(target.palace.name) };
    case 'ziwei-star':
      return { key: `${profileId}:zw-star:${target.star.name}`, label: `紫微・${target.star.name}` };
    case 'ziwei-mutagen':
      return { key: `${profileId}:zw-mut:${target.mutagen}:${target.starName}`, label: `化${target.mutagen}・${target.starName}` };
    case 'western-planet':
      return { key: `${profileId}:w-planet:${target.planet.id}`, label: `本命${target.planet.name}` };
    case 'western-house':
      return { key: `${profileId}:w-house:${target.house.house}`, label: `第 ${target.house.house} 宮` };
    case 'western-aspect':
      return { key: `${profileId}:w-aspect:${target.aspect.id}`, label: `${target.aspect.planetAName}${target.aspect.type.glyph}${target.aspect.planetBName}` };
    case 'western-sign':
      return { key: `${profileId}:w-sign:${target.sign.id}`, label: target.sign.name };
  }
}

function PrivateNoteBox({
  noteKey,
  label,
  savedText,
  onSave,
}: {
  noteKey: string;
  label: string;
  savedText: string;
  onSave: (key: string, text: string) => void;
}) {
  const [draft, setDraft] = useState(savedText);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    setDraft(savedText);
    setJustSaved(false);
  }, [noteKey, savedText]);

  const handleSave = () => {
    onSave(noteKey, draft.trim());
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 2000);
  };

  return (
    <div className="inspector-note-box">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--gold-champagne)', fontWeight: 500 }}>
          <Edit3 size={12} /> 關於「{label}」的私人筆記
        </span>
        <button
          type="button"
          id="save-custom-inspector-note-btn"
          className="btn btn-ghost btn-sm"
          style={{ padding: '2px 8px', fontSize: 11.5 }}
          onClick={handleSave}
        >
          {justSaved ? (
            <>
              <Check size={12} color="#88b392" /> 已儲存
            </>
          ) : (
            '儲存筆記'
          )}
        </button>
      </div>
      <textarea
        id="custom-inspector-note-textarea"
        rows={2}
        className="field-textarea"
        style={{ fontSize: 12.5, padding: '8px 10px' }}
        placeholder={`記下你對「${label}」的真實體感、生活對照或靈感觀察（僅本人可見）...`}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
    </div>
  );
}

function ReflectionBlock({ entry }: { entry: SymbolicEntry }) {
  const [showExamples, setShowExamples] = useState(true);

  return (
    <div className="inspector-reflection">
      <div className="inspector-reflection-label">延伸自我觀察</div>
      <p className="inspector-reflection-intro">{entry.reflectionIntro}</p>
      <p style={{ fontWeight: 500 }}>{entry.reflection}</p>

      {entry.reflectionExamples.length > 0 && (
        <div className="reflection-examples-wrap">
          <button
            type="button"
            className="reflection-examples-toggle"
            onClick={() => setShowExamples((v) => !v)}
          >
            <span>參考思考方向與常見感受範例（{entry.reflectionExamples.length}）</span>
            {showExamples ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>

          {showExamples && (
            <ul className="reflection-examples-list">
              {entry.reflectionExamples.map((ex, i) => (
                <li key={i} className="reflection-example-item">
                  {ex}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function NarrativeSections({ entry }: { entry: SymbolicEntry }) {
  return (
    <>
      <div className="inspector-section">
        <div className="inspector-section-heading">核心象意與原型</div>
        <p className="inspector-body">{entry.summary}</p>
      </div>

      <div className="inspector-section">
        <div className="inspector-section-heading">日常展現與內在張力</div>
        <p className="inspector-body">{entry.manifestation}</p>
      </div>

      <div className="inspector-tip-box">
        <strong style={{ color: 'var(--gold-champagne)' }}>觀盤切角：</strong>
        {entry.readingTip}
      </div>
    </>
  );
}

export function InspectorPanel({
  target,
  profileId,
  customNotes,
  onSaveCustomNote,
  onSelectZiWeiPalace,
  onSelectZiWeiStar,
  onSelectWesternAspect,
  onSelectWesternPlanet,
  onOpenGlossaryTerm,
  onCollapse,
}: InspectorPanelProps) {
  const collapseBtn = onCollapse ? (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      style={{ padding: '3px 7px' }}
      onClick={onCollapse}
      title="收合詳細解讀面板"
      aria-label="收合詳細解讀面板"
    >
      <PanelRightClose size={14} />
    </button>
  ) : null;

  if (!target) {
    return (
      <aside className="folio-panel folio-fiducial inspector-panel" aria-label="探索手札">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="eyebrow">觀測手札</span>
          {collapseBtn}
        </div>
        <h3 className="inspector-title">點選星盤中的任意座標</h3>
        <p className="inspector-subtitle">讓命盤本身成為可對話的觀測儀器</p>
        <hr className="hairline-divider" />
        <p className="inspector-body">
          點擊紫微斗數的任一宮位、主星、輔星或四化標記，或點擊西洋占星圓盤上的行星、宮位、星座與相位線，即可在此展開完整的象徵解析、盤面脈絡與思考參考方向。
        </p>
        <p className="inspector-body">
          遇到不熟悉的名詞（例如「飛入」「自化」「三方四正」「容許度」），都可以直接點擊虛線小問號標籤，或從右上角開啟「星象小學堂」隨時查閱白話解說。
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <TermHint termId="feiru" label="什麼是飛入" onOpenTerm={onOpenGlossaryTerm} />
          <TermHint termId="sanfang" label="三方四正" onOpenTerm={onOpenGlossaryTerm} />
          <TermHint termId="orb" label="相位容許度" onOpenTerm={onOpenGlossaryTerm} />
        </div>
      </aside>
    );
  }

  const noteMeta = profileId ? getInspectionNoteKey(profileId, target) : null;
  const noteBlock =
    noteMeta && onSaveCustomNote ? (
      <PrivateNoteBox
        noteKey={noteMeta.key}
        label={noteMeta.label}
        savedText={customNotes?.[noteMeta.key] ?? ''}
        onSave={onSaveCustomNote}
      />
    ) : null;

  // =========================================================================
  // 1. Zi Wei Palace Inspection
  // =========================================================================
  if (target.kind === 'ziwei-palace') {
    const { palace, sanFangPalaces } = target;
    const entry = ZIWEI_PALACE_KNOWLEDGE[palace.name] ?? {
      title: formatPalaceTitle(palace.name),
      subtitle: '紫微十二宮位',
      keywords: ['本命宮位', '三方四正'],
      summary: '此宮位與正對宮位及三合宮位共同構成生命結構的互動網絡，描繪此生活面向的長期氣氛與處世慣性。',
      manifestation: '同宮主星定調主軸風格，輔星與煞星增添細節張力，並隨十年大限與每年流年呈現不同節奏。',
      readingTip: '點選同宮星曜或切換「宮干飛化」連線，可進一步看見這個宮位如何牽動其他生活領域。',
      reflectionIntro: '把這格宮位的象徵放回近期的生活經驗裡對照：',
      reflection: '這個生活面向在你近期的日常裡佔據了什麼位置？',
      reflectionExamples: [
        '「我最近投入最多心力的地方，正好與這個宮位代表的主題高度重疊。」',
        '「這塊領域我平常很少刻意檢視，透過盤面提醒，反而看到可以微調節奏的地方。」',
      ],
    };

    const majorNames = palace.majorStars.map((s) => `${s.name}${s.brightness ? `(${s.brightness})` : ''}`);
    const oppositePalace = sanFangPalaces[1];

    return (
      <aside className="folio-panel folio-fiducial inspector-panel animate-enter" aria-label="宮位解讀">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
          <span className="eyebrow">紫微宮位解讀</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="tag font-mono-num">
              {palace.heavenlyStem}
              {palace.earthlyBranch} · 大限 {palace.decadalRange[0]}–{palace.decadalRange[1]}歲
            </span>
            {collapseBtn}
          </div>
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
          {palace.isBodyPalace && (
            <TermHint termId="shengong" label="什麼是身宮" onOpenTerm={onOpenGlossaryTerm} compact />
          )}
        </div>

        <hr className="hairline-divider" />

        <div className="inspector-synthesis-box">
          <strong style={{ color: 'var(--gold-bright)' }}>你的本宮配置速讀：</strong>
          {majorNames.length > 0 ? (
            <>
              你的{entry.title}落在「{palace.heavenlyStem}
              {palace.earthlyBranch}」位，由 <strong>{majorNames.join('、')}</strong> 坐鎮主導
              {palace.minorStars.length > 0
                ? `，並有${palace.minorStars.map((s) => s.name).join('、')}等輔佐星曜增添細部色彩`
                : ''}
              。
              {palace.isBodyPalace
                ? '由於身宮也同落於此，代表人生中後段你會將極高比例的重心與認同放在這個生活領域。'
                : ''}
            </>
          ) : (
            <>
              你的{entry.title}位於「{palace.heavenlyStem}
              {palace.earthlyBranch}」，屬於無十四主星的<strong>空宮</strong>——這不代表此領域缺乏運氣，而是代表可塑性與彈性更高，容易隨環境與階段調整；實務上可借正對面
              {oppositePalace ? `「${formatPalaceTitle(oppositePalace.name)}」` : '對宮'}的星曜作為底色參照。
            </>
          )}
        </div>

        <NarrativeSections entry={entry} />

        {/* Stars inside this palace */}
        <div className="inspector-section">
          <div className="inspector-section-heading">
            <span>本宮星曜（點擊展開星曜詳解）</span>
            {palace.majorStars.length === 0 && (
              <TermHint termId="konggong" label="空宮意思" onOpenTerm={onOpenGlossaryTerm} compact />
            )}
          </div>
          {palace.majorStars.length === 0 && palace.minorStars.length === 0 ? (
            <div className="tag tag-muted" style={{ padding: '7px 10px', width: '100%' }}>
              此宮無主星與主要輔星，可優先觀察對宮與三合宮位的星曜配置。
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
                  <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>閱讀詳解 →</span>
                </button>
              ))}
              {palace.minorStars.slice(0, 4).map((star) => (
                <button
                  key={star.name}
                  type="button"
                  className="inspector-list-item"
                  onClick={() => onSelectZiWeiStar?.(star, palace)}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ color: star.rawType === 'tough' ? '#cf9c94' : '#a9bbd0' }}>
                      {star.name}
                    </span>
                    <span className="tag tag-muted" style={{ fontSize: 10 }}>
                      {star.rawType === 'tough' ? '煞星' : '輔星'}
                    </span>
                    {star.mutagen && (
                      <span className={`mutagen-badge mutagen-${star.mutagen}`}>{star.mutagen}</span>
                    )}
                  </span>
                  <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>查看說明 →</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Clickable San Fang Si Zheng chips for bidirectional highlight */}
        <div className="inspector-section">
          <div className="inspector-section-heading">
            <span>三方四正連動宮位（點擊可切換高亮）</span>
            <TermHint termId="sanfang" label="什麼是三方四正" onOpenTerm={onOpenGlossaryTerm} compact />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {sanFangPalaces.map((p, i) => (
              <button
                key={p.index}
                type="button"
                className={`filter-pill ${i === 0 ? 'is-on' : ''}`}
                onClick={() => onSelectZiWeiPalace?.(p)}
              >
                {i === 0 ? '本宮' : i === 1 ? '對宮' : '三合'}：{p.name}（{p.earthlyBranch}）
              </button>
            ))}
          </div>
        </div>

        {/* Flying mutagens of this palace stem — with clear plain-language explanation & glossary links */}
        {palace.flyingMutagens.length > 0 && (
          <div className="inspector-section">
            <div className="inspector-section-heading">
              <span>宮干「{palace.heavenlyStem}」四化飛向</span>
              <div style={{ display: 'flex', gap: 4 }}>
                <TermHint termId="feiru" label="什麼是飛入" onOpenTerm={onOpenGlossaryTerm} compact />
                <TermHint termId="zihua" label="自化" onOpenTerm={onOpenGlossaryTerm} compact />
              </div>
            </div>
            <p style={{ margin: '0 0 4px', fontSize: 11.5, color: 'var(--ink-muted)', lineHeight: 1.65 }}>
              代表「{entry.title}」的狀態與能量，會將祿、權、科、忌四種影響力牽動到下方對應的宮位；若顯示「自化本宮」，則表示能量就在本宮內部發酵循環。
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {palace.flyingMutagens.map((f) => (
                <div
                  key={`${f.mutagen}-${f.targetPalaceIndex}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 8px',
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

        <ReflectionBlock entry={entry} />
        {noteBlock}
      </aside>
    );
  }

  // =========================================================================
  // 2. Zi Wei Star Inspection
  // =========================================================================
  if (target.kind === 'ziwei-star') {
    const { star, palace } = target;
    const palaceEntry = ZIWEI_PALACE_KNOWLEDGE[palace.name];
    const entry: SymbolicEntry = ZIWEI_STAR_KNOWLEDGE[star.name] ?? {
      title: `${star.name}`,
      subtitle: `輔佐／雜曜 · 落於 ${palace.name}宮（${palace.heavenlyStem}${palace.earthlyBranch}）`,
      keywords: [star.type === 'major' ? '主星' : '輔佐／雜曜', `${palace.name}宮`],
      summary: `${star.name}屬於紫微斗數的輔助與細微星曜，它不會單獨決定整個宮位的大格局，但會像調味料般為「${palace.name}宮」增添獨特的細節氛圍與日常互動特徵。`,
      manifestation: `落在${palace.name}宮時，這股細微氣韻往往會在你處理「${palaceEntry?.keywords.slice(0, 2).join('、') ?? palace.name}」相關事務時悄悄浮現，讓同宮主星的表現更具層次。`,
      readingTip: '輔佐與雜曜建議搭配同宮主星以及三方四正一起觀照，不必單獨放大解讀。',
      reflectionIntro: `把這顆細緻星曜放回「${palace.name}」的生活場景裡觀察：`,
      reflection: `在「${palace.name}」所代表的生命面向裡，你是否曾察覺某些細小卻反覆出現的慣性？`,
      reflectionExamples: [
        '「比起大方向，反而是日常裡這些微妙的互動細節，最常影響我對這件事的感受。」',
        '「搭配同宮主星一起看之後，我更理解自己在這方面的真實節奏了。」',
      ],
    };
    const mutagenEntry = star.mutagen ? ZIWEI_MUTAGEN_KNOWLEDGE[star.mutagen] : null;

    return (
      <aside className="folio-panel folio-fiducial inspector-panel animate-enter" aria-label="星曜解讀">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
          <span className="eyebrow">紫微星曜解讀</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="tag">
              落於 {formatPalaceTitle(palace.name)}（{palace.earthlyBranch}）
            </span>
            {collapseBtn}
          </div>
        </div>

        <div>
          <h3 className="inspector-title" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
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

        {/* Dynamic Star-in-Palace Contextual Synthesis */}
        <div className="inspector-synthesis-box">
          <strong style={{ color: 'var(--gold-bright)' }}>
            {entry.title} 落入「{palace.name}宮」的意義：
          </strong>
          代表你將「{entry.keywords.slice(0, 2).join('、')}」的特質，直接帶進了
          <strong>{palaceEntry?.title ?? `${palace.name}宮`}</strong>（
          {palaceEntry?.keywords.slice(0, 2).join('與') ?? palace.name}）的生命舞台中運作。
          {star.mutagen && mutagenEntry
            ? `同時此星帶有生年「${mutagenEntry.title}」，讓這股能量成為整張命盤裡格外突出的聚光燈焦點。`
            : ''}
        </div>

        <NarrativeSections entry={entry} />

        {star.brightness && (
          <div className="inspector-tip-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <strong style={{ color: 'var(--gold-champagne)' }}>廟旺亮度：{star.brightness}</strong>
              <TermHint termId="miaowang" label="廟旺落陷說明" onOpenTerm={onOpenGlossaryTerm} compact />
            </div>
            <div>{getBrightnessDescription(star.brightness)}</div>
          </div>
        )}

        {mutagenEntry && (
          <div
            style={{
              padding: '11px 13px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--brass-hairline-mid)',
              background: 'rgba(223, 196, 141, 0.065)',
              fontSize: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span className={`mutagen-badge mutagen-${star.mutagen}`}>{star.mutagen}</span>
                <strong style={{ color: 'var(--gold-bright)' }}>生年{mutagenEntry.title}</strong>
              </span>
              <TermHint termId="sihua" label="什麼是四化" onOpenTerm={onOpenGlossaryTerm} compact />
            </div>
            <div style={{ color: 'var(--ink-secondary)', lineHeight: 1.75 }}>{mutagenEntry.summary}</div>
          </div>
        )}

        <ReflectionBlock entry={entry} />
        {noteBlock}
      </aside>
    );
  }

  // =========================================================================
  // 3. Zi Wei Natal Mutagen Inspection
  // =========================================================================
  if (target.kind === 'ziwei-mutagen') {
    const entry = ZIWEI_MUTAGEN_KNOWLEDGE[target.mutagen];
    const palaceEntry = ZIWEI_PALACE_KNOWLEDGE[target.palace.name];

    return (
      <aside className="folio-panel folio-fiducial inspector-panel animate-enter" aria-label="四化解讀">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span className="eyebrow">生年四化解讀</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <TermHint termId="sihua" label="四化原理" onOpenTerm={onOpenGlossaryTerm} compact />
            {collapseBtn}
          </div>
        </div>
        <div>
          <h3 className="inspector-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className={`mutagen-badge mutagen-${target.mutagen}`}>{target.mutagen}</span>
            <span>
              {target.starName} · {entry.title}
            </span>
          </h3>
          <p className="inspector-subtitle">
            落於 {formatPalaceTitle(target.palace.name)}（{target.palace.heavenlyStem}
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

        <div className="inspector-synthesis-box">
          <strong style={{ color: 'var(--gold-bright)' }}>你的生年{entry.title}焦點：</strong>
          此生年{entry.title}透過「{target.starName}」落於<strong>{formatPalaceTitle(target.palace.name)}</strong>（
          {palaceEntry?.keywords.slice(0, 2).join('、') ?? target.palace.name}），意味著你在這個生活領域特別容易感受到「
          {entry.keywords.slice(0, 2).join('與')}」的長期主題。
        </div>

        <NarrativeSections entry={entry} />
        <ReflectionBlock entry={entry} />
        {noteBlock}
      </aside>
    );
  }

  // =========================================================================
  // 4. Western Planet Inspection
  // =========================================================================
  if (target.kind === 'western-planet') {
    const { planet, aspects } = target;
    const entry = WESTERN_PLANET_KNOWLEDGE[planet.id];
    const signEntry = WESTERN_SIGN_KNOWLEDGE[planet.sign.id];
    const houseEntry = planet.house ? WESTERN_HOUSE_KNOWLEDGE[planet.house] : null;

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
            本命行星解讀
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="tag font-mono-num" style={{ whiteSpace: 'nowrap' }}>
              {planet.sign.glyph} {planet.sign.name} {planet.formattedDegree}
              {planet.retrograde ? ' ℞' : ''}
            </span>
            {collapseBtn}
          </div>
        </div>

        <div>
          <h3 className="inspector-title">
            <span className="astro-glyph">{planet.glyph}</span> {entry.title}
          </h3>
          <p className="inspector-subtitle">
            落於 {planet.sign.name}（{planet.sign.elementName}象・{planet.sign.modalityName}）
            {planet.house ? ` · 第 ${planet.house} 宮` : ' · 宮位待出生時間確認'}
          </p>
        </div>

        {planet.retrograde && (
          <div
            className="tag tag-warning"
            style={{
              padding: '7px 10px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <span>
              ℞ 本命逆行（日行 {planet.speedDegPerDay.toFixed(2)}°）：能量偏向內省、反覆打磨與獨特見解
            </span>
            <TermHint termId="retrograde" label="什麼是逆行" onOpenTerm={onOpenGlossaryTerm} compact />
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

        {/* Dynamic Planet + Sign + House Contextual Synthesis */}
        <div className="inspector-synthesis-box">
          <strong style={{ color: 'var(--gold-bright)' }}>你的配置脈絡：</strong>
          代表「{entry.keywords[0]}與{entry.keywords[1]}」的<strong>{planet.name}</strong>，披上了
          <strong>{planet.sign.name}</strong>（{signEntry?.keywords.slice(0, 2).join('、') ?? planet.sign.elementName}
          ）的表現風格
          {houseEntry ? (
            <>
              ，並主要發生在<strong>{houseEntry.title}</strong>（
              {houseEntry.keywords.slice(0, 2).join('、')}）的生活舞台裡。
            </>
          ) : (
            '。（因出生時間不明，暫不標示後天宮位舞台。）'
          )}
        </div>

        <NarrativeSections entry={entry} />

        {aspects.length > 0 && (
          <div className="inspector-section">
            <div className="inspector-section-heading">
              <span>此行星形成的主要相位（{aspects.length}）</span>
              <TermHint termId="aspect" label="相位意思" onOpenTerm={onOpenGlossaryTerm} compact />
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
                      <span className="astro-glyph" style={{ color: 'var(--gold-champagne)', marginRight: 6 }}>
                        {asp.type.glyph}
                      </span>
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

        <ReflectionBlock entry={entry} />
        {noteBlock}
      </aside>
    );
  }

  // =========================================================================
  // 5. Western House Inspection
  // =========================================================================
  if (target.kind === 'western-house') {
    const { house, planetsInHouse } = target;
    const entry = WESTERN_HOUSE_KNOWLEDGE[house.house];
    const signEntry = WESTERN_SIGN_KNOWLEDGE[house.sign.id];

    return (
      <aside className="folio-panel folio-fiducial inspector-panel animate-enter" aria-label="宮位解讀">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
          <span className="eyebrow">後天宮位解讀</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="tag font-mono-num">
              宮頭 {house.sign.glyph} {house.sign.name} {house.formattedDegree}
            </span>
            {collapseBtn}
          </div>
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
          <TermHint termId="housesystem" label="宮位制說明" onOpenTerm={onOpenGlossaryTerm} compact />
        </div>
        <hr className="hairline-divider" />

        <div className="inspector-synthesis-box">
          <strong style={{ color: 'var(--gold-bright)' }}>你的宮頭氣質：</strong>
          你的{entry.title}宮頭落在<strong>{house.sign.name}</strong>（
          {signEntry?.keywords.slice(0, 2).join('、') ?? house.sign.elementName}），為這個領域奠定了「
          {house.sign.elementName}象・{house.sign.modalityName}」的處事底色
          {planetsInHouse.length > 0
            ? `，並有 ${planetsInHouse.map((p) => p.name).join('、')} 進駐其中成為活躍焦點。`
            : '；雖然沒有本命行星直接落入，但宮頭星座依然溫和地影響你的風格。'}
        </div>

        <NarrativeSections entry={entry} />

        <div className="inspector-section">
          <div className="inspector-section-heading">落入此宮的行星（{planetsInHouse.length}）</div>
          {planetsInHouse.length === 0 ? (
            <div className="tag tag-muted" style={{ padding: '7px 10px', width: '100%' }}>
              此宮無本命行星落入——在占星裡「空宮」代表該領域較單純平順，以宮頭星座「{house.sign.name}」的氣質為主。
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
                    <span className="astro-glyph">{p.glyph}</span> {p.name}
                  </span>
                  <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                    {p.sign.name} {p.formattedDegree}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <ReflectionBlock entry={entry} />
        {noteBlock}
      </aside>
    );
  }

  // =========================================================================
  // 6. Western Aspect Inspection
  // =========================================================================
  if (target.kind === 'western-aspect') {
    const { aspect } = target;
    const entry = ASPECT_KNOWLEDGE[aspect.type.id];
    const pAEntry = WESTERN_PLANET_KNOWLEDGE[aspect.planetA];
    const pBEntry = WESTERN_PLANET_KNOWLEDGE[aspect.planetB];

    return (
      <aside className="folio-panel folio-fiducial inspector-panel animate-enter" aria-label="相位解讀">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
          <span className="eyebrow">行星相位解讀</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="tag font-mono-num">
              夾角 {aspect.exactAngle.toFixed(1)}° · 容許 {aspect.orb.toFixed(1)}°
            </span>
            {collapseBtn}
          </div>
        </div>
        <div>
          <h3 className="inspector-title">
            {aspect.planetAName} <span className="astro-glyph">{aspect.type.glyph}</span> {aspect.planetBName}
          </h3>
          <p className="inspector-subtitle">
            {entry.title} · {aspect.applying ? '入相位（正在靠攏）' : '出相位（漸行沉澱）'}
          </p>
        </div>
        <div className="inspector-keywords">
          {entry.keywords.map((kw) => (
            <span key={kw} className="tag tag-muted">
              {kw}
            </span>
          ))}
          <TermHint termId="orb" label="容許度" onOpenTerm={onOpenGlossaryTerm} compact />
          <TermHint termId="applying" label="入相／出相" onOpenTerm={onOpenGlossaryTerm} compact />
        </div>
        <hr className="hairline-divider" />

        <div className="inspector-synthesis-box">
          <strong style={{ color: 'var(--gold-bright)' }}>兩股星體對話速讀：</strong>
          代表「{pAEntry?.keywords[0] ?? aspect.planetAName}」的<strong>{aspect.planetAName}</strong>，與代表「
          {pBEntry?.keywords[0] ?? aspect.planetBName}」的<strong>{aspect.planetBName}</strong>形成
          {aspect.type.name}（誤差僅 {aspect.orb.toFixed(1)}°，屬於
          {aspect.orb <= 2.5 ? '非常緊密鮮明' : aspect.orb <= 5 ? '清晰有感' : '柔和背景型'}的共振），且為
          {aspect.applying ? '正在靠攏醞釀中的入相位' : '已經過高峰、傾向內化沉澱的出相位'}。
        </div>

        <NarrativeSections entry={entry} />
        <ReflectionBlock entry={entry} />
        {noteBlock}
      </aside>
    );
  }

  // =========================================================================
  // 7. Western Zodiac Sign Inspection
  // =========================================================================
  const { sign, planetsInSign } = target;
  const signEntry = WESTERN_SIGN_KNOWLEDGE[sign.id];

  return (
    <aside className="folio-panel folio-fiducial inspector-panel animate-enter" aria-label="星座解讀">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
        <span className="eyebrow">黃道星座解讀</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="tag">
            {sign.elementName}象 · {sign.modalityName}模式
          </span>
          {collapseBtn}
        </div>
      </div>
      <div>
        <h3 className="inspector-title">
          <span className="astro-glyph">{sign.glyph}</span> {sign.name}
        </h3>
        <p className="inspector-subtitle">
          回歸黃道第 {sign.index + 1} 星座區間（{sign.index * 30}°–{(sign.index + 1) * 30}°）
        </p>
      </div>

      {signEntry && (
        <div className="inspector-keywords">
          {signEntry.keywords.map((kw) => (
            <span key={kw} className="tag tag-muted">
              {kw}
            </span>
          ))}
          <TermHint termId="elements_modalities" label="元素與模式" onOpenTerm={onOpenGlossaryTerm} compact />
        </div>
      )}

      <hr className="hairline-divider" />

      {signEntry && <NarrativeSections entry={signEntry} />}

      <div className="inspector-section">
        <div className="inspector-section-heading">落於{sign.name}的本命行星（{planetsInSign.length}）</div>
        {planetsInSign.length === 0 ? (
          <div className="tag tag-muted" style={{ padding: '7px 10px', width: '100%' }}>
            本命行星未落於{sign.name}，但十二星座都存在於你的星盤外環中，仍會透過所涵蓋的宮位與日常行運產生共鳴。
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
                  <span className="astro-glyph">{p.glyph}</span> {p.name}
                </span>
                <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                  {p.formattedDegree}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {signEntry ? (
        <ReflectionBlock entry={signEntry} />
      ) : (
        <div className="inspector-tip-box" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <BookOpen size={13} color="var(--gold-champagne)" />
          <span>點擊任一落入行星或宮位，可進一步檢視它在這張星盤裡的相位共振。</span>
        </div>
      )}
      {noteBlock}
    </aside>
  );
}
