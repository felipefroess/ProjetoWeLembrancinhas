"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import { Header } from "@/components/Header";
import { HeroBanner } from "@/components/HeroBanner";
import { CategoryFilter } from "@/components/CategoryFilter";
import { ProductCard } from "@/components/ProductCard";
import { ProductModal } from "@/components/ProductModal";
import { CartDrawer } from "@/components/CartDrawer";
import { CheckoutModal } from "@/components/CheckoutModal";
import { WhatsappButton } from "@/components/WhatsappButton";
import { Footer } from "@/components/Footer";
import { useCart } from "@/context/CartContext";
import { useStoreSettings } from "@/context/StoreSettingsContext";
import { MaintenanceScreen } from "@/components/MaintenanceScreen";
import { PRODUCTS } from "@/data/products";
import { CATEGORIES } from "@/data/categories";
import {
  sortCategoriesBySeasonalProximity,
  getSeasonalTopProductId,
} from "@/lib/seasonalEvents";
import { Category, CategoryId, Product } from "@/types";
import {
  getProductCategoryNames,
  getVariationsForCategory,
  matchesProductSearch,
  productMatchesCategory,
  resolveVariationForContext,
} from "@/lib/search";
import { getProductMinPrice, getVariationBasePrice } from "@/lib/pricing";
import {
  Check,
  ChevronDown,
  PackageSearch,
  SlidersHorizontal,
  X,
} from "lucide-react";
import styles from "@/app/Home.module.css";

const PRICE_FILTER_OPTIONS: { label: string; maxPrice: number | null }[] = [
  { label: "Todos os preços", maxPrice: null },
  { label: "Até R$ 10", maxPrice: 10 },
  { label: "Até R$ 15", maxPrice: 15 },
  { label: "Até R$ 30", maxPrice: 30 },
  { label: "Até R$ 50", maxPrice: 50 },
  { label: "Até R$ 80", maxPrice: 80 },
];

interface StorefrontHomeProps {
  initialProductId?: string;
  initialModelName?: string;
  forceMaintenance?: boolean;
}

