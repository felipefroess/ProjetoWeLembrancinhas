'use client';

import React, { useRef, useState, useCallback, useEffect } from 'react';
import { CATEGORIES } from '@/data/categories';
import { Category, CategoryId } from '@/types';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import styles from './CategoryFilter.module.css';

interface CategoryFilterProps {
  selectedCategory: CategoryId;
  onSelectCategory: (categoryId: CategoryId) => void;
  categories?: Category[];
}

export function CategoryFilter({
  selectedCategory,
  onSelectCategory,
  categories = CATEGORIES
}: CategoryFilterProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [scrollState, setScrollState] = useState({
    hasOverflow: false,
    canScrollLeft: false,
    canScrollRight: false,
    thumbWidthPct: 40,
    thumbLeftPct: 0,
  });

  const updateScrollState = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    const maxScroll = Math.max(0, scrollWidth - clientWidth);
    const hasOverflow = maxScroll > 4;
    const canScrollLeft = scrollLeft > 2;
    const canScrollRight = scrollLeft < maxScroll - 4;
    const thumbWidthPct =
      scrollWidth > 0
        ? Math.max(16, Math.min(100, (clientWidth / scrollWidth) * 100))
        : 100;
    const thumbLeftPct =
      maxScroll > 0
        ? Math.max(0, Math.min(100 - thumbWidthPct, (scrollLeft / maxScroll) * (100 - thumbWidthPct)))
        : 0;

    setScrollState((prev) => {
      if (
        prev.hasOverflow === hasOverflow &&
        prev.canScrollLeft === canScrollLeft &&
        prev.canScrollRight === canScrollRight &&
        Math.abs(prev.thumbWidthPct - thumbWidthPct) < 0.2 &&
        Math.abs(prev.thumbLeftPct - thumbLeftPct) < 0.2
      ) {
        return prev;
      }
      return { hasOverflow, canScrollLeft, canScrollRight, thumbWidthPct, thumbLeftPct };
    });
  }, []);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;

    const rafId = requestAnimationFrame(updateScrollState);
    el.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updateScrollState)
        : null;
    resizeObserver?.observe(el);

    return () => {
      cancelAnimationFrame(rafId);
      el.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
      resizeObserver?.disconnect();
    };
  }, [updateScrollState, categories]);

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = listRef.current;
    const track = trackRef.current;
    if (!el || !track) return;

    const rect = track.getBoundingClientRect();
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) return;

    const thumbWidthPx = (scrollState.thumbWidthPct / 100) * rect.width;
    const availableWidth = Math.max(1, rect.width - thumbWidthPx);
    const clickPos = e.clientX - rect.left - thumbWidthPx / 2;
    const ratio = Math.max(0, Math.min(1, clickPos / availableWidth));

    el.scrollTo({ left: ratio * maxScroll, behavior: 'smooth' });
  };

  const handleThumbPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();

    const el = listRef.current;
    const track = trackRef.current;
    if (!el || !track) return;

    const startX = e.clientX;
    const startScrollLeft = el.scrollLeft;
    const maxScroll = el.scrollWidth - el.clientWidth;
    const trackWidth = track.clientWidth;
    const thumbWidthPx = (scrollState.thumbWidthPct / 100) * trackWidth;
    const availableTrackPx = Math.max(1, trackWidth - thumbWidthPx);

    setIsDragging(true);

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const scrollDelta = (deltaX / availableTrackPx) * maxScroll;
      el.scrollLeft = Math.max(0, Math.min(maxScroll, startScrollLeft + scrollDelta));
    };

    const handlePointerUp = () => {
      setIsDragging(false);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
  };

  const handleScroll = (direction: 'left' | 'right') => {
    const el = listRef.current;
    if (!el) return;
    const scrollAmount = Math.max(280, Math.floor(el.clientWidth * 0.7));

    if (direction === 'left') {
      if (el.scrollLeft <= scrollAmount + 40) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollTo({
          left: Math.max(0, el.scrollLeft - scrollAmount),
          behavior: 'smooth',
        });
      }
    } else {
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll - el.scrollLeft <= scrollAmount + 40) {
        el.scrollTo({ left: maxScroll, behavior: 'smooth' });
      } else {
        el.scrollTo({
          left: Math.min(maxScroll, el.scrollLeft + scrollAmount),
          behavior: 'smooth',
        });
      }
    }
  };

  const handleCategoryClick = (catId: CategoryId) => {
    onSelectCategory(catId);
    const el = listRef.current;
    if (!el) return;

    if (catId === 'todos') {
      el.scrollTo({ left: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className={styles.filterSection}>
      <div className={styles.decorBlobLeft} aria-hidden="true" />
      <div className={styles.decorBlobRight} aria-hidden="true" />
      <div className={styles.container}>
        <svg
          className={styles.decorSparkleLeft}
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z" />
        </svg>

        <svg
          className={styles.decorHeartRight}
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>

        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            Categorias em Destaque
          </h2>
          <div className={styles.headerNavButtons}>
            <button
              type="button"
              onClick={() => handleScroll('left')}
              className={`${styles.headerNavBtn} ${scrollState.canScrollLeft ? styles.headerNavBtnActive : ''}`}
              aria-label="Ver categorias anteriores"
              title="Categorias anteriores"
              disabled={!scrollState.canScrollLeft}
            >
              <ChevronLeft size={16} strokeWidth={2.5} />
            </button>
            <button
              type="button"
              onClick={() => handleScroll('right')}
              className={`${styles.headerNavBtn} ${scrollState.canScrollRight ? styles.headerNavBtnActive : ''}`}
              aria-label="Ver mais categorias"
              title="Mais categorias"
              disabled={!scrollState.canScrollRight}
            >
              <ChevronRight size={16} strokeWidth={2.5} />
            </button>
          </div>
        </div>

        <div className={styles.listWrapper}>
          {scrollState.canScrollLeft && (
            <div className={styles.fadeLeft} aria-hidden="true" />
          )}

          <div ref={listRef} className={styles.categoriesList}>
            {categories.map((cat, index) => {
              const isSelected = selectedCategory === cat.id;
              const isUpcomingHighlight = index === 1 && cat.id !== 'todos';
              const isNatal = cat.id === 'natal';

              return (
                <button
                  key={cat.id}
                  onClick={() => handleCategoryClick(cat.id)}
                  className={`${isSelected ? styles.categoryButtonSelected : styles.categoryButton} ${isUpcomingHighlight && !isSelected ? styles.categoryButtonHighlight : ''} ${isNatal ? styles.categoryButtonNatal : ''}`}
                  title={isNatal ? 'Coleção Especial de Natal' : isUpcomingHighlight ? 'Evento comemorativo em destaque!' : undefined}
                >
                  <span>{cat.name}</span>
                  {isNatal && (
                    <img
                      src="/images/natal/touca-natal.png"
                      alt="Touca de Natal"
                      className={styles.natalSantaHat}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {scrollState.canScrollRight && (
            <div className={styles.fadeRight} aria-hidden="true" />
          )}
        </div>

        {scrollState.hasOverflow && (
          <div className={styles.desktopScrollbarSection}>
            <div className={styles.scrollbarControlRow}>
              <button
                type="button"
                onClick={() => handleScroll('left')}
                disabled={!scrollState.canScrollLeft}
                className={styles.barEndBtn}
                aria-label="Rolar categorias para a esquerda"
              >
                <ChevronLeft size={13} strokeWidth={2.2} aria-hidden="true" />
              </button>

              <div
                ref={trackRef}
                onClick={handleTrackClick}
                className={styles.customScrollbarTrack}
                title="Clique ou arraste para navegar entre as categorias"
                role="presentation"
              >
                <div className={styles.customScrollbarLine} />
                <div
                  onPointerDown={handleThumbPointerDown}
                  onClick={(e) => e.stopPropagation()}
                  className={`${styles.customScrollbarThumb} ${isDragging ? styles.customScrollbarThumbDragging : ''}`}
                  style={{
                    width: `${scrollState.thumbWidthPct}%`,
                    left: `${scrollState.thumbLeftPct}%`,
                  }}
                />
              </div>

              <button
                type="button"
                onClick={() => handleScroll('right')}
                disabled={!scrollState.canScrollRight}
                className={styles.barEndBtn}
                aria-label="Rolar categorias para a direita"
              >
                <ChevronRight size={13} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
