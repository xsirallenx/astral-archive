import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Search, Sparkles, X } from 'lucide-react';
import {
  GLOSSARY_MAP,
  GLOSSARY_TERMS,
  type GlossaryCategory,
  type GlossaryTerm,
} from '../data/glossary';

type CategoryFilter = 'all' | GlossaryCategory;

interface GlossaryContentProps {
  initialTermId?: string | null;
  onSelectTerm?: (termId: string) => void;
  compact?: boolean;
}

const CATEGORY_LABELS: Record<CategoryFilter, string> = {
  all: '全部詞條',
  ziwei: '紫微斗數',
  western: '西洋占星',
  general: '觀盤原則',
};

const QUICK_PICKS = ['feiru', 'zihua', 'sanfang', 'sihua', 'konggong', 'orb', 'applying', 'retrograde'];

export function GlossaryContent({
  initialTermId = null,
  onSelectTerm,
  compact = false,
}: GlossaryContentProps) {
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState('');
  const [focusedId, setFocusedId] = useState<string | null>(initialTermId);

  useEffect(() => {
    if (initialTermId) {
      setFocusedId(initialTermId);
      setQuery('');
      setCategory('all');
    }
  }, [initialTermId]);

  const filteredTerms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOSSARY_TERMS.filter((t) => {
      if (category !== 'all' && t.category !== category) return false;
      if (!q) return true;
      return (
        t.term.toLowerCase().includes(q) ||
        (t.english && t.english.toLowerCase().includes(q)) ||
        t.shortDef.toLowerCase().includes(q) ||
        t.detail.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const handleFocusTerm = (id: string) => {
    setFocusedId(id);
    setQuery('');
    setCategory('all');
    onSelectTerm?.(id);
  };

  const renderTermCard = (item: GlossaryTerm) => {
    const isFocused = focusedId === item.id;
    return (
      <article
        key={item.id}
        id={`glossary-term-${item.id}`}
        className={`glossary-card ${isFocused ? 'is-focused' : ''}`}
      >
        <div className="glossary-card-head">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h3 className="glossary-term-title">{item.term}</h3>
              {item.english && (
                <span className="font-mono-num" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                  {item.english}
                </span>
              )}
            </div>
          </div>
          <span className="tag tag-muted">
            {item.category === 'ziwei'
              ? '紫微斗數'
              : item.category === 'western'
                ? '西洋占星'
                : '觀盤原則'}
          </span>
        </div>

        <p className="glossary-short">{item.shortDef}</p>
        <p className="glossary-detail">{item.detail}</p>

        {item.example && (
          <div className="glossary-example">
            <span className="glossary-example-label">白話舉例</span>
            <p>{item.example}</p>
          </div>
        )}

        {item.relatedIds && item.relatedIds.length > 0 && (
          <div className="glossary-related">
            <span style={{ fontSize: 11, color: 'var(--ink-muted)' }}>延伸閱讀：</span>
            {item.relatedIds.map((rid) => {
              const rel = GLOSSARY_MAP[rid];
              if (!rel) return null;
              return (
                <button
                  key={rid}
                  type="button"
                  className="glossary-related-btn"
                  onClick={() => handleFocusTerm(rid)}
                >
                  {rel.term.split('（')[0]}
                </button>
              );
            })}
          </div>
        )}
      </article>
    );
  };

  // If a specific term is focused in compact drawer mode, show it prominently at top
  const focusedTerm = focusedId ? GLOSSARY_MAP[focusedId] : null;
  const remainingTerms = focusedTerm
    ? filteredTerms.filter((t) => t.id !== focusedTerm.id)
    : filteredTerms;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Search & Category Controls */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 220px' }}>
          <Search
            size={14}
            color="var(--ink-muted)"
            style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            type="text"
            className="field-input"
            style={{ paddingLeft: 32, paddingTop: 8, paddingBottom: 8, fontSize: 13 }}
            placeholder="搜尋名詞，例如：飛入、自化、容許度、空宮..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (e.target.value) setFocusedId(null);
            }}
          />
        </div>

        <div className="segmented" role="group" aria-label="小學堂分類">
          {(['all', 'ziwei', 'western', 'general'] as CategoryFilter[]).map((cat) => (
            <button
              key={cat}
              type="button"
              className={`segmented-btn ${category === cat ? 'is-active' : ''}`}
              onClick={() => {
                setCategory(cat);
                setFocusedId(null);
              }}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

      {/* Quick-jump frequent beginner questions */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        <span style={{ fontSize: 11, color: 'var(--ink-muted)' }}>新手常查：</span>
        {QUICK_PICKS.map((id) => {
          const t = GLOSSARY_MAP[id];
          if (!t) return null;
          return (
            <button
              key={id}
              type="button"
              className={`filter-pill ${focusedId === id ? 'is-on' : ''}`}
              onClick={() => handleFocusTerm(id)}
            >
              {t.term.split('（')[0]}
            </button>
          );
        })}
      </div>

      {/* Focused Highlight Term */}
      {focusedTerm && (
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 8,
            }}
          >
            <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Sparkles size={11} /> 目前查詢詞條
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setFocusedId(null)}
            >
              瀏覽全部詞條
            </button>
          </div>
          {renderTermCard(focusedTerm)}
        </div>
      )}

      {/* Term List */}
      <div className={compact ? 'glossary-stack' : 'glossary-grid'}>
        {remainingTerms.map(renderTermCard)}
      </div>

      {filteredTerms.length === 0 && (
        <div
          className="folio-panel"
          style={{ padding: 24, textAlign: 'center', color: 'var(--ink-muted)', fontSize: 13 }}
        >
          找不到符合「{query}」的名詞，試試看搜尋「飛入」「三方四正」「容許度」或切換分類。
        </div>
      )}
    </div>
  );
}

export function GlossaryView({
  initialTermId,
}: {
  initialTermId?: string | null;
}) {
  return (
    <div className="page-container animate-enter">
      <div>
        <div className="eyebrow">ASTRAL PRIMER · 星象小學堂與名詞解釋</div>
        <h1 className="workspace-h1" style={{ marginTop: 4 }}>
          星象小學堂 · 觀盤名詞指南
        </h1>
        <p style={{ color: 'var(--ink-muted)', margin: '6px 0 0', maxWidth: 740, lineHeight: 1.8 }}>
          不是每個人天生都懂什麼是「飛入」「自化」「三方四正」或「容許度」。這裡用白話、不帶神秘壓力的方式，幫你快速讀懂東西方命盤上的每個專有名詞。看盤時也可以隨時點選介面上的小問號標籤直接查閱。
        </p>
      </div>

      <GlossaryContent initialTermId={initialTermId} />
    </div>
  );
}

interface GlossaryDrawerProps {
  open: boolean;
  termId: string | null;
  onClose: () => void;
  onOpenFullRoom: () => void;
}

export function GlossaryDrawer({
  open,
  termId,
  onClose,
  onOpenFullRoom,
}: GlossaryDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="glossary-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="星象小學堂快速名詞字典"
      onClick={onClose}
    >
      <div
        className="folio-panel glossary-drawer-sheet animate-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="glossary-drawer-header">
          <div>
            <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <BookOpen size={12} /> ASTRAL PRIMER · 星象小學堂
            </div>
            <h2 className="font-serif-zh" style={{ margin: '4px 0 0', fontSize: 18, color: 'var(--gold-bright)' }}>
              隨查名詞小字典
            </h2>
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                onClose();
                onOpenFullRoom();
              }}
            >
              展開完整小學堂
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onClose}
              aria-label="關閉小學堂"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <hr className="hairline-divider" />

        <div className="glossary-drawer-body">
          <GlossaryContent initialTermId={termId} compact />
        </div>
      </div>
    </div>
  );
}
