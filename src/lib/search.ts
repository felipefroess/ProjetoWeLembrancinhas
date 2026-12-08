import type { CategoryId, Product, ProductVariation } from '@/types';

const IGNORED_SEARCH_TOKENS = new Set([
  'de',
  'da',
  'do',
  'das',
  'dos',
  'para',
  'por',
  'com',
  'em',
  'na',
  'no',
  'nas',
  'nos',
  'um',
  'uma',
  'uns',
  'umas',
  'que',
]);

const GENERIC_CATEGORY_WORDS = new Set(['dia']);

/**
 * Normalizes text for accent- and case-insensitive search matching.
 */
export function normalizeSearchText(text?: string): string {
  return (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function textMatchesToken(normalizedText: string, token: string): boolean {
  if (!token) return true;
  if (normalizedText.includes(token)) return true;
  if (token.length >= 4 && token.endsWith('s')) {
    return normalizedText.includes(token.slice(0, -1));
  }
  return false;
}

function wordMatchesToken(normalizedWord: string, token: string): boolean {
  if (!normalizedWord || !token) return false;
  if (normalizedWord === token) return true;
  if (token.length >= 4 && token.endsWith('s') && normalizedWord === token.slice(0, -1)) {
    return true;
  }
  if (normalizedWord.length >= 4 && normalizedWord.endsWith('s') && normalizedWord.slice(0, -1) === token) {
    return true;
  }
  if (token.length >= 4 && normalizedWord.startsWith(token)) {
    return true;
  }
  if (token.length >= 5 && token.endsWith('s') && normalizedWord.startsWith(token.slice(0, -1))) {
    return true;
  }
  return false;
}

/**
 * Formats a raw category ID slug into a human-readable fallback name.
 */
export function formatCategoryIdFallback(catId: string): string {
  if (!catId || catId === 'todos') return '';
  if (catId.includes('anivers')) return 'Aniversário Infantil';
  return catId
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/**
 * Resolves a category ID to its display name using the provided map or a clean fallback.
 */
export function resolveCategoryName(
  catId?: string,
  categoryNameMap?: Map<string, string>
): string {
  if (!catId || catId === 'todos') return '';
  return categoryNameMap?.get(catId) || formatCategoryIdFallback(catId);
}

/**
 * Returns all unique category IDs associated with a product (its primary category
 * plus any categories assigned to its variations), optionally prioritizing
 * `preferredCategoryId` first.
 */
export function getProductCategoryIds(
  product: Product,
  preferredCategoryId?: CategoryId,
  categoryNameMap?: Map<string, string>
): CategoryId[] {
  const seen = new Set<string>();
  const result: CategoryId[] = [];
  const hasLoadedMapForProduct = Boolean(
    categoryNameMap &&
      categoryNameMap.size > 0 &&
      product.category &&
      categoryNameMap.has(product.category)
  );

  const add = (id?: CategoryId, requireKnownInMap = false) => {
    if (!id || id === 'todos') return;
    if (requireKnownInMap && hasLoadedMapForProduct && !categoryNameMap?.has(id)) {
      return;
    }
    if (seen.has(id)) return;
    seen.add(id);
    result.push(id);
  };

  add(preferredCategoryId);
  add(product.category);

  if (Array.isArray(product.variations)) {
    for (const v of product.variations) {
      if (Array.isArray(v.categories)) {
        for (const catId of v.categories) {
          add(catId, true);
        }
      }
    }
  }

  return result;
}

/**
 * Returns all unique display category names associated with a product
 * (its primary category plus any categories assigned to its variations).
 */
export function getProductCategoryNames(
  product: Product,
  categoryNameMap?: Map<string, string>,
  preferredCategoryId?: CategoryId
): string[] {
  const ids = getProductCategoryIds(product, preferredCategoryId, categoryNameMap);
  const seenNames = new Set<string>();
  const names: string[] = [];

  for (const id of ids) {
    const name = resolveCategoryName(id, categoryNameMap);
    if (!name) continue;
    const norm = normalizeSearchText(name);
    if (seenNames.has(norm)) continue;
    seenNames.add(norm);
    names.push(name);
  }

  return names;
}

/**
 * Returns the unique display category names for a specific variation
 * (falling back to the product's primary category if the variation has none).
 */
export function getVariationCategoryNames(
  product: Product,
  variation: ProductVariation,
  categoryNameMap?: Map<string, string>
): string[] {
  const hasLoadedMapForProduct = Boolean(
    categoryNameMap &&
      categoryNameMap.size > 0 &&
      product.category &&
      categoryNameMap.has(product.category)
  );

  const rawIds = Array.isArray(variation.categories) ? variation.categories : [];
  const validIds = rawIds.filter((catId) => {
    if (!catId || catId === 'todos') return false;
    if (hasLoadedMapForProduct && !categoryNameMap?.has(catId)) return false;
    return true;
  });

  const idsToUse = validIds.length > 0 ? validIds : [product.category];
  const seenNames = new Set<string>();
  const names: string[] = [];

  for (const id of idsToUse) {
    const name = resolveCategoryName(id, categoryNameMap);
    if (!name) continue;
    const norm = normalizeSearchText(name);
    if (seenNames.has(norm)) continue;
    seenNames.add(norm);
    names.push(name);
  }

  return names;
}

/**
 * Checks whether a single label (such as a category name) matches a search query,
 * tolerating simple Portuguese plural suffixes.
 */
export function matchesCategoryLabel(label: string, query: string): boolean {
  const normalizedLabel = normalizeSearchText(label);
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return true;
  if (normalizedLabel.includes(normalizedQuery)) return true;

  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  return tokens.every((token) => textMatchesToken(normalizedLabel, token));
}

/**
 * Returns true if a product matches a search query across its name,
 * description, category name, variation names/descriptions, or variation categories.
 */
export function matchesProductSearch(
  product: Product,
  query: string,
  categoryName = '',
  categoryNameMap?: Map<string, string>
): boolean {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return true;

  const variationCategoryNames =
    product.variations?.flatMap((v) =>
      (v.categories || []).map((catId) => resolveCategoryName(catId, categoryNameMap))
    ) || [];

  const searchableParts = [
    product.name,
    product.description,
    categoryName || resolveCategoryName(product.category, categoryNameMap),
    ...(product.variations?.map((v) => v.name) || []),
    ...(product.variations?.map((v) => v.description || '') || []),
    ...variationCategoryNames,
  ];

  const combinedText = normalizeSearchText(searchableParts.join(' '));
  if (combinedText.includes(normalizedQuery)) return true;

  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  return tokens.every((token) => textMatchesToken(combinedText, token));
}

/**
 * Returns true if the product belongs to `selectedCategory` directly
 * or through any of its variations' extra categories.
 */
export function productMatchesCategory(
  product: Product,
  selectedCategory: CategoryId
): boolean {
  if (selectedCategory === 'todos') return true;
  if (product.category === selectedCategory) return true;
  return Boolean(
    product.variations?.some((v) => v.categories?.includes(selectedCategory))
  );
}

/**
 * Returns only the variations of `product` that belong to `categoryId`.
 * - Variations with explicit `categories` only appear in those categories.
 * - Variations without explicit `categories` inherit `product.category`.
 * - When `categoryId` is `'todos'` or unset, all variations are returned.
 */
export function getVariationsForCategory(
  product: Product,
  categoryId?: CategoryId | null,
  categoryNameMap?: Map<string, string>
): ProductVariation[] {
  const variations = product.variations || [];
  if (!categoryId || categoryId === 'todos' || variations.length === 0) {
    return variations;
  }

  const hasLoadedMapForProduct = Boolean(
    categoryNameMap &&
      categoryNameMap.size > 0 &&
      product.category &&
      categoryNameMap.has(product.category)
  );

  const filtered = variations.filter((v) => {
    const rawCats = Array.isArray(v.categories) ? v.categories : [];
    const validVarCats = rawCats.filter((catId) => {
      if (!catId || catId === 'todos') return false;
      if (hasLoadedMapForProduct && !categoryNameMap?.has(catId)) return false;
      return true;
    });

    if (validVarCats.length > 0) {
      return validVarCats.includes(categoryId);
    }

    return product.category === categoryId;
  });

  return filtered.length > 0 ? filtered : variations;
}

function findBestMatchingCategoryForQuery(
  product: Product,
  normalizedQuery: string,
  categoryNameMap?: Map<string, string>
): CategoryId | undefined {
  if (!normalizedQuery) return undefined;

  const candidateIds = getProductCategoryIds(product, undefined, categoryNameMap);
  if (candidateIds.length === 0) return undefined;

  // 1. Exact/complete category label match (e.g. "natal", "batizados", "dia dos pais")
  for (const catId of candidateIds) {
    const catName = resolveCategoryName(catId, categoryNameMap);
    if (catName && matchesCategoryLabel(catName, normalizedQuery)) {
      return catId;
    }
  }

  // 2. Multi-word query containing category terms (e.g. "porta kitkat dia dos pais", "caixa convite batizado")
  const queryTokens = normalizedQuery
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !IGNORED_SEARCH_TOKENS.has(t));

  if (queryTokens.length === 0) return undefined;

  let bestCatId: CategoryId | undefined;
  let bestScore = 0;

  for (const catId of candidateIds) {
    const normCat = normalizeSearchText(resolveCategoryName(catId, categoryNameMap));
    if (!normCat) continue;

    const catWords = normCat
      .split(/\s+/)
      .filter((w) => w.length >= 2 && !IGNORED_SEARCH_TOKENS.has(w));
    if (catWords.length === 0) continue;

    let matchedWordsCount = 0;
    let matchedDistinctive = false;

    for (const catWord of catWords) {
      if (queryTokens.some((token) => wordMatchesToken(catWord, token))) {
        matchedWordsCount += 1;
        if (!GENERIC_CATEGORY_WORDS.has(catWord)) {
          matchedDistinctive = true;
        }
      }
    }

    if (matchedWordsCount === 0) continue;
    const allMatched = matchedWordsCount === catWords.length;
    if (!allMatched && !matchedDistinctive) continue;

    const score = matchedWordsCount * 10 + (allMatched ? 5 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestCatId = catId;
    }
  }

  return bestCatId;
}

/**
 * Finds the best matching variation, display category ID, and optional matched
 * category scope for a product given the active category filter and/or search query.
 */
export function resolveVariationForContext(
  product: Product,
  selectedCategory: CategoryId,
  searchQuery: string,
  categoryNameMap?: Map<string, string>
): {
  variation?: ProductVariation;
  displayCategoryId: CategoryId;
  matchedCategoryId?: CategoryId;
} {
  if (selectedCategory !== 'todos') {
    const scopedVariations = getVariationsForCategory(
      product,
      selectedCategory,
      categoryNameMap
    );
    const q = normalizeSearchText(searchQuery);
    if (q && scopedVariations.length > 0) {
      const nameMatch = scopedVariations.find((v) =>
        normalizeSearchText(v.name).includes(q)
      );
      if (nameMatch) {
        return {
          variation: nameMatch,
          displayCategoryId: selectedCategory,
          matchedCategoryId: selectedCategory,
        };
      }
    }

    if (
      scopedVariations.length === 1 ||
      (scopedVariations.length > 0 && product.category !== selectedCategory)
    ) {
      return {
        variation: scopedVariations[0],
        displayCategoryId: selectedCategory,
        matchedCategoryId: selectedCategory,
      };
    }

    return {
      displayCategoryId: selectedCategory,
      matchedCategoryId: selectedCategory,
    };
  }

  const q = normalizeSearchText(searchQuery);
  if (q && product.variations && product.variations.length > 0) {
    const matchedCatId = findBestMatchingCategoryForQuery(
      product,
      q,
      categoryNameMap
    );
    if (matchedCatId) {
      const scopedVariations = getVariationsForCategory(
        product,
        matchedCatId,
        categoryNameMap
      );
      return {
        variation: scopedVariations[0],
        displayCategoryId: matchedCatId,
        matchedCategoryId: matchedCatId,
      };
    }

    const nameMatchedVar = product.variations.find((v) =>
      normalizeSearchText(v.name).includes(q)
    );
    if (nameMatchedVar) {
      return {
        variation: nameMatchedVar,
        displayCategoryId: nameMatchedVar.categories?.[0] || product.category,
      };
    }
  }

  return { displayCategoryId: product.category };
}
