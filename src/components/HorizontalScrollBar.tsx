import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface HorizontalScrollBarProps {
  label?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  ariaLabel?: string;
}

export const HorizontalScrollBar: React.FC<HorizontalScrollBarProps> = ({
  label,
  children,
  className = '',
  contentClassName = 'gap-1.5',
  ariaLabel,
}) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  // Mouse drag state (touch devices use native momentum swipe)
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });
  const suppressClickRef = useRef(false);

  const updateScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(maxScroll - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    updateScrollState();

    const rafId = window.requestAnimationFrame(updateScrollState);
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => updateScrollState())
        : null;
    ro?.observe(el);

    const mo =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => updateScrollState())
        : null;
    mo?.observe(el, { childList: true, subtree: true });

    window.addEventListener('resize', updateScrollState);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      mo?.disconnect();
      window.removeEventListener('resize', updateScrollState);
    };
  }, [updateScrollState, children]);

  const handleSlide = (direction: 'left' | 'right') => {
    const el = scrollerRef.current;
    if (!el) return;
    const step = Math.max(160, Math.round(el.clientWidth * 0.68));
    el.scrollBy({
      left: direction === 'right' ? step : -step,
      behavior: 'smooth',
    });
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = scrollerRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };

    const handleWindowMouseMove = (moveEvent: MouseEvent) => {
      if (!dragStateRef.current.active || !scrollerRef.current) return;
      const dx = moveEvent.clientX - dragStateRef.current.startX;
      if (Math.abs(dx) > 5) {
        dragStateRef.current.moved = true;
      }
      if (dragStateRef.current.moved) {
        scrollerRef.current.scrollLeft = dragStateRef.current.startScrollLeft - dx;
      }
    };

    const handleWindowMouseUp = () => {
      if (dragStateRef.current.moved) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 80);
      }
      dragStateRef.current.active = false;
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <div className={`flex items-center gap-2 min-w-0 w-full ${className}`}>
      {label && <div className="shrink-0 flex items-center">{label}</div>}
      <div className="relative flex-1 min-w-0">
        <div
          ref={scrollerRef}
          role="region"
          aria-label={ariaLabel}
          onScroll={updateScrollState}
          onMouseDown={handleMouseDown}
          onClickCapture={handleClickCapture}
          className={`horizontal-scroll-area flex items-center overflow-x-auto no-scrollbar select-none py-0.5 ${
            canScrollLeft ? 'pl-8' : ''
          } ${canScrollRight ? 'pr-10' : ''} ${contentClassName}`}
        >
          {children}
        </div>

        {canScrollLeft && (
          <div className="pointer-events-none absolute inset-y-0 left-0 w-12 flex items-center bg-gradient-to-r from-white via-white/95 to-transparent pl-0.5">
            <button
              type="button"
              onClick={() => handleSlide('left')}
              aria-label="왼쪽으로 넘기기"
              className="pointer-events-auto w-7 h-7 rounded-full bg-white border border-slate-300 shadow-xs text-slate-700 hover:bg-slate-100 active:scale-95 flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        )}

        {canScrollRight && (
          <div className="pointer-events-none absolute inset-y-0 right-0 w-14 flex items-center justify-end bg-gradient-to-l from-white via-white/95 to-transparent pr-0.5">
            <button
              type="button"
              onClick={() => handleSlide('right')}
              aria-label="오른쪽으로 넘기기"
              className="pointer-events-auto w-7 h-7 rounded-full bg-white border border-slate-300 shadow-xs text-slate-700 hover:bg-slate-100 active:scale-95 flex items-center justify-center"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
