'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  ShoppingBag,
  Search,
  X,
  ArrowRight,
  CornerDownLeft,
  FolderHeart
} from 'lucide-react';
import { InstagramIcon } from '@/components/InstagramIcon';
import { useCart } from '@/context/CartContext';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { STORE_CONFIG, PRODUCTS } from '@/data/products';
import { CATEGORIES } from '@/data/categories';
import { Product, ProductVariation, Category, CategoryId } from '@/types';
import { getVariationBasePrice, parsePriceValue } from '@/lib/pricing';
import {
  getProductCategoryNames,
  getVariationsForCategory,
  matchesCategoryLabel,
  matchesProductSearch,
  normalizeSearchText,
  productMatchesCategory,
  resolveCategoryName,
  resolveVariationForContext,
} from '@/lib/search';
import styles from './Header.module.css';

interface HeaderProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  products?: Product[];
  categories?: Category[];
  selectedCategory?: CategoryId;
  onSelectCategory?: (categoryId: CategoryId) => void;
}

function formatProductPrice(
  product: Product,
  scopedVariations?: ProductVariation[]
): string {
  const rawPrice = parsePriceValue(product.price);
  const sourceVariations = scopedVariations ?? product.variations ?? [];
  const variationPrices = sourceVariations
    .map((v) => getVariationBasePrice(product, v))
    .filter((p) => p > 0);
  const hasVariations = variationPrices.length > 0;
  const hasVaryingPrices =
    variationPrices.length > 1 &&
    Math.min(...variationPrices) !== Math.max(...variationPrices);
  const minPrice = hasVariations ? Math.min(...variationPrices) : rawPrice;
  const formatted = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(minPrice) || 0);
  return hasVaryingPrices ? `A partir de ${formatted}` : formatted;
}

