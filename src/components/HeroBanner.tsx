'use client';

import React, { useMemo } from 'react';
import { Gift, SlidersHorizontal, MessageCircle, ArrowDown } from 'lucide-react';
import { PRODUCTS } from '@/data/products';
import { Product } from '@/types';
import styles from './HeroBanner.module.css';

interface HeroBannerProps {
  products?: Product[];
  topRequestedProductIds?: string[];
  onSelectProduct?: (product: Product) => void;
}

function selectShowcaseProducts(
  products: Product[],
  topRequestedProductIds: string[] = []
): Product[] {
  const valid = products.filter(
    (p) => Boolean(p.image) && !p.image.includes('placeholder')
  );
  if (valid.length <= 3) return valid;

  const validById = new Map(valid.map((p) => [p.id, p]));
  const picked: Product[] = [];
  const usedIds = new Set<string>();
  const usedCategories = new Set<string>();

  const tryAdd = (candidate: Product | undefined, requireNewCategory = false) => {
    if (!candidate || usedIds.has(candidate.id) || picked.length >= 3) return;
    if (requireNewCategory && usedCategories.has(candidate.category)) return;
    picked.push(candidate);
    usedIds.add(candidate.id);
    usedCategories.add(candidate.category);
  };

  // 1. Prioridade máxima: os 3 produtos reais mais pedidos do Dashboard (em ordem de ranking)
  for (const id of topRequestedProductIds) {
    tryAdd(validById.get(id), false);
  }

  // 2. Fallback caso ainda haja menos de 3 produtos com pedidos registrados
  tryAdd(valid.find((p) => p.isBestSeller));

  const prioritized = valid.filter((p) => p.popular || p.featured);
  for (const item of prioritized) {
    tryAdd(item, true);
  }
  for (const item of valid) {
    tryAdd(item, true);
  }
  for (const item of prioritized) {
    tryAdd(item, false);
  }
  for (const item of valid) {
    tryAdd(item, false);
  }

  return picked;
}

