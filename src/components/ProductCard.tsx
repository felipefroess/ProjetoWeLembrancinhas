'use client';

import React, { useState } from 'react';
import { Product, ProductVariation } from '@/types';
import { useCart } from '@/context/CartContext';
import { Tag, Heart } from 'lucide-react';
import { CATEGORIES } from '@/data/categories';
import { getVariationBasePrice, parsePriceValue } from '@/lib/pricing';
import styles from './ProductCard.module.css';

interface ProductCardProps {
  product: Product;
  isMostRequested?: boolean;
  categoryName?: string;
  preferredVariationId?: string;
}

export function ProductCard({
  product,
  isMostRequested,
  categoryName,
  preferredVariationId,
}: ProductCardProps) {
  const { openCustomizationModal } = useCart();
  const syncKey = `${product.id}_${preferredVariationId || ''}`;
  const [prevSyncKey, setPrevSyncKey] = useState(syncKey);
  const [userSelectedVariationId, setUserSelectedVariationId] = useState<string | null>(null);

  if (syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    setUserSelectedVariationId(null);
  }

  const activeVariationId = userSelectedVariationId ?? preferredVariationId ?? null;
  const selectedVariation = activeVariationId
    ? product.variations?.find((v) => v.id === activeVariationId) || null
    : null;
  const currentImage =
    (selectedVariation?.images && selectedVariation.images.length > 0
      ? selectedVariation.images[0]
      : selectedVariation?.image) || product.image;

  const resolvedCategoryName =
    categoryName ||
    CATEGORIES.find((c) => c.id === product.category)?.name ||
    (product.category && product.category !== 'todos'
      ? (product.category.includes('anivers')
          ? 'Aniversário Infantil'
          : product.category.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' '))
      : '');

  const rawProductPrice = parsePriceValue(product.price);

  const allVariationPrices = (product.variations || [])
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
  const hasQuantityDiscounts = validDiscounts.length > 0;

  const formattedPrice = (Number(displayPrice) || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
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
    openCustomizationModal(product, selectedVariation?.id);
  };

  return (
    <div className={styles.productCard}>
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
        <img
          src={currentImage}
          alt={selectedVariation ? `${product.name} - ${selectedVariation.name}` : product.name}
          className={styles.mainImage}
          loading="lazy"
        />

        <div className={styles.badgesWrapper}>
          {(isMostRequested || product.isBestSeller) && (
            <span className={styles.popularBadge}>
              Mais Vendido
            </span>
          )}
          {hasQuantityDiscounts && (
            <span style={{
              background: '#ecfdf5',
              color: '#065f46',
              border: '1px solid #a7f3d0',
              padding: '2px 7px',
              borderRadius: '9999px',
              fontSize: '0.68rem',
              fontWeight: 700,
              boxShadow: '0 1px 2px rgba(0,0,0,0.06)'
            }}>
              Atacado
            </span>
          )}
          {product.minQuantity > 1 && (
            <span className={styles.minQtyBadge}>
              Mínimo: {product.minQuantity} un.
            </span>
          )}
        </div>

        {resolvedCategoryName && (
          <div className={styles.categoryBadge} title={`Categoria: ${resolvedCategoryName}`}>
            <Tag size={10} className={styles.categoryIcon} />
            <span>{resolvedCategoryName}</span>
          </div>
        )}
      </div>

      <div className={styles.cardContent}>
        <div>
          <h3 className={styles.productName}>
            {product.name}
          </h3>
          <p className={styles.productDescription}>
            {displayDescription}
          </p>

          {product.variations && product.variations.length > 0 && (
            <div className={styles.variationsRow}>
              <span className={styles.variationsLabel}>Modelos:</span>
              <div className={styles.variationsList}>
                {product.variations.map((v) => {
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
          <div>
            {Boolean(product.originalPrice && product.originalPrice > displayPrice) && (
              <span style={{ display: 'block', fontSize: '0.72rem', textDecoration: 'line-through', color: '#9ca3af', lineHeight: 1.1 }}>
                De {product.originalPrice?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </span>
            )}
            <span className={styles.unitLabel}>
              {selectedVariation
                ? `Valor por ${product.unit}`
                : (hasVaryingPrices ? `A partir de / ${product.unit}` : `Valor por ${product.unit}`)}
            </span>
            <span className={styles.priceValue}>
              {formattedPrice}
            </span>
            {Boolean(lowestTierPrice && lowestTierPrice < displayPrice) && (
              <span style={{ display: 'block', fontSize: '0.72rem', color: '#059669', fontWeight: 700, marginTop: 2 }}>
                Até {lowestTierPrice?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} no atacado
              </span>
            )}
          </div>

          <button
            onClick={handleOpenModal}
            className={styles.customizeButton}
          >
            <Heart size={13} className={styles.heartIcon} />
            <span>Personalizar</span>
          </button>
        </div>
      </div>
    </div>
  );
}
