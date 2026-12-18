import { useRef, useState, type ReactNode } from 'react';
import { Maximize2, Minimize2, Move, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';

interface ChartViewportProps {
  children: ReactNode;
  title?: string;
  isImmersive?: boolean;
  onToggleImmersive?: () => void;
  extraControls?: ReactNode;
}

const MIN_SCALE = 0.85;
const MAX_SCALE = 2.15;

/**
 * Interactive Observatory stage providing smooth zoom & pan controls
 * without hijacking normal mobile vertical page scrolling unless explicitly activated.
 */
export function ChartViewport({
  children,
  isImmersive = false,
  onToggleImmersive,
  extraControls,
}: ChartViewportProps) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [panEnabled, setPanEnabled] = useState(false);
  const [dragging, setDragging] = useState(false);
  const dragOrigin = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  const canDrag = panEnabled || scale > 1.02 || isImmersive;

  const zoomBy = (delta: number) => {
    setScale((prev) => {
      const next = Math.max(MIN_SCALE, Math.min(MAX_SCALE, Number((prev + delta).toFixed(2))));
      if (next <= 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  };

  const resetView = () => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
    setPanEnabled(false);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    // Only intercept wheel zoom when Ctrl/Meta is held or in full-screen immersive mode
    if (!e.ctrlKey && !e.metaKey && !isImmersive) return;
    e.preventDefault();
    zoomBy(e.deltaY < 0 ? 0.14 : -0.14);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canDrag) return;
    // Allow clicking buttons/interactive SVG targets cleanly when not dragging
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, select')) return;

    dragOrigin.current = {
      x: e.clientX,
      y: e.clientY,
      ox: offset.x,
      oy: offset.y,
    };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragOrigin.current) return;
    const dx = e.clientX - dragOrigin.current.x;
    const dy = e.clientY - dragOrigin.current.y;
    setOffset({
      x: Math.max(-360, Math.min(360, dragOrigin.current.ox + dx)),
      y: Math.max(-320, Math.min(320, dragOrigin.current.oy + dy)),
    });
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragOrigin.current = null;
  };

  return (
    <div className={`chart-viewport-shell ${isImmersive ? 'is-immersive' : ''}`}>
      <div className="chart-viewport-toolbar">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          {extraControls}
        </div>
        <div className="viewport-zoom-controls" role="group" aria-label="命盤縮放與平移控制">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => zoomBy(-0.15)}
            disabled={scale <= MIN_SCALE}
            title="縮小命盤"
            aria-label="縮小命盤"
          >
            <ZoomOut size={13} />
          </button>
          <span className="font-mono-num viewport-scale-label">{Math.round(scale * 100)}%</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => zoomBy(0.15)}
            disabled={scale >= MAX_SCALE}
            title="放大命盤"
            aria-label="放大命盤"
          >
            <ZoomIn size={13} />
          </button>
          <button
            type="button"
            className={`btn btn-ghost btn-sm ${panEnabled ? 'is-toggled' : ''}`}
            onClick={() => setPanEnabled((v) => !v)}
            title={panEnabled ? '關閉拖曳平移' : '啟用拖曳平移'}
            aria-label="切換拖曳平移"
          >
            <Move size={13} />
          </button>
          {(scale !== 1 || offset.x !== 0 || offset.y !== 0) && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={resetView}
              title="重設比例與位置"
              aria-label="重設視角"
            >
              <RotateCcw size={13} />
            </button>
          )}
          {onToggleImmersive && (
            <button
              type="button"
              id="toggle-fullscreen-chart-btn"
              className="btn btn-ghost btn-sm"
              onClick={onToggleImmersive}
              title={isImmersive ? '離開全螢幕沉浸模式' : '進入全螢幕沉浸模式'}
            >
              {isImmersive ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              <span>{isImmersive ? '離開全螢幕' : '全螢幕'}</span>
            </button>
          )}
        </div>
      </div>

      <div
        className={`chart-viewport-stage ${canDrag ? 'can-pan' : ''} ${dragging ? 'is-dragging' : ''}`}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        <div
          className="chart-viewport-canvas"
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
