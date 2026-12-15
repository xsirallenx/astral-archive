import { Sparkles, Compass, Eye } from 'lucide-react';
import { ArmillarySphere } from './ArmillarySphere';

const COLOR_SWATCHES = [
  { name: '深空墨黑 Void', token: '--bg-void', hex: '#050811' },
  { name: '午夜觀測 Observatory', token: '--bg-observatory', hex: '#090E1B' },
  { name: '古籍書頁 Folio Ink', token: '--bg-folio', hex: '#0E1526' },
  { name: '香檳金 Champagne Gold', token: '--gold-champagne', hex: '#DFC48D' },
  { name: '古銅金 Antique Brass', token: '--brass-antique', hex: '#B08D55' },
  { name: '暖象牙白 Warm Ivory', token: '--ink-ivory', hex: '#F2ECE0' },
  { name: '礦石青綠（化祿）', token: '--mutagen-lu', hex: '#88B392' },
  { name: '古銅琥珀（化權）', token: '--mutagen-quan', hex: '#D39C64' },
  { name: '青金石藍（化科）', token: '--mutagen-ke', hex: '#88A4C2' },
  { name: '硃砂暗紅（化忌）', token: '--mutagen-ji', hex: '#C8736D' },
];

export function DesignSystemView() {
  return (
    <div className="page-container animate-enter">
      <div>
        <div className="eyebrow">PHASE 01 · VISUAL & INTERACTION SPECIFICATION</div>
        <h1 className="workspace-h1" style={{ marginTop: 4 }}>
          視覺規範與設計語言
        </h1>
        <p style={{ color: 'var(--ink-muted)', margin: '6px 0 0', maxWidth: 720 }}>
          本頁彙整「星籍 Astral Archive」的色彩、字體、黃銅刻度線條、礦物顏料語意標籤與儀式動態規範，方便你在進入第二階段頁面擴展前確認整體美學基調。
        </p>
      </div>

      {/* Three Aesthetic Pillars */}
      <section className="settings-grid">
        <div className="folio-panel folio-fiducial settings-card">
          <div className="eyebrow">PILLAR I</div>
          <h2 className="font-serif-zh" style={{ margin: 0, fontSize: 18, color: 'var(--gold-bright)' }}>
            皇家天文台 · Royal Observatory
          </h2>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.8 }}>
            以古典渾天儀、星象盤與細緻 1px 黃銅刻度作為介面骨架，所有邊界與分割線維持低對比金屬光澤，避免厚重邊框與霓虹發光。
          </p>
        </div>
        <div className="folio-panel folio-fiducial settings-card">
          <div className="eyebrow">PILLAR II</div>
          <h2 className="font-serif-zh" style={{ margin: 0, fontSize: 18, color: 'var(--gold-bright)' }}>
            宇宙觀測站 · Cosmic Observatory
          </h2>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.8 }}>
            以真實星曆與可操作 SVG 星盤為主角：點擊星曜、宮位或相位線時，關聯連線即時亮起，無關資訊柔化退場，讓動畫服務於理解而非干擾。
          </p>
        </div>
        <div className="folio-panel folio-fiducial settings-card">
          <div className="eyebrow">PILLAR III</div>
          <h2 className="font-serif-zh" style={{ margin: 0, fontSize: 18, color: 'var(--gold-bright)' }}>
            私人命理手札 · Archival Folio
          </h2>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.8 }}>
            在深靛藍玻璃表面疊加極細微紙張纖維肌理與暖象牙文字，搭配自我觀察提問欄，使介面具有可長期翻閱收藏的檔案館溫度。
          </p>
        </div>
      </section>

      {/* Color & Mineral Pigment Palette */}
      <section className="folio-panel settings-card">
        <div className="eyebrow">01 · COLOR & MINERAL PIGMENT SYSTEM</div>
        <h2 className="font-serif-zh" style={{ margin: 0, fontSize: 17 }}>
          色彩與礦物顏料系統
        </h2>
        <div className="swatch-grid">
          {COLOR_SWATCHES.map((s) => (
            <div key={s.token} className="swatch-card">
              <div className="swatch-color" style={{ background: s.hex }} />
              <div className="swatch-meta">
                <span style={{ fontSize: 12, color: 'var(--ink-ivory)' }}>{s.name}</span>
                <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                  {s.hex}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Typography & Specimen */}
      <section className="settings-grid">
        <div className="folio-panel settings-card">
          <div className="eyebrow">02 · TYPOGRAPHY HIERARCHY</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>Display / Ceremonial · Cormorant Garamond</div>
              <div className="font-display" style={{ fontSize: 32, letterSpacing: '0.12em', color: 'var(--gold-bright)' }}>
                Astral Archive
              </div>
            </div>
            <hr className="hairline-divider" />
            <div>
              <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>Chinese Serif Headings · Noto Serif TC</div>
              <div className="font-serif-zh" style={{ fontSize: 22, letterSpacing: '0.1em' }}>
                紫微斗數與回歸黃道・雙星交會
              </div>
            </div>
            <hr className="hairline-divider" />
            <div>
              <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>Ephemeris Numerals · JetBrains Mono (Tabular)</div>
              <div className="font-mono-num" style={{ fontSize: 15, color: 'var(--gold-champagne)' }}>
                ☉ 27°20′ Taurus · 25.03°N 121.57°E · UTC+08:00
              </div>
            </div>
          </div>
        </div>

        <div className="folio-panel settings-card">
          <div className="eyebrow">03 · INTERACTIVE CONTROLS & MOTIFS</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <button type="button" className="btn btn-ceremony">
              <Sparkles size={15} /> 展開我的宇宙
            </button>
            <button type="button" className="btn">
              <Compass size={14} /> 三方四正
            </button>
            <button type="button" className="btn btn-ghost">
              <Eye size={14} /> 觀星模式
            </button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <span className="mutagen-badge mutagen-祿">祿</span>
            <span className="mutagen-badge mutagen-權">權</span>
            <span className="mutagen-badge mutagen-科">科</span>
            <span className="mutagen-badge mutagen-忌">忌</span>
            <span className="tag">土五局</span>
            <span className="tag tag-muted">普拉西德制</span>
            <span className="tag tag-warning">℞ 逆行標記</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 6 }}>
            <ArmillarySphere compact />
          </div>
        </div>
      </section>
    </div>
  );
}
