import { Product } from '@/types';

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
 * description, category name, or variation names, ignoring accents and case.
 */
export function matchesProductSearch(
  product: Product,
  query: string,
  categoryName = ''
): boolean {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return true;

  return (
    normalizeSearchText(product.name).includes(normalizedQuery) ||
    normalizeSearchText(product.description).includes(normalizedQuery) ||
    normalizeSearchText(categoryName).includes(normalizedQuery) ||
    Boolean(
      product.variations?.some((v) =>
        normalizeSearchText(v.name).includes(normalizedQuery)
      )
    )
  );
}