export function HeroBanner({
  products = PRODUCTS,
  topRequestedProductIds = [],
  onSelectProduct,
}: HeroBannerProps) {
  const showcaseProducts = useMemo(
    () => selectShowcaseProducts(products, topRequestedProductIds),
    [products, topRequestedProductIds]
  );

  const scrollToCatalog = () => {
    document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handlePolaroidClick = (product: Product) => {
    if (onSelectProduct) {
      onSelectProduct(product);
    } else {
      scrollToCatalog();
    }
  };

  return (
    <section className={styles.heroSection}>
      <div className={styles.bannerSurface}>
        <div className={styles.bannerContainer}>
          <div className={styles.bannerLayout}>
            {/* Coluna de texto */}
            <div className={styles.bannerTextCol}>
              <h1
                className={styles.bannerHeading}
                aria-label="Mais Pedidos — Cada detalhe personalizado do seu jeito"
              >
                <span className={styles.headingLight}>Mais</span>
                <span className={styles.headingBottomRow}>
                  <span className={styles.headingBold}>PEDIDOS</span>
                  <svg
                    className={styles.heartMain}
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                  </svg>
                </span>
              </h1>

              <p className={styles.bannerSubtitleDesktop}>
                Cada detalhe personalizado do seu jeito
              </p>

              <div className={styles.desktopCtaWrap}>
                <button
                  type="button"
                  onClick={scrollToCatalog}
                  className={styles.bannerCtaBtn}
                >
                  <span>EXPLORAR CATÁLOGO</span>
                  <span className={styles.ctaPlayCircle} aria-hidden="true">
                    <ArrowDown size={13} strokeWidth={2.5} />
                  </span>
                </button>
              </div>
            </div>

            {/* Coluna das 3 Polaroids */}
            <div className={styles.polaroidsStage}>
              {/* Coraçãozinho e estrelinhas decorativas */}
              <svg
                className={styles.heartSmall}
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>

              <svg
                className={styles.sparkleLeft}
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z" />
              </svg>

              <svg
                className={styles.sparkleRight}
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z" />
              </svg>

              <div className={styles.polaroidsGroup}>
                {showcaseProducts.map((product, index) => {
                  const slotClass =
                    index === 0
                      ? styles.polaroidFirst
                      : index === 1
                        ? styles.polaroidSecond
                        : styles.polaroidThird;
                  const tapeClass =
                    index === 0
                      ? styles.tapeFirst
                      : index === 1
                        ? styles.tapeSecond
                        : styles.tapeThird;

                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => handlePolaroidClick(product)}
                      className={`${styles.polaroidCard} ${slotClass}`}
                      title={`${index + 1}º mais pedido: ${product.name} — Clique para personalizar`}
                      aria-label={`${index + 1}º mais pedido: ${product.name}`}
                    >
                      <span
                        className={`${styles.washiTape} ${tapeClass}`}
                        aria-hidden="true"
                      />
                      <span className={styles.polaroidFrame}>
                        <img
                          src={product.image}
                          alt={product.name}
                          className={styles.polaroidImg}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Frase + botão CTA no celular (abaixo das fotos) */}
            <div className={styles.mobileCtaWrap}>
              <p className={styles.bannerSubtitleMobile}>
                Cada detalhe personalizado do seu jeito
              </p>
              <button
                type="button"
                onClick={scrollToCatalog}
                className={styles.bannerCtaBtn}
              >
                <span>EXPLORAR CATÁLOGO</span>
                <span className={styles.ctaPlayCircle} aria-hidden="true">
                  <ArrowDown size={13} strokeWidth={2.5} />
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Divisória pontilhada delicada */}
      <div className={styles.sectionDividerWrap} aria-hidden="true">
        <div className={styles.sectionDivider} />
      </div>

      {/* Como funciona */}
      <div className={styles.stepsWrapper}>
        <div className={styles.stepsDecorBlobLeft} aria-hidden="true" />
        <div className={styles.stepsDecorBlobRight} aria-hidden="true" />

        <div className={styles.stepsSection}>
          <svg
            className={styles.stepsSparkleTopLeft}
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z" />
          </svg>

          <svg
            className={styles.stepsHeartTopRight}
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>

          <svg
            className={styles.stepsSparkleBottomRight}
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z" />
          </svg>

          <div className={styles.stepsHeader}>
            <span className={styles.stepsTag}>Como funciona</span>
            <h2 className={styles.stepsTitle}>
              Fazer seu pedido é simples e rápido:
            </h2>
          </div>

          <div className={styles.stepsGrid}>
            <div className={styles.stepCard}>
              <div className={styles.stepIconWrap}>
                <span className={styles.stepNumber}>1</span>
                <Gift size={20} className={styles.stepIcon} />
              </div>
              <h3 className={styles.stepHeading}>1. Escolha seu Mimo</h3>
              <p className={styles.stepText}>
                Navegue pelo catálogo e escolha a lembrancinha ou tema desejado.
              </p>
            </div>

            <div className={styles.stepCard}>
              <div className={styles.stepIconWrap}>
                <span className={styles.stepNumber}>2</span>
                <SlidersHorizontal size={20} className={styles.stepIcon} />
              </div>
              <h3 className={styles.stepHeading}>2. Personalize Tudo</h3>
              <p className={styles.stepText}>
                Defina modelos, cores de laço, nomes e frases direto na tela.
              </p>
            </div>

            <div className={styles.stepCard}>
              <div className={styles.stepIconWrap}>
                <span className={styles.stepNumber}>3</span>
                <MessageCircle size={20} className={styles.stepIcon} />
              </div>
              <h3 className={styles.stepHeading}>3. Combine no WhatsApp</h3>
              <p className={styles.stepText}>
                Seu pedido chega formatado para alinharmos fotos, arte e entrega
                com carinho!
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
