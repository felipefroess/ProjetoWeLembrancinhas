'use client';

import React, { useState, useRef, useEffect } from 'react';
import { CategoryId, Product, ProductVariation } from '@/types';
import { useCart } from '@/context/CartContext';
import { Tag, Heart, Layers } from 'lucide-react';
import { CATEGORIES } from '@/data/categories';
import { getVariationBasePrice, parsePriceValue } from '@/lib/pricing';
import {
  getVariationCategoryNames,
  getVariationsForCategory,
  resolveCategoryName,
} from '@/lib/search';
import styles from './ProductCard.module.css';

interface ProductCardProps {
  product: Product;
  isMostRequested?: boolean;
  categoryName?: string;
  categoryNames?: string[];
  categoryNameMap?: Map<string, string>;
  activeCategoryId?: CategoryId;
  preferredVariationId?: string;
  revealIndex?: number;
}

export function ProductCard({
  product,
  isMostRequested,
  categoryName,
  categoryNames,
  categoryNameMap,
  activeCategoryId,
  preferredVariationId,
  revealIndex = 0,
}: ProductCardProps) {
  const { openCustomizationModal } = useCart();
  const cardRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const visibleVariations = getVariationsForCategory(
    product,
    activeCategoryId,
    categoryNameMap
  );
  const syncKey = `${product.id}_${activeCategoryId || 'todos'}_${preferredVariationId || ''}`;
  const [prevSyncKey, setPrevSyncKey] = useState(syncKey);
  const [userSelectedVariationId, setUserSelectedVariationId] = useState<string | null>(null);

  if (syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    setUserSelectedVariationId(null);
  }

  const scopedPreferredVariationId =
    preferredVariationId && visibleVariations.some((v) => v.id === preferredVariationId)
      ? preferredVariationId
      : activeCategoryId && activeCategoryId !== 'todos' && visibleVariations.length === 1
        ? visibleVariations[0].id
        : null;

  const activeVariationId = userSelectedVariationId ?? scopedPreferredVariationId ?? null;
  const selectedVariation = activeVariationId
    ? visibleVariations.find((v) => v.id === activeVariationId) || null
    : null;
  const currentImage =
    (selectedVariation?.images && selectedVariation.images.length > 0
      ? selectedVariation.images[0]
      : selectedVariation?.image) || product.image;

  const isImageLoaded = loadedSrc === currentImage;

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoadedSrc(currentImage);
    }
  }, [currentImage]);

  useEffect(() => {
    if (isVisible) return;
    const node = cardRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: '40px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [isVisible]);

  const fallbackPrimaryCategory =
    categoryName ||
    categoryNameMap?.get(product.category) ||
    CATEGORIES.find((c) => c.id === product.category)?.name ||
    resolveCategoryName(product.category, categoryNameMap);

  const displayedCategoryNames = (() => {
    if (userSelectedVariationId && selectedVariation) {
      const varNames = getVariationCategoryNames(
        product,
        selectedVariation,
        categoryNameMap
      );
      if (varNames.length > 0) return varNames;
    }
    if (categoryNames && categoryNames.length > 0) {
      return categoryNames;
    }
    return fallbackPrimaryCategory ? [fallbackPrimaryCategory] : [];
  })();

  const resolvedCategoryLabel =
    displayedCategoryNames.length <= 2
      ? displayedCategoryNames.join(', ')
      : `${displayedCategoryNames.slice(0, 2).join(', ')} +${displayedCategoryNames.length - 2}`;

  const resolvedCategoryTitle =
    displayedCategoryNames.length > 1
      ? `Categorias: ${displayedCategoryNames.join(', ')}`
      : `Categoria: ${resolvedCategoryLabel}`;

  const rawProductPrice = parsePriceValue(product.price);

  const allVariationPrices = visibleVariations
    .map((v) => getVariationBasePrice(product, v))
    .filter((p) => p > 0);

  const minPrice = allVariationPrices.length > 0 ? Math.min(...allVariationPrices) : rawProductPrice;
  const maxPrice = allVariationPrices.length > 0 ? Math.max(...allVariationPrices) : rawProductPrice;
  const hasVaryingPrices = allVariationPrices.length > 1 && minPrice !== maxPrice;

  const displayPrice = selectedVariation
    ? getVariationBasePrice(product, selectedVariation)
    : minPrice;

  const validDiscounts = (product.quantityDiscounts || []).filter(
    (d) => typeof d.price === 'number' && d.price > 0 && typeof d.minQuantity === 'number' && d.minQuantity > 1
  );
  const lowestTierPrice = validDiscounts.length > 0
    ? Math.min(...validDiscounts.map((d) => d.price))
    : null;

  const formattedPriceNumber = (Number(displayPrice) || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const displayDescription =
    selectedVariation && selectedVariation.description && selectedVariation.description.trim()
      ? selectedVariation.description.trim()
      : (product.description || '');

  const handleSelectVariation = (e: React.MouseEvent, v: ProductVariation) => {
    e.stopPropagation();
    setUserSelectedVariationId(v.id);
  };

  const handleOpenModal = () => {
    openCustomizationModal(product, selectedVariation?.id, activeCategoryId);
  };

  return (
    <div
      ref={cardRef}
      className={`${styles.productCard} ${
        isVisible ? styles.productCardVisible : styles.productCardHidden
      }`}
      style={{
        transitionDelay: isVisible ? `${Math.min(revealIndex % 4, 3) * 55}ms` : '0ms',
      }}
    >
      <div
        className={styles.imageContainer}
        onClick={handleOpenModal}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleOpenModal();
          }
        }}
        title={`Clique para personalizar ${product.name}`}
      >
        {!isImageLoaded && <div className={styles.imageShimmer} aria-hidden="true" />}
        <img
          ref={imgRef}
          src={currentImage}
          alt={selectedVariation ? `${product.name} - ${selectedVariation.name}` : product.name}
          className={`${styles.mainImage} ${
            isImageLoaded ? styles.mainImageLoaded : styles.mainImageLoading
          }`}
          loading="lazy"
          onLoad={() => setLoadedSrc(currentImage)}
          onError={() => setLoadedSrc(currentImage)}
        />

        <div className={styles.badgesWrapper}>
          {(isMostRequested || product.isBestSeller) && (
            <span className={styles.popularBadge}>
              Mais Vendido
            </span>
          )}
          {product.minQuantity > 1 && (
            <span className={styles.minQtyBadge}>
              Mínimo: {product.minQuantity} un.
            </span>
          )}
        </div>

        {visibleVariations.length > 1 && (
          <span
            className={styles.modelsCountBadge}
            title={`${visibleVariations.length} modelos disponíveis`}
          >
            <Layers size={9} aria-hidden="true" />
            <span>{visibleVariations.length} modelos</span>
          </span>
        )}

        {resolvedCategoryLabel && (
          <div className={styles.categoryBadge} title={resolvedCategoryTitle}>
            <Tag size={10} className={styles.categoryIcon} />
            <span>{resolvedCategoryLabel}</span>
          </div>
        )}
      </div>

      <div className={styles.cardContent}>
        <div>
          <h3 className={styles.productName} onClick={handleOpenModal}>
            {product.name}
          </h3>
          <p className={styles.productDescription}>
            {displayDescription}
          </p>

          {visibleVariations.length > 1 && (
            <div className={styles.variationsRow}>
              <span className={styles.variationsLabel}>Modelos:</span>
              <div className={styles.variationsList}>
                {visibleVariations.map((v) => {
                  const isSelected = selectedVariation?.id === v.id;
                  const variationPrice = getVariationBasePrice(product, v);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      className={`${styles.variationThumb} ${isSelected ? styles.variationThumbActive : ''}`}
                      title={
                        hasVaryingPrices
                          ? `Modelo: ${v.name} — ${variationPrice.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`
                          : `Modelo: ${v.name}`
                      }
                      onClick={(e) => handleSelectVariation(e, v)}
                      aria-label={`Selecionar modelo ${v.name}`}
                    >
                      <img src={v.image} alt={v.name} loading="lazy" decoding="async" width={36} height={36} />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className={styles.cardFooter}>
          <div className={styles.priceBlock}>
            {Boolean(product.originalPrice && product.originalPrice > displayPrice) && (
              <span className={styles.originalPrice}>
                De {product.originalPrice?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </span>
            )}
            <span className={styles.unitLabel}>
              {selectedVariation
                ? `Valor por ${product.unit}`
                : (hasVaryingPrices ? `A partir de / ${product.unit}` : `Valor por ${product.unit}`)}
            </span>
            <span className={styles.priceValue}>
              <span className={styles.priceCurrency}>R$</span>
              <span>{formattedPriceNumber}</span>
            </span>
            {Boolean(lowestTierPrice && lowestTierPrice < displayPrice) && (
              <span className={styles.wholesaleNote}>
                Até {lowestTierPrice?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} no atacado
              </span>
            )}
          </div>

          <button
            onClick={handleOpenModal}
            className={styles.customizeButton}
          >
            <Heart size={14} className={styles.heartIcon} />
            <span>Personalizar</span>
          </button>
        </div>
      </div>
    </div>
  );
}
