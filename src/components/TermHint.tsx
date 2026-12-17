import { HelpCircle } from 'lucide-react';
import { GLOSSARY_MAP } from '../data/glossary';

interface TermHintProps {
  termId: string;
  label?: string;
  onOpenTerm: (termId: string) => void;
  compact?: boolean;
}

/**
 * Clickable observatory terminology badge that opens the corresponding
 * beginner-friendly explanation inside the slide-over 星象小學堂 drawer.
 */
export function TermHint({ termId, label, onOpenTerm, compact = false }: TermHintProps) {
  const entry = GLOSSARY_MAP[termId];
  if (!entry) return null;

  return (
    <button
      type="button"
      className={`term-hint-btn ${compact ? 'is-compact' : ''}`}
      title={`${entry.term}：${entry.shortDef}（點擊查看小學堂詳解）`}
      onClick={(e) => {
        e.stopPropagation();
        onOpenTerm(termId);
      }}
    >
      <span>{label ?? entry.term}</span>
      <HelpCircle size={compact ? 11 : 12} />
    </button>
  );
}