export function Header({
  searchQuery,
  setSearchQuery,
  products = PRODUCTS,
  categories = CATEGORIES,
  selectedCategory = 'todos',
  onSelectCategory,
}: HeaderProps) {
  const { totalItems, openCart, openCustomizationModal } = useCart();
  const { settings } = useStoreSettings();
  const topBanner = settings.topBanner;
  const currentInstagram = settings.instagram || STORE_CONFIG.instagram;
  const currentInstagramUrl = settings.instagramUrl || STORE_CONFIG.instagramUrl;
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isCartBumping, setIsCartBumping] = useState(false);
  const prevTotalItemsRef = useRef<number | null>(null);

  useEffect(() => {
    if (prevTotalItemsRef.current !== null && totalItems > prevTotalItemsRef.current) {
      setIsCartBumping(true);
      const timer = setTimeout(() => setIsCartBumping(false), 550);
      prevTotalItemsRef.current = totalItems;
      return () => clearTimeout(timer);
    }
    prevTotalItemsRef.current = totalItems;
  }, [totalItems]);

  const desktopSearchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);

  const categoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    categories.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [categories]);

  const { matchedProducts, totalMatches } = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    if (!q) {
      return { matchedProducts: [], totalMatches: 0 };
    }

    const matches = products.filter((p) => {
      const categoryName = categoryNameMap.get(p.category) || '';
      return matchesProductSearch(p, q, categoryName, categoryNameMap);
    });

    return {
      matchedProducts: matches.slice(0, 5),
      totalMatches: matches.length,
    };
  }, [products, searchQuery, categoryNameMap]);

  const matchedCategories = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    if (!q) return [];
    return categories
      .filter((c) => c.id !== 'todos' && matchesCategoryLabel(c.name, q))
      .slice(0, 3);
  }, [categories, searchQuery]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      const clickedDesktop = desktopSearchRef.current?.contains(target);
      const clickedMobile = mobileSearchRef.current?.contains(target);

      if (!clickedDesktop && !clickedMobile) {
        setIsDropdownOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleGoToResults = () => {
    setIsDropdownOpen(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const catalogElement = document.getElementById('catalogo');
    if (catalogElement) {
      const yOffset = -90;
      const y = catalogElement.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleGoToResults();
    } else if (e.key === 'Escape') {
      setIsDropdownOpen(false);
    }
  };

  const handleCategoryClick = (catId: CategoryId) => {
    setIsDropdownOpen(false);
    setSearchQuery('');
    if (onSelectCategory) {
      onSelectCategory(catId);
    }
    const catalogElement = document.getElementById('catalogo');
    if (catalogElement) {
      const yOffset = -90;
      const y = catalogElement.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };

  const renderSearchBox = (isMobile: boolean) => {
    const containerRef = isMobile ? mobileSearchRef : desktopSearchRef;
    const showDropdown = isDropdownOpen && searchQuery.trim().length > 0;

    return (
      <div className={styles.searchRelative} ref={containerRef}>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            if (e.target.value.trim().length > 0) {
              setIsDropdownOpen(true);
            }
          }}
          onFocus={() => {
            if (searchQuery.trim().length > 0) {
              setIsDropdownOpen(true);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder="O que você procura?"
          className={styles.searchInput}
        />

        <button
          type="button"
          onClick={handleGoToResults}
          className={styles.searchIconButton}
          title="Buscar no catálogo"
          aria-label="Buscar"
        >
          <Search size={16} />
        </button>

        {searchQuery && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setIsDropdownOpen(false);
            }}
            className={styles.searchClearButton}
            aria-label="Limpar busca"
          >
            <X size={14} />
          </button>
        )}

        {showDropdown && (
          <div className={styles.dropdownMenu}>
            {matchedCategories.length > 0 && (
              <div className={styles.dropdownSection}>
                <div className={styles.dropdownSectionLabel}>Categorias Sugeridas</div>
                <div className={styles.dropdownTagsList}>
                  {matchedCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleCategoryClick(cat.id as CategoryId)}
                      className={styles.dropdownCategoryTag}
                    >
                      <FolderHeart size={12} />
                      <span>{cat.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {matchedProducts.length > 0 ? (
              <div className={styles.dropdownProductsList}>
                <div className={styles.dropdownSectionHeader}>
                  <span>Lembrancinhas Encontradas</span>
                  <span className={styles.dropdownCountBadge}>
                    {totalMatches} {totalMatches === 1 ? 'item' : 'itens'}
                  </span>
                </div>

                {matchedProducts.map((p) => {
                  const queryContext = resolveVariationForContext(
                    p,
                    'todos',
                    searchQuery,
                    categoryNameMap
                  );
                  const effectiveCategoryContext =
                    queryContext.matchedCategoryId ||
                    (selectedCategory !== 'todos' &&
                    productMatchesCategory(p, selectedCategory)
                      ? selectedCategory
                      : undefined);
                  const { variation: matchedVar, displayCategoryId } =
                    effectiveCategoryContext
                      ? resolveVariationForContext(
                          p,
                          effectiveCategoryContext,
                          searchQuery,
                          categoryNameMap
                        )
                      : queryContext;
                  const scopedVariations = getVariationsForCategory(
                    p,
                    effectiveCategoryContext,
                    categoryNameMap
                  );
                  const allCategoryNames = effectiveCategoryContext
                    ? [
                        resolveCategoryName(
                          effectiveCategoryContext,
                          categoryNameMap
                        ),
                      ].filter(Boolean)
                    : getProductCategoryNames(
                        p,
                        categoryNameMap,
                        displayCategoryId
                      );
                  const MAX_VISIBLE_CATEGORIES = 3;
                  const visibleCategories = allCategoryNames.slice(
                    0,
                    MAX_VISIBLE_CATEGORIES
                  );
                  const extraCategoriesCount = Math.max(
                    0,
                    allCategoryNames.length - MAX_VISIBLE_CATEGORIES
                  );
                  const thumbImage =
                    (matchedVar?.images && matchedVar.images.length > 0
                      ? matchedVar.images[0]
                      : matchedVar?.image) || p.image;
                  const priceFormatted = formatProductPrice(
                    p,
                    scopedVariations
                  );

                  return (
                    <div
                      key={p.id}
                      className={styles.dropdownItem}
                      onClick={() => {
                        setIsDropdownOpen(false);
                        openCustomizationModal(
                          p,
                          matchedVar?.id,
                          effectiveCategoryContext
                        );
                      }}
                      role="button"
                      tabIndex={0}
                    >
                      <div className={styles.dropdownThumbWrap}>
                        <img
                          src={thumbImage}
                          alt={p.name}
                          className={styles.dropdownThumb}
                          loading="lazy"
                          onLoad={(e) => e.currentTarget.classList.add(styles.dropdownThumbLoaded)}
                          onError={(e) => e.currentTarget.classList.add(styles.dropdownThumbLoaded)}
                          ref={(img) => {
                            if (img && img.complete && img.naturalWidth > 0) {
                              img.classList.add(styles.dropdownThumbLoaded);
                            }
                          }}
                        />
                      </div>
                      <div className={styles.dropdownInfo}>
                        <h4 className={styles.dropdownTitle}>{p.name}</h4>
                        <div className={styles.dropdownMeta}>
                          {visibleCategories.length > 0 && (
                            <div
                              className={styles.dropdownCategories}
                              title={
                                allCategoryNames.length > 1
                                  ? `Categorias: ${allCategoryNames.join(', ')}`
                                  : allCategoryNames[0]
                              }
                            >
                              {visibleCategories.map((catName) => (
                                <span
                                  key={catName}
                                  className={styles.dropdownCategory}
                                >
                                  {catName}
                                </span>
                              ))}
                              {extraCategoriesCount > 0 && (
                                <span className={styles.dropdownCategoryMore}>
                                  +{extraCategoriesCount}
                                </span>
                              )}
                            </div>
                          )}
                          <span className={styles.dropdownPrice}>{priceFormatted}</span>
                        </div>
                      </div>
                      <span className={styles.dropdownAction}>
                        <span>Personalizar</span>
                        <ArrowRight size={12} />
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className={styles.dropdownEmpty}>
                <p className={styles.dropdownEmptyTitle}>
                  Nenhum produto com &quot;{searchQuery}&quot;
                </p>
                <p className={styles.dropdownEmptyText}>
                  Pressione <strong>Enter</strong> para ver todos os resultados no catálogo.
                </p>
              </div>
            )}

            <div
              className={styles.dropdownFooter}
              onClick={handleGoToResults}
              role="button"
              tabIndex={0}
            >
              <div className={styles.dropdownFooterContent}>
                <Search size={14} />
                <span>
                  Ver todos os {totalMatches} resultados para &quot;<strong>{searchQuery}</strong>&quot;
                </span>
              </div>
              <span className={styles.enterKeyBadge}>
                <span>Enter</span>
                <CornerDownLeft size={11} />
              </span>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {topBanner?.enabled && topBanner?.text ? (
        <div
          className={styles.topBanner}
          style={{
            backgroundColor: topBanner.bgColor || '#6D4C3D',
            color: topBanner.textColor || '#FFFFFF',
          }}
        >
          {topBanner.link ? (
            <a href={topBanner.link} className={styles.topBannerLink}>
              <span>{topBanner.text}</span>
            </a>
          ) : (
            <span>{topBanner.text}</span>
          )}
        </div>
      ) : null}

      <header className={styles.headerSticky}>
        <div className={styles.headerContainer}>
          <div className={styles.headerRow}>
            <div className={styles.logoWrapper}>
              <a
                href="#"
                className={styles.brandLink}
                aria-label="Wê Lembrancinhas - Ir para o topo"
              >
                <span className={styles.logoText}>Wê</span>
                <span className={styles.brandTitle}>Lembrancinhas</span>
              </a>
            </div>

            <div className={styles.searchWrapperDesktop}>
              {renderSearchBox(false)}
            </div>

            <div className={styles.actionsWrapper}>
              <a
                href={currentInstagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.instagramLink}
                title="Ver nosso Instagram oficial"
              >
                <InstagramIcon size={15} className={styles.instagramIcon} />
                <span>@{currentInstagram}</span>
              </a>

              <button
                onClick={openCart}
                className={`${styles.cartButton} ${isCartBumping ? styles.cartButtonBump : ''}`}
                aria-label="Abrir carrinho de compras"
              >
                <ShoppingBag size={18} />
                <span className={styles.cartText}>Meu Pedido</span>
                {totalItems > 0 && (
                  <span
                    className={`${styles.cartBadge} ${isCartBumping ? styles.cartBadgeBump : ''}`}
                  >
                    {totalItems}
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className={styles.searchWrapperMobile}>
            {renderSearchBox(true)}
          </div>
        </div>
      </header>
    </>
  );
}
