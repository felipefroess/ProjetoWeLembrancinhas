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
import { PRODUCTS } from "@/data/products";
import { CATEGORIES } from "@/data/categories";
import {
  sortCategoriesBySeasonalProximity,
  getSeasonalTopProductId,
} from "@/lib/seasonalEvents";
import { Category, CategoryId, Product } from "@/types";
import {
  matchesProductSearch,
  productMatchesCategory,
  resolveVariationForContext,
} from "@/lib/search";
import { PackageSearch } from "lucide-react";
import styles from "@/app/Home.module.css";

interface StorefrontHomeProps {
  initialProductId?: string;
  initialModelName?: string;
}

export function StorefrontHome({
  initialProductId,
  initialModelName,
}: StorefrontHomeProps) {
  const { openCustomizationModal } = useCart();
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>("todos");
  const [searchQuery, setSearchQuery] = useState("");
  const [productsList, setProductsList] = useState<Product[]>(PRODUCTS);
  const [categoriesList, setCategoriesList] = useState<Category[]>(CATEGORIES);
  const [clientDate, setClientDate] = useState<Date | null>(null);
  const openedFromUrlRef = useRef(false);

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

      return matchesCategory && matchesSearch;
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
  }, [productsList, selectedCategory, searchQuery, categoryNameMap, categoryOrderMap]);

  const gridClass =
    filteredProducts.length === 1
      ? styles.productsGridSingle
      : filteredProducts.length === 2
        ? styles.productsGridDouble
        : styles.productsGridMulti;

  return (
    <div className={styles.pageWrapper}>
      <Header
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        products={productsList}
        categories={sortedCategories}
        onSelectCategory={setSelectedCategory}
      />

      <HeroBanner />

      <div id="catalogo">
        <CategoryFilter
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          categories={sortedCategories}
        />
      </div>

      <main className={styles.mainCatalog}>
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
          <span className={styles.itemsCountBadge}>
            {filteredProducts.length}{" "}
            {filteredProducts.length === 1
              ? "modelo encontrado"
              : "modelos disponíveis"}
          </span>
        </div>

        {filteredProducts.length > 0 ? (
          <div className={gridClass}>
            {filteredProducts.map((product) => {
              const { variation: matchedVar, displayCategoryId } =
                resolveVariationForContext(
                  product,
                  selectedCategory,
                  searchQuery,
                  categoryNameMap
                );
              const resolvedCatName =
                categoryNameMap.get(displayCategoryId) ||
                categoriesList.find((c) => c.id === displayCategoryId)?.name;

              return (
                <ProductCard
                  key={product.id}
                  product={product}
                  categoryName={resolvedCatName}
                  preferredVariationId={matchedVar?.id}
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
              Não encontramos nenhum produto com o termo &quot;{searchQuery}
              &quot;. Tente buscar por outros termos como talento, sonho de
              valsa ou lata.
            </p>
            <button
              onClick={() => {
                setSearchQuery("");
                setSelectedCategory("todos");
              }}
              className={styles.clearFilterBtn}
            >
              Limpar Filtros
            </button>
          </div>
        )}
      </main>

      <ProductModal />
      <CartDrawer />
      <CheckoutModal />
      <WhatsappButton />

      <Footer />
    </div>
  );
}
