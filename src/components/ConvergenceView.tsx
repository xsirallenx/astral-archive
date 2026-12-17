import { useMemo, useState } from 'react';
import { Compass, Layers, Sparkles } from 'lucide-react';
import {
  WESTERN_HOUSE_KNOWLEDGE,
  WESTERN_PLANET_KNOWLEDGE,
  ZIWEI_PALACE_KNOWLEDGE,
  ZIWEI_STAR_KNOWLEDGE,
} from '../data/knowledge';
import { computeWesternChart, type PlanetId } from '../engines/western';
import { computeZiWeiChart, formatPalaceTitle } from '../engines/ziwei';
import type { BirthProfile, CalculationSettings } from '../types/archive';

interface ConvergenceViewProps {
  profile: BirthProfile;
  settings: CalculationSettings;
}

interface ConvergenceTheme {
  id: string;
  label: string;
  subtitle: string;
  ziweiPalaces: string[];
  westernHouses: number[];
  westernPlanets: PlanetId[];
  sharedFocus: string;
  theoreticalDifference: string;
  reflectionQuestion: string;
  reflectionExamples: string[];
}

const CONVERGENCE_THEMES: ConvergenceTheme[] = [
  {
    id: 'self',
    label: '自我與人格',
    subtitle: '原生氣質、自我認同與內外表現',
    ziweiPalaces: ['命宮', '遷移'],
    westernHouses: [1],
    westernPlanets: ['sun', 'moon'],
    sharedFocus:
      '兩套體系都重視「內在真實底色」與「外界看見的形象」之間的對話，幫助你辨認哪些特質是天生的自然節奏，哪些是為了適應環境發展出的角色。',
    theoreticalDifference:
      '紫微斗數透過命宮主星、身宮落點與遷移對宮呈現人格格局與人生重心轉移；西洋占星則以太陽（意志）、月亮（情緒）與上升點（氣場門戶）三分結構來拆解自我。',
    reflectionQuestion: '當你對照東西方對「自我」的兩種描述時，哪一個面向最讓你覺得「原來我一直都是這樣」？',
    reflectionExamples: [
      '「紫微點出了我在外呈現的俐落與原則，西占月亮則幫我看見內心其實非常需要安靜與溫柔。」',
      '「兩邊描述看似不同，合起來卻剛好解釋了為什麼我常在『想突破』與『想安穩』之間切換。」',
    ],
  },
  {
    id: 'love',
    label: '感情與親密關係',
    subtitle: '依戀模式、吸引力與長期親密互動',
    ziweiPalaces: ['夫妻', '福德'],
    westernHouses: [7, 5],
    westernPlanets: ['venus', 'moon', 'mars'],
    sharedFocus:
      '兩者都將伴侶關係視為自我照見的鏡子——不只看「容易遇到什麼樣的人」，更邀請你觀察自己如何表達愛、處理依賴與設定界線。',
    theoreticalDifference:
      '紫微夫妻宮同時與官祿宮對照，強調親密關係與社會責任／人生階段的連動；西洋占星則細分第五宮（浪漫心動）、第七宮（長期盟約）與金星／火星各自掌管的愛與渴望。',
    reflectionQuestion: '在親密關係中，你覺得「令人心動的浪漫」與「讓人安心的日常」哪一個對現階段的你更重要？',
    reflectionExamples: [
      '「年輕時很看重火花與戲劇感，現在越來越欣賞彼此能真誠對話、不內耗的安心感。」',
      '「我希望兩者都有——日常能踏實過日子，偶爾也能一起保留探索與浪漫的小儀式。」',
    ],
  },
  {
    id: 'wealth',
    label: '財富與資源',
    subtitle: '價值交換、理財性格與長期底氣',
    ziweiPalaces: ['財帛', '田宅'],
    westernHouses: [2, 8],
    westernPlanets: ['venus', 'jupiter', 'saturn'],
    sharedFocus:
      '兩套系統都將金錢視為個人價值感、風險意識與安全需求的延伸，強調先讀懂自己的花錢與儲蓄心理，再建立合適的累積方式。',
    theoreticalDifference:
      '紫微將「現金流動與賺錢方式（財帛）」與「庫藏不動產（田宅）」分開觀察並對照福德宮；西占則以二宮（個人資源與自我價值）對望八宮（共享資源、投資與合作）。',
    reflectionQuestion: '如果要替未來三年設計一套最不讓自己焦慮的財務節奏，第一步會是開源、控管，還是建立安全庫？',
    reflectionExamples: [
      '「對我而言先存好一筆安心預備金，心定下來之後，談價值與開源才會更有底氣。」',
      '「我更適合把資源投入提升核心專長與長期複利，減少情緒性的零散消費。」',
    ],
  },
  {
    id: 'career',
    label: '工作與事業',
    subtitle: '志業方向、專業風格與社會定位',
    ziweiPalaces: ['官祿', '命宮'],
    westernHouses: [10, 6],
    westernPlanets: ['saturn', 'sun', 'mars'],
    sharedFocus:
      '兩者都在尋找能讓你長期燃燒而不枯竭的舞台——既能發揮天生優勢，也能透過時間累積出難以取代的專業份量。',
    theoreticalDifference:
      '紫微以「命財官」三合系統看事業與資源的整體驅動，並用十年大限標記不同階段的事業轉向；西占則清楚區分第六宮（日常工作技藝與作息）與第十宮天頂（社會名望與長期天職）。',
    reflectionQuestion: '如果把「每天實際在做的工作內容」和「十年後希望被記住的定位」分開看，它們現在對齊嗎？',
    reflectionExamples: [
      '「日常工作很熟練，但好像少了點長期累積的作品感，也許可以開始替自己留出一個代表專案。」',
      '「我發現自己喜歡穩步把專業打磨到極致，不需要頻繁換跑道也能越做越有厚度。」',
    ],
  },
  {
    id: 'family',
    label: '家庭與根脈',
    subtitle: '原生印記、居住空間與情感歸屬',
    ziweiPalaces: ['田宅', '父母'],
    westernHouses: [4],
    westernPlanets: ['moon', 'saturn'],
    sharedFocus:
      '兩者都把「家」視為靈魂恢復元氣的基座，提醒我們覺察原生家庭留下的信念，並親手打造真正讓自己自在的棲居空間。',
    theoreticalDifference:
      '紫微分開觀察長輩權威互動（父母宮）與家宅氛圍資產（田宅宮）；西占則將原生家庭、內心深處與家園根脈濃縮在星盤最底端的第四宮（天底 IC）與月亮。',
    reflectionQuestion: '在「原生家庭給你的習慣」與「你想親手打造的生活空間」之間，你最想保留與更新什麼？',
    reflectionExamples: [
      '「我想保留家人之間互相照應的溫度，同時替自己建立更清楚的獨立生活邊界。」',
      '「用心布置一個光線柔和、秩序清爽的居住空間，是我照顧內心安全感最直接的方式。」',
    ],
  },
  {
    id: 'social',
    label: '人際關係與社群',
    subtitle: '友伴網絡、合作界線與群體角色',
    ziweiPalaces: ['僕役', '兄弟'],
    westernHouses: [11, 3],
    westernPlanets: ['mercury', 'jupiter', 'uranus'],
    sharedFocus:
      '兩套體系都鼓勵你辨別「消耗型社交」與「滋養型連結」，找到真正能與你並肩成長、互相啟發的同頻群體。',
    theoreticalDifference:
      '紫微區分私交摯友／手足（兄弟宮）與廣大社群人脈（僕役／交友宮）；西占則以第三宮看日常近境交流，以第十一宮看因共同理想與未來願景聚在一起的社群同盟。',
    reflectionQuestion: '回想近期最讓你感到充實的一場交流，它具備了什麼讓你願意繼續投入的元素？',
    reflectionExamples: [
      '「彼此可以真誠分享卡關與靈感、不用刻意維持完美人設的對談，最讓我感到被滋養。」',
      '「一起為了共同感興趣的主題做點實事，比單純吃飯寒暄更容易建立長久友誼。」',
    ],
  },
  {
    id: 'spirit',
    label: '精神世界與內在餘裕',
    subtitle: '思想哲思、獨處沉澱與心靈滋養',
    ziweiPalaces: ['福德', '疾厄'],
    westernHouses: [12, 9],
    westernPlanets: ['neptune', 'jupiter', 'moon'],
    sharedFocus:
      '兩者都強調外在成就之外的內在安頓——唯有定期為精神花園澆水，人才能在長期壓力與變動中維持清澈與溫柔。',
    theoreticalDifference:
      '紫微透過福德宮觀察精神品味、思慮慣性與晚年福澤；西占則由第九宮看哲學信仰與宏觀意義，由第十二宮看潛意識海、獨處療癒與放下執念的慈悲圓融。',
    reflectionQuestion: '當外界節奏變得特別吵雜時，你通常靠什麼方式讓內心重新安靜下來？',
    reflectionExamples: [
      '「閱讀、寫筆記或晚上一個人靜靜散步，能幫我把雜訊過濾掉，回到自己的中心。」',
      '「把感官交給音樂、自然風景或藝術作品，是我最不需要用力就能恢復平靜的方式。」',
    ],
  },
  {
    id: 'turning',
    label: '人生轉折與蛻變',
    subtitle: '階段更新、壓力轉化與破框重塑',
    ziweiPalaces: ['遷移', '命宮'],
    westernHouses: [8, 10],
    westernPlanets: ['pluto', 'uranus', 'saturn', 'northNode'],
    sharedFocus:
      '兩套系統都將轉折視為生命脫殼成長的自然節律，而非單純的意外——看懂週期變化，就能在風向轉變時更從容地調整船帆。',
    theoreticalDifference:
      '紫微以十年大限切換與四化（特別是化忌與流年連動）定位階段課題；西占則以土星回歸、天王星對分、冥王星深層轉化與北交點航向描繪長期演化。',
    reflectionQuestion: '面對正在醞釀或剛經歷的一場轉變，如果把它當成一次升級而非失去，你會看到什麼新機會？',
    reflectionExamples: [
      '「過去每次覺得舊模式再也走不下去時，事後回看其實都在推著我走向更適合的新舞台。」',
      '「允許轉變有一段迷茫過渡期，不急著立刻拿到全部答案，反而讓我走得更踏實。」',
    ],
  },
];

