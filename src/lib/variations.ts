import { Product } from '@/types';

const DEFAULT_MODEL_NAME_REGEX = /^modelo\s+\d+$/i;

export function isDefaultModelName(name?: string): boolean {
  return DEFAULT_MODEL_NAME_REGEX.test((name || '').trim());
}

/**
 * Renumbers default "Modelo N" variation names sequentially (1..length)
 * according to their position, preserving any custom variation names
 * (e.g. "Azul", "Chocolate Talento", "Modelo Especial").
 */
export function renumberVariationsList<T extends { name: string }>(
  variations: T[]
): {
  variations: T[];
  renameMap: Map<string, string>;
  changed: boolean;
} {
  const renameMap = new Map<string, string>();
  let changed = false;

  const updated = variations.map((item, idx) => {
    const trimmed = (item.name || '').trim();
    if (!isDefaultModelName(trimmed)) {
      return item;
    }

    const expectedName = `Modelo ${idx + 1}`;
    if (trimmed === expectedName) {
      return item;
    }

    renameMap.set(trimmed, expectedName);
    changed = true;
    return {
      ...item,
      name: expectedName,
    };
  });

  return { variations: updated, renameMap, changed };
}

/**
 * Updates target variation name references when models are removed or renumbered.
 */
export function remapVariationTargets(
  targets: string[] | undefined,
  renameMap: Map<string, string>,
  removedNames?: Set<string>
): string[] {
  if (!Array.isArray(targets) || targets.length === 0) return [];

  const next: string[] = [];
  const seen = new Set<string>();

  for (const raw of targets) {
    const trimmed = (raw || '').trim();
    if (!trimmed) continue;
    if (removedNames?.has(trimmed)) continue;

    const mapped = renameMap.get(trimmed) || trimmed;
    if (!seen.has(mapped)) {
      seen.add(mapped);
      next.push(mapped);
    }
  }

  return next;
}

/**
 * Ensures any product's default "Modelo N" variations have clean sequential
 * numbering (Modelo 1, Modelo 2, ...) and keeps customizationSettings targets in sync.
 */
export function normalizeProductVariations(product: Product): Product {
  if (!Array.isArray(product.variations) || product.variations.length === 0) {
    return product;
  }

  const { variations: normalizedVariations, renameMap, changed } =
    renumberVariationsList(product.variations);

  if (!changed) {
    return product;
  }

  const cs = product.customizationSettings;
  const nextCustomizationSettings = cs
    ? {
        ...cs,
        ...(Array.isArray(cs.childNameTargetVariations)
          ? {
              childNameTargetVariations: remapVariationTargets(
                cs.childNameTargetVariations,
                renameMap
              ),
            }
          : {}),
        ...(Array.isArray(cs.customFields)
          ? {
              customFields: cs.customFields.map((field) =>
                Array.isArray(field.targetVariations)
                  ? {
                      ...field,
                      targetVariations: remapVariationTargets(
                        field.targetVariations,
                        renameMap
                      ),
                    }
                  : field
              ),
            }
          : {}),
      }
    : undefined;

  return {
    ...product,
    variations: normalizedVariations,
    ...(nextCustomizationSettings
      ? { customizationSettings: nextCustomizationSettings }
      : {}),
  };
}
