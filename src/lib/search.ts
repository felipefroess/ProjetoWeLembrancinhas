import { CategoryId, Product, ProductVariation } from '@/types';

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

/**
 * Returns true if a product matches a search query across its name,
 * description, category name, variation names, or variation categories.
 */
export function matchesProductSearch(
  product: Product,
  query: string,
  categoryName = '',
  categoryNameMap?: Map<string, string>
): boolean {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return true;

  const matchesVariationCategory = Boolean(
    product.variations?.some((v) =>
      v.categories?.some((catId) => {
        const catName = categoryNameMap?.get(catId) || catId;
        return normalizeSearchText(catName).includes(normalizedQuery);
      })
    )
  );

  return (
    normalizeSearchText(product.name).includes(normalizedQuery) ||
    normalizeSearchText(product.description).includes(normalizedQuery) ||
    normalizeSearchText(categoryName).includes(normalizedQuery) ||
    Boolean(
      product.variations?.some((v) =>
        normalizeSearchText(v.name).includes(normalizedQuery)
      )
    ) ||
    matchesVariationCategory
  );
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
 * Finds the best matching variation and display category ID for a product
 * given the active category filter and/or search query.
 */
export function resolveVariationForContext(
  product: Product,
  selectedCategory: CategoryId,
  searchQuery: string,
  categoryNameMap?: Map<string, string>
): { variation?: ProductVariation; displayCategoryId: CategoryId } {
  if (selectedCategory !== 'todos') {
    const varMatch = product.variations?.find((v) =>
      v.categories?.includes(selectedCategory)
    );
    if (varMatch) {
      return { variation: varMatch, displayCategoryId: selectedCategory };
    }
    return { displayCategoryId: product.category };
  }

  const q = normalizeSearchText(searchQuery);
  if (q && product.variations && product.variations.length > 0) {
    for (const v of product.variations) {
      const matchedCatId = v.categories?.find((catId) => {
        const catName = categoryNameMap?.get(catId) || catId;
        return normalizeSearchText(catName).includes(q);
      });
      if (matchedCatId) {
        return { variation: v, displayCategoryId: matchedCatId };
      }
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