export function StorefrontHome({
  initialProductId,
  initialModelName,
  forceMaintenance = false,
}: StorefrontHomeProps) {
  const { openCustomizationModal } = useCart();
  const { settings, envMaintenanceActive } = useStoreSettings();
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>("todos");
  const [selectedMaxPrice, setSelectedMaxPrice] = useState<number | null>(null);
  const [isPriceMenuOpen, setIsPriceMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [productsList, setProductsList] = useState<Product[]>(PRODUCTS);
  const [categoriesList, setCategoriesList] = useState<Category[]>(CATEGORIES);
  const [topRequestedProductIds, setTopRequestedProductIds] = useState<string[]>([]);
  const [clientDate, setClientDate] = useState<Date | null>(null);
  const openedFromUrlRef = useRef(false);
  const priceMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isPriceMenuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        priceMenuRef.current &&
        !priceMenuRef.current.contains(event.target as Node)
      ) {
        setIsPriceMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsPriceMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isPriceMenuOpen]);

  useEffect(() => {
    setClientDate(new Date());

    if (typeof window !== "undefined") {
      if ("scrollRestoration" in history) {
        history.scrollRestoration = "manual";
      }
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });

      const handleBeforeUnload = () => {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      };
      window.addEventListener("beforeunload", handleBeforeUnload);

      return () => {
        window.removeEventListener("beforeunload", handleBeforeUnload);
      };
    }
  }, []);

  useEffect(() => {
    try {
      const cachedCategories = localStorage.getItem("we_cached_categories");
      if (cachedCategories) {
        const parsedCats = JSON.parse(cachedCategories);
        if (Array.isArray(parsedCats) && parsedCats.length > 0) {
          setCategoriesList(parsedCats);
        }
      }
      const cachedProducts = localStorage.getItem("we_cached_products");
      if (cachedProducts) {
        const parsedProds = JSON.parse(cachedProducts);
        if (Array.isArray(parsedProds) && parsedProds.length > 0) {
          setProductsList(parsedProds);
        }
      }
      const cachedTopRequested = localStorage.getItem("we_cached_top_requested");
      if (cachedTopRequested) {
        const parsedTop = JSON.parse(cachedTopRequested);
        if (Array.isArray(parsedTop)) {
          setTopRequestedProductIds(parsedTop);
        }
      }
    } catch {
    }

    async function fetchDynamicData() {
      try {
        const res = await fetch(`/api/products?t=${Date.now()}`, {
          cache: "no-store",
          headers: {
            "Pragma": "no-cache",
            "Cache-Control": "no-cache",
          },
        });
        const data = await res.json();
        if (data.success) {
          if (Array.isArray(data.products) && data.products.length > 0) {
            setProductsList(data.products);
            try {
              localStorage.setItem("we_cached_products", JSON.stringify(data.products));
            } catch {}
          }
          if (Array.isArray(data.categories) && data.categories.length > 0) {
            setCategoriesList(data.categories);
            try {
              localStorage.setItem("we_cached_categories", JSON.stringify(data.categories));
            } catch {}
          }
          if (Array.isArray(data.topRequestedProductIds)) {
            setTopRequestedProductIds(data.topRequestedProductIds);
            try {
              localStorage.setItem(
                "we_cached_top_requested",
                JSON.stringify(data.topRequestedProductIds)
              );
            } catch {}
          }
        }
      } catch (err) {
        console.error("Erro ao buscar dados dinâmicos:", err);
      }
    }

    fetchDynamicData();

    const handleFocus = () => {
      fetchDynamicData();
    };
    window.addEventListener("focus", handleFocus);

    return () => {
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

  useEffect(() => {
    if (openedFromUrlRef.current || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const targetProductId = initialProductId || params.get("produto");
    if (!targetProductId) return;

    const matched = productsList.find((p) => p.id === targetProductId);
    if (!matched) return;

    openedFromUrlRef.current = true;
    const targetModel = initialModelName || params.get("modelo");
    const matchedVariation = targetModel
      ? matched.variations?.find((v) => v.name === targetModel)
      : undefined;

    openCustomizationModal(matched, matchedVariation?.id);
  }, [productsList, openCustomizationModal, initialProductId, initialModelName]);

  const categoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    categoriesList.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [categoriesList]);

  const mostRequestedProductId = useMemo(() => {
    const manualBestSeller = productsList.find((p) => p.isBestSeller);
    if (manualBestSeller) return manualBestSeller.id;
    if (!clientDate) return null;
    return getSeasonalTopProductId(productsList, categoryNameMap, clientDate);
  }, [productsList, categoryNameMap, clientDate]);

  const sortedCategories = useMemo(() => {
    return sortCategoriesBySeasonalProximity(categoriesList, clientDate);
  }, [categoriesList, clientDate]);

  const categoryOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    sortedCategories.forEach((c, idx) => map.set(c.id, idx));
    return map;
  }, [sortedCategories]);

  const filteredProducts = useMemo(() => {
    const list = productsList.filter((product) => {
      const matchesCategory = productMatchesCategory(product, selectedCategory);

      const categoryName = categoryNameMap.get(product.category) || "";
      const matchesSearch = matchesProductSearch(
        product,
        searchQuery,
        categoryName,
        categoryNameMap
      );

      let matchesPrice = true;
      if (selectedMaxPrice !== null) {
        if (selectedCategory !== "todos") {
          const matchingVars = getVariationsForCategory(
            product,
            selectedCategory,
            categoryNameMap
          );
          const relevantPrices = matchingVars
            .map((v) => getVariationBasePrice(product, v))
            .filter((p) => p > 0);
          const minRelevantPrice =
            relevantPrices.length > 0
              ? Math.min(...relevantPrices)
              : getProductMinPrice(product);
          matchesPrice = minRelevantPrice > 0 && minRelevantPrice <= selectedMaxPrice + 0.001;
        } else {
          const minProductPrice = getProductMinPrice(product);
          matchesPrice = minProductPrice > 0 && minProductPrice <= selectedMaxPrice + 0.001;
        }
      }

      return matchesCategory && matchesSearch && matchesPrice;
    });

    const bestSellerId = productsList.find((p) => p.isBestSeller)?.id;

    return [...list].sort((a, b) => {
      if (bestSellerId) {
        if (a.id === bestSellerId) return -1;
        if (b.id === bestSellerId) return 1;
      }

      if (selectedCategory === "todos") {
        const orderA = categoryOrderMap.get(a.category) ?? Number.MAX_SAFE_INTEGER;
        const orderB = categoryOrderMap.get(b.category) ?? Number.MAX_SAFE_INTEGER;
        if (orderA !== orderB) {
          return orderA - orderB;
        }
      }

      return a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" });
    });
  }, [
    productsList,
    selectedCategory,
    selectedMaxPrice,
    searchQuery,
    categoryNameMap,
    categoryOrderMap,
  ]);

  const gridClass =
    filteredProducts.length === 1
      ? styles.productsGridSingle
      : filteredProducts.length === 2
        ? styles.productsGridDouble
        : styles.productsGridMulti;

  const isMaintenanceMode =
    forceMaintenance || envMaintenanceActive || Boolean(settings.maintenance?.enabled);

  if (isMaintenanceMode) {
    return <MaintenanceScreen />;
  }

  return (
    <div className={styles.pageWrapper}>
      <Header
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        products={productsList}
        categories={sortedCategories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
      />

      <HeroBanner
        products={productsList}
        topRequestedProductIds={topRequestedProductIds}
        onSelectProduct={(product) => openCustomizationModal(product)}
      />

      <div id="catalogo">
        <CategoryFilter
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          categories={sortedCategories}
        />
      </div>

      <section className={styles.catalogSection}>
        <main className={styles.mainCatalog}>
          <svg
            className={styles.catalogSparkleTopLeft}
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z" />
          </svg>

          <svg
            className={styles.catalogHeartTopRight}
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>

          <svg
            className={styles.catalogSparkleBottomRight}
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z" />
          </svg>
        <div className={styles.catalogHeader}>
          <div>
            <h2 className={styles.catalogTitle}>
              {searchQuery
                ? `Resultados para "${searchQuery}"`
                : selectedCategory === "natal"
                  ? "Catálogo Especial de Natal"
                  : selectedCategory === "dia-dos-professores"
                    ? "Catálogo Dia dos Professores"
                    : selectedCategory === "cadernos"
                      ? "Cadernos & Cadernetas Personalizadas"
                      : selectedCategory !== "todos" &&
                          categoryNameMap.get(selectedCategory)
                        ? `Catálogo ${categoryNameMap.get(selectedCategory)}`
                        : "Catálogo de Lembrancinhas"}
            </h2>
            <p className={styles.catalogSubtitle}>
              Clique em qualquer item para personalizar
            </p>
          </div>
          <div className={styles.priceDropdownWrapper} ref={priceMenuRef}>
            <div className={styles.priceDropdownTriggerRow}>
              <button
                type="button"
                onClick={() => setIsPriceMenuOpen((prev) => !prev)}
                aria-haspopup="listbox"
                aria-expanded={isPriceMenuOpen}
                className={
                  selectedMaxPrice !== null
                    ? styles.priceDropdownTriggerActive
                    : styles.priceDropdownTrigger
                }
              >
                <SlidersHorizontal size={14} aria-hidden="true" />
                <span>
                  {selectedMaxPrice !== null
                    ? `Até R$ ${selectedMaxPrice}`
                    : "Filtrar por preço"}
                </span>
                <ChevronDown
                  size={15}
                  aria-hidden="true"
                  className={`${styles.priceDropdownChevron} ${
                    isPriceMenuOpen ? styles.priceDropdownChevronOpen : ""
                  }`}
                />
              </button>

              {selectedMaxPrice !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMaxPrice(null);
                    setIsPriceMenuOpen(false);
                  }}
                  className={styles.priceClearBtn}
                  aria-label="Limpar filtro de preço"
                  title="Limpar filtro de preço"
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>

            {isPriceMenuOpen && (
              <div
                className={styles.priceDropdownMenu}
                role="listbox"
                aria-label="Opções de preço"
              >
                {PRICE_FILTER_OPTIONS.map((option) => {
                  const isSelected = selectedMaxPrice === option.maxPrice;
                  return (
                    <button
                      key={option.label}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        setSelectedMaxPrice(option.maxPrice);
                        setIsPriceMenuOpen(false);
                      }}
                      className={
                        isSelected
                          ? styles.priceDropdownOptionActive
                          : styles.priceDropdownOption
                      }
                    >
                      <span>{option.label}</span>
                      {isSelected && (
                        <Check
                          size={14}
                          aria-hidden="true"
                          className={styles.priceDropdownCheck}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {(selectedCategory !== "todos" ||
          selectedMaxPrice !== null ||
          searchQuery.trim().length > 0) && (
          <div className={styles.activeFiltersRow}>
            {selectedCategory !== "todos" && (
              <button
                type="button"
                onClick={() => setSelectedCategory("todos")}
                className={styles.activeFilterChip}
                title="Remover filtro de categoria"
              >
                <span>
                  {categoryNameMap.get(selectedCategory) || selectedCategory}
                </span>
                <X size={12} aria-hidden="true" />
              </button>
            )}
            {selectedMaxPrice !== null && (
              <button
                type="button"
                onClick={() => setSelectedMaxPrice(null)}
                className={styles.activeFilterChip}
                title="Remover filtro de preço"
              >
                <span>Até R$ {selectedMaxPrice}</span>
                <X size={12} aria-hidden="true" />
              </button>
            )}
            {searchQuery.trim().length > 0 && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className={styles.activeFilterChip}
                title="Limpar busca"
              >
                <span>&ldquo;{searchQuery.trim()}&rdquo;</span>
                <X size={12} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("todos");
                setSelectedMaxPrice(null);
                setSearchQuery("");
              }}
              className={styles.clearAllFiltersLink}
            >
              Limpar tudo
            </button>
          </div>
        )}

        {filteredProducts.length > 0 ? (
          <div className={gridClass}>
            {filteredProducts.map((product, index) => {
              const {
                variation: matchedVar,
                displayCategoryId,
                matchedCategoryId,
              } = resolveVariationForContext(
                product,
                selectedCategory,
                searchQuery,
                categoryNameMap
              );
              const activeCategoryForCard =
                selectedCategory !== "todos"
                  ? selectedCategory
                  : matchedCategoryId;
              const resolvedCatName =
                categoryNameMap.get(displayCategoryId) ||
                categoriesList.find((c) => c.id === displayCategoryId)?.name;
              const resolvedCatNames = activeCategoryForCard
                ? resolvedCatName
                  ? [resolvedCatName]
                  : undefined
                : getProductCategoryNames(
                    product,
                    categoryNameMap,
                    displayCategoryId
                  );

              return (
                <ProductCard
                  key={product.id}
                  product={product}
                  categoryName={resolvedCatName}
                  categoryNames={resolvedCatNames}
                  categoryNameMap={categoryNameMap}
                  activeCategoryId={activeCategoryForCard}
                  preferredVariationId={matchedVar?.id}
                  revealIndex={index}
                  isMostRequested={product.id === mostRequestedProductId || Boolean(product.isBestSeller)}
                />
              );
            })}
          </div>
        ) : (
          <div className={styles.emptyStateCard}>
            <div className={styles.emptyIconCircle}>
              <PackageSearch size={28} />
            </div>
            <h3 className={styles.emptyStateTitle}>
              Nenhuma lembrancinha encontrada
            </h3>
            <p className={styles.emptyStateText}>
              {searchQuery && selectedMaxPrice !== null
                ? `Não encontramos nenhum produto para "${searchQuery}" até R$ ${selectedMaxPrice}. Tente outro termo ou outra faixa de preço.`
                : searchQuery
                  ? `Não encontramos nenhum produto com o termo "${searchQuery}". Tente buscar por outros termos como talento, sonho de valsa ou lata.`
                  : selectedMaxPrice !== null
                    ? `Não encontramos nenhuma lembrancinha até R$ ${selectedMaxPrice}${
                        selectedCategory !== "todos" ? " nesta categoria" : ""
                      }. Tente escolher outra faixa de preço ou limpar os filtros.`
                    : "Não encontramos nenhuma lembrancinha com os filtros selecionados."}
            </p>
            <button
              onClick={() => {
                setSearchQuery("");
                setSelectedCategory("todos");
                setSelectedMaxPrice(null);
              }}
              className={styles.clearFilterBtn}
            >
              Limpar Filtros
            </button>
          </div>
        )}
        </main>
      </section>

      <ProductModal categoryNameMap={categoryNameMap} />
      <CartDrawer />
      <CheckoutModal />
      <WhatsappButton />

      <Footer />
    </div>
  );
}