export function ConvergenceView({ profile, settings }: ConvergenceViewProps) {
  const [selectedThemeId, setSelectedThemeId] = useState<string>('career');

  const ziwei = useMemo(
    () => computeZiWeiChart(profile, settings.ziwei, new Date()),
    [profile, settings.ziwei]
  );
  const western = useMemo(
    () => computeWesternChart(profile, settings.western),
    [profile, settings.western]
  );

  const theme = useMemo(
    () => CONVERGENCE_THEMES.find((t) => t.id === selectedThemeId) ?? CONVERGENCE_THEMES[0],
    [selectedThemeId]
  );

  const relevantZiWeiPalaces = theme.ziweiPalaces
    .map((name) => ziwei.palaces.find((p) => p.name === name))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const relevantWesternHouses = !western.timeUnknown
    ? theme.westernHouses
        .map((num) => western.houses.find((h) => h.house === num))
        .filter((h): h is NonNullable<typeof h> => Boolean(h))
    : [];

  const relevantWesternPlanets = theme.westernPlanets
    .map((id) => western.planets.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <div className="phase2-stack animate-enter">
      <div>
        <div className="eyebrow">EAST MEETS WEST · 東西方命理雙重視角交會</div>
        <h1 className="workspace-h1" style={{ marginTop: 4 }}>
          {profile.name} 的東西方主題交會
        </h1>
        <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--ink-muted)', maxWidth: 780, lineHeight: 1.75 }}>
          針對同一個人生主題，分別以紫微斗數與西洋占星各自的理論語言進行觀察。我們不強行建立一對一對應，也不將兩者一致視為科學驗證，而是讓你從兩個獨立望遠鏡看見更立體的自己。
        </p>
      </div>

      {/* 8 Life Theme Tabs */}
      <div className="folio-panel" style={{ padding: '12px 16px' }}>
        <div className="theme-tabs-bar" role="group" aria-label="人生主題選擇">
          {CONVERGENCE_THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              id={`convergence-theme-${t.id}`}
              className={`filter-pill ${selectedThemeId === t.id ? 'is-on' : ''}`}
              onClick={() => setSelectedThemeId(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Side-by-Side Eastern vs Western Lenses */}
      <div className="convergence-columns">
        {/* Eastern Pillar: Zi Wei Dou Shu */}
        <section className="folio-panel folio-fiducial convergence-pillar">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span className="eyebrow">EASTERN LENS · 紫微斗數視角</span>
            <span className="tag">{ziwei.schoolName}</span>
          </div>
          <h2 className="font-serif-zh" style={{ margin: 0, fontSize: 19, color: 'var(--gold-bright)' }}>
            <Compass size={16} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            從「{theme.ziweiPalaces.map(formatPalaceTitle).join(' × ')}」切入
          </h2>

          {relevantZiWeiPalaces.map((palace) => {
            const pInfo = ZIWEI_PALACE_KNOWLEDGE[palace.name];
            return (
              <div key={palace.index} className="inspector-tip-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <strong className="font-serif-zh" style={{ fontSize: 14, color: 'var(--gold-bright)' }}>
                    {formatPalaceTitle(palace.name)}（{palace.heavenlyStem}
                    {palace.earthlyBranch}）
                    {palace.isBodyPalace ? ' · 身宮' : ''}
                  </strong>
                  <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                    大限 {palace.decadalRange[0]}–{palace.decadalRange[1]}歲
                  </span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                  {palace.majorStars.length === 0 ? (
                    <span className="tag tag-muted">空宮（借對宮星曜參照）</span>
                  ) : (
                    palace.majorStars.map((s) => (
                      <span key={s.name} className="tag">
                        {s.name}
                        {s.brightness ? `(${s.brightness})` : ''}
                        {s.mutagen ? ` 化${s.mutagen}` : ''}
                      </span>
                    ))
                  )}
                </div>
                <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.75 }}>
                  {palace.majorStars[0] && ZIWEI_STAR_KNOWLEDGE[palace.majorStars[0].name]
                    ? ZIWEI_STAR_KNOWLEDGE[palace.majorStars[0].name].summary
                    : pInfo?.summary}
                </p>
              </div>
            );
          })}
        </section>

        {/* Western Pillar: Tropical Astrology */}
        <section className="folio-panel folio-fiducial convergence-pillar">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span className="eyebrow">WESTERN LENS · 西洋占星視角</span>
            <span className="tag">{western.houseSystemLabel.split(' ')[0]}</span>
          </div>
          <h2 className="font-serif-zh" style={{ margin: 0, fontSize: 19, color: 'var(--gold-bright)' }}>
            <Layers size={16} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            從「第 {theme.westernHouses.join('、')} 宮與相關行星」切入
          </h2>

          {relevantWesternHouses.length > 0 ? (
            relevantWesternHouses.map((h) => {
              const hInfo = WESTERN_HOUSE_KNOWLEDGE[h.house];
              const inHouse = western.planets.filter((p) => p.house === h.house);
              return (
                <div key={h.house} className="inspector-tip-box">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <strong className="font-serif-zh" style={{ fontSize: 14, color: 'var(--gold-bright)' }}>
                      {hInfo.title}
                    </strong>
                    <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--gold-champagne)' }}>
                      宮頭 <span className="astro-glyph">{h.sign.glyph}</span> {h.sign.name} {h.formattedDegree}
                    </span>
                  </div>
                  <p style={{ margin: '0 0 6px', fontSize: 12.5, lineHeight: 1.75 }}>{hInfo.summary}</p>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                    宮內行星：
                    {inHouse.length > 0
                      ? inHouse.map((p) => `${p.name}(${p.sign.name})`).join('、')
                      : '無本命行星直接落入，以宮頭星座氣質為主'}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="tag tag-warning" style={{ padding: '7px 10px' }}>
              出生時間不明，以下先以本命相關行星的星座與相位作為觀察核心。
            </div>
          )}

          <div className="inspector-list">
            {relevantWesternPlanets.map((p) => (
              <div key={p.id} className="synastry-aspect-row">
                <div>
                  <strong style={{ color: 'var(--gold-bright)' }}>
                    <span className="astro-glyph">{p.glyph}</span> {p.name}
                  </strong>{' '}
                  <span style={{ color: 'var(--ink-secondary)' }}>
                    落於 {p.sign.name}（{p.sign.elementName}象）
                    {p.house ? ` · 第 ${p.house} 宮` : ''}
                  </span>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 2 }}>
                    {WESTERN_PLANET_KNOWLEDGE[p.id]?.subtitle}
                  </div>
                </div>
                <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--gold-champagne)' }}>
                  {p.formattedDegree}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Shared Focus, Theoretical Difference & Guided Reflection */}
      <section className="folio-panel phase2-card">
        <div className="phase2-grid-2">
          <div className="inspector-synthesis-box">
            <div className="eyebrow" style={{ marginBottom: 5 }}>
              <Sparkles size={11} style={{ verticalAlign: '-1px', marginRight: 4 }} />
              兩套系統共同關注的主題
            </div>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.8 }}>{theme.sharedFocus}</p>
          </div>
          <div className="inspector-tip-box">
            <div className="eyebrow" style={{ marginBottom: 5 }}>
              理論切角與架構差異
            </div>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.8 }}>{theme.theoreticalDifference}</p>
          </div>
        </div>

        <div className="inspector-reflection">
          <div className="inspector-reflection-label">CONVERGENCE REFLECTION · 雙重視角反思</div>
          <p className="inspector-reflection-intro">
            不必強求東西方說出完全一樣的答案，兩種視角交會之處往往能帶來最有趣的自我覺察：
          </p>
          <p style={{ fontWeight: 500 }}>{theme.reflectionQuestion}</p>
          <div className="reflection-examples-wrap">
            <span style={{ fontSize: 11.5, color: 'var(--gold-champagne)' }}>參考思考方向：</span>
            <ul className="reflection-examples-list">
              {theme.reflectionExamples.map((ex, i) => (
                <li key={i} className="reflection-example-item">
                  {ex}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
