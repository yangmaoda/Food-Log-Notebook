import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useStoredImageUrl } from '../hooks/useStoredImageUrl';

interface ImageLightboxProps {
  slotTitle: string;
  imageIds: string[];
  initialIndex: number;
  onClose: () => void;
}

function StripThumb({
  imageId,
  active,
  index,
  onSelect,
}: {
  imageId: string;
  active: boolean;
  index: number;
  onSelect: () => void;
}) {
  const { url } = useStoredImageUrl(imageId);
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`切换到第 ${index + 1} 张`}
      className={`w-12 h-12 rounded-lg overflow-hidden border-2 transition-all cursor-pointer shrink-0 ${
        active
          ? 'border-[#F2B880] scale-105'
          : 'border-transparent opacity-55 hover:opacity-90'
      }`}
    >
      {url ? (
        <img
          src={url}
          alt={`缩略图 ${index + 1}`}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full bg-[#2E2722]" />
      )}
    </button>
  );
}

export function ImageLightbox({
  slotTitle,
  imageIds,
  initialIndex,
  onClose,
}: ImageLightboxProps) {
  const [currentIndex, setCurrentIndex] = useState(() =>
    Math.min(Math.max(0, initialIndex), Math.max(0, imageIds.length - 1)),
  );
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [swipeDragX, setSwipeDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const dragStartRef = useRef<{
    x: number;
    y: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const lastWheelNavRef = useRef<number>(0);

  const currentImageId = imageIds[currentIndex];
  const { url } = useStoredImageUrl(currentImageId);
  const hasMultiple = imageIds.length > 1;

  const resetTransform = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
    setSwipeDragX(0);
  }, []);

  const goPrev = useCallback(() => {
    if (!hasMultiple) return;
    setCurrentIndex((prev) => (prev - 1 + imageIds.length) % imageIds.length);
    resetTransform();
  }, [hasMultiple, imageIds.length, resetTransform]);

  const goNext = useCallback(() => {
    if (!hasMultiple) return;
    setCurrentIndex((prev) => (prev + 1) % imageIds.length);
    resetTransform();
  }, [hasMultiple, imageIds.length, resetTransform]);

  const zoomByFactor = useCallback((factor: number) => {
    setScale((prev) => {
      const next = Math.min(5, Math.max(0.5, Number((prev * factor).toFixed(3))));
      if (next <= 1) {
        setOffset({ x: 0, y: 0 });
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        goPrev();
      } else if (e.key === 'ArrowRight') {
        goNext();
      } else if (e.key === '+' || e.key === '=') {
        zoomByFactor(1.18);
      } else if (e.key === '-') {
        zoomByFactor(0.85);
      } else if (e.key === '0') {
        resetTransform();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goNext, goPrev, onClose, resetTransform, zoomByFactor]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();

    // Support horizontal trackpad swipe when image is unzoomed
    if (
      hasMultiple &&
      scale <= 1.02 &&
      Math.abs(e.deltaX) > Math.abs(e.deltaY) &&
      Math.abs(e.deltaX) > 22
    ) {
      const now = Date.now();
      if (now - lastWheelNavRef.current > 340) {
        lastWheelNavRef.current = now;
        if (e.deltaX > 0) {
          goNext();
        } else {
          goPrev();
        }
      }
      return;
    }

    if (e.deltaY === 0) return;
    const zoomFactor = e.deltaY < 0 ? 1.12 : 0.89;
    zoomByFactor(zoomFactor);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      originX: offset.x,
      originY: offset.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;

    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragStartRef.current.moved = true;
    }

    if (scale > 1.02) {
      setOffset({
        x: dragStartRef.current.originX + dx,
        y: dragStartRef.current.originY + dy,
      });
    } else if (hasMultiple) {
      setSwipeDragX(dx * 0.6);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const wasMoved = dragStartRef.current.moved;
    const dx = e.clientX - dragStartRef.current.x;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    setIsDragging(false);
    dragStartRef.current = null;

    if (scale <= 1.02 && hasMultiple && Math.abs(dx) > 65) {
      if (dx > 0) {
        goPrev();
      } else {
        goNext();
      }
    } else {
      setSwipeDragX(0);
    }

    // Close only when user clicked directly on backdrop without dragging
    if (!wasMoved && e.target === e.currentTarget) {
      onClose();
    }
  };

  const handleImageDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (scale > 1.05) {
      resetTransform();
    } else {
      setScale(2);
    }
  };

  const zoomPercentage = Math.round(scale * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${slotTitle} 大图查看`}
      className="fixed inset-0 z-50 flex flex-col bg-[#16120F]/94 text-[#FAF7F2] backdrop-blur-sm select-none"
    >
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-6 px-6 py-4 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-journal-serif text-base font-medium text-[#FAF7F2] whitespace-nowrap">
            {slotTitle}
          </span>
          <span aria-hidden="true" className="text-white/30">
            ·
          </span>
          <span className="font-tabular-mono text-xs text-white/70 whitespace-nowrap">
            {currentIndex + 1} / {imageIds.length}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => zoomByFactor(0.84)}
            title="缩小 (-)"
            className="w-9 h-9 rounded-lg flex items-center justify-center bg-white/8 hover:bg-white/15 text-white/90 transition-colors cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="font-tabular-mono text-xs text-white/85 w-12 text-center">
            {zoomPercentage}%
          </span>
          <button
            type="button"
            onClick={() => zoomByFactor(1.19)}
            title="放大 (+)"
            className="w-9 h-9 rounded-lg flex items-center justify-center bg-white/8 hover:bg-white/15 text-white/90 transition-colors cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={resetTransform}
            title="重置缩放 (0)"
            className="px-3 h-9 rounded-lg flex items-center gap-1.5 bg-white/8 hover:bg-white/15 text-xs font-medium text-white/90 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>适应</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            title="关闭 (ESC)"
            aria-label="关闭大图查看"
            className="ml-2 w-9 h-9 rounded-lg flex items-center justify-center bg-white/10 hover:bg-[#B93829] text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Viewport Stage */}
      <div
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          setIsDragging(false);
          setSwipeDragX(0);
          dragStartRef.current = null;
        }}
        className={`relative flex-1 overflow-hidden flex items-center justify-center touch-none ${
          scale > 1.02
            ? isDragging
              ? 'cursor-grabbing'
              : 'cursor-grab'
            : hasMultiple
              ? 'cursor-grab'
              : 'cursor-default'
        }`}
      >
        {hasMultiple && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            onPointerDown={(e) => e.stopPropagation()}
            aria-label="上一张图片"
            className="absolute left-5 z-20 w-11 h-11 rounded-full bg-black/45 hover:bg-black/75 border border-white/15 flex items-center justify-center text-white transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {url ? (
          <img
            src={url}
            alt={`${slotTitle} 第 ${currentIndex + 1} 张大图`}
            referrerPolicy="no-referrer"
            draggable={false}
            onDoubleClick={handleImageDoubleClick}
            style={{
              transform: `translate3d(${offset.x + swipeDragX}px, ${offset.y}px, 0) scale(${scale})`,
              transition: isDragging
                ? 'none'
                : 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            className="max-w-[88vw] max-h-[76vh] object-contain rounded-lg shadow-2xl pointer-events-auto"
          />
        ) : (
          <div className="text-sm text-white/60">图片加载中...</div>
        )}

        {hasMultiple && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            onPointerDown={(e) => e.stopPropagation()}
            aria-label="下一张图片"
            className="absolute right-5 z-20 w-11 h-11 rounded-full bg-black/45 hover:bg-black/75 border border-white/15 flex items-center justify-center text-white transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Bottom Thumbnail Strip & Controls Hint */}
      <footer className="px-6 py-3.5 border-t border-white/10 flex flex-col items-center gap-2.5 shrink-0">
        {hasMultiple && (
          <div className="flex items-center gap-2 overflow-x-auto max-w-full py-1 px-2">
            {imageIds.map((imgId, idx) => (
              <StripThumb
                key={imgId}
                imageId={imgId}
                index={idx}
                active={idx === currentIndex}
                onSelect={() => {
                  setCurrentIndex(idx);
                  resetTransform();
                }}
              />
            ))}
          </div>
        )}
        <p className="text-xs text-white/55 text-center">
          鼠标滚轮缩放 · 放大后按住拖拽移动 ·{' '}
          {hasMultiple ? '左右键或横向滑动切换图片 · ' : ''}
          双击重置 · ESC 退出
        </p>
      </footer>
    </div>
  );
}
