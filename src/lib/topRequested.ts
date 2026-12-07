import 'server-only';
import { sql, isDbConfigured } from '@/server/db/client';
import { getAllProductionOrders } from '@/lib/ordersStore';
import { Product } from '@/types';

interface OrderLike {
  items?: unknown;
  created_at?: string;
}

function normalizeName(name?: string): string {
  return (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function resolveCatalogProductId(
  item: Record<string, unknown>,
  activeById: Map<string, Product>,
  activeByName: Map<string, string>
): string | null {
  const productObj =
    item.product && typeof item.product === 'object'
      ? (item.product as Record<string, unknown>)
      : null;

  const candidateId = String(productObj?.id || item.productId || '').trim();
  if (candidateId && activeById.has(candidateId)) {
    return candidateId;
  }

  const candidateName = normalizeName(
    String(productObj?.name || item.name || '')
  );
  if (candidateName && activeByName.has(candidateName)) {
    return activeByName.get(candidateName) || null;
  }

  return null;
}

function rankProductsFromOrders(
  orders: OrderLike[],
  activeById: Map<string, Product>,
  activeByName: Map<string, string>
): string[] {
  const stats = new Map<string, { units: number; ordersCount: number }>();

  for (const order of orders) {
    const items = Array.isArray(order.items) ? order.items : [];
    const seenInOrder = new Set<string>();

    for (const rawItem of items) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const item = rawItem as Record<string, unknown>;
      const resolvedId = resolveCatalogProductId(item, activeById, activeByName);
      if (!resolvedId) continue;

      const qty = Math.max(1, Number(item.quantity) || 1);
      const current = stats.get(resolvedId) || { units: 0, ordersCount: 0 };
      current.units += qty;
      if (!seenInOrder.has(resolvedId)) {
        current.ordersCount += 1;
        seenInOrder.add(resolvedId);
      }
      stats.set(resolvedId, current);
    }
  }

  return Array.from(stats.entries())
    .sort((a, b) => {
      if (b[1].units !== a[1].units) return b[1].units - a[1].units;
      return b[1].ordersCount - a[1].ordersCount;
    })
    .map(([id]) => id);
}

/**
 * Returns up to `limit` active catalog product IDs ranked by real demand,
 * mirroring the admin Dashboard ("Produtos Mais Vendidos"):
 * 1. Most ordered units in the last 30 days (Dashboard default period)
 * 2. Most ordered units all-time (fills remaining slots if < limit)
 * 3. Most clicked products (fills remaining slots if still < limit)
 */
export async function getTopRequestedProductIds(
  products: Product[],
  limit = 3
): Promise<string[]> {
  const activeProducts = products.filter(
    (p) => Boolean(p.id) && Boolean(p.image) && !p.image.includes('placeholder')
  );
  if (activeProducts.length === 0) return [];

  const activeById = new Map<string, Product>();
  const activeByName = new Map<string, string>();
  for (const p of activeProducts) {
    activeById.set(p.id, p);
    const norm = normalizeName(p.name);
    if (norm && !activeByName.has(norm)) {
      activeByName.set(norm, p.id);
    }
  }

  const result: string[] = [];
  const pushUnique = (ids: string[]) => {
    for (const id of ids) {
      if (result.length >= limit) break;
      if (!result.includes(id) && activeById.has(id)) {
        result.push(id);
      }
    }
  };

  const thirtyDaysAgoMs = Date.now() - 30 * 24 * 60 * 60 * 1000;

  try {
    const { orders } = await getAllProductionOrders();

    // 1. Últimos 30 dias (mesmo padrão "Este Mês" do Dashboard)
    const recentOrders = orders.filter((o) => {
      const t = new Date(o.created_at).getTime();
      return !isNaN(t) && t >= thirtyDaysAgoMs;
    });
    pushUnique(rankProductsFromOrders(recentOrders, activeById, activeByName));

    // 2. Histórico completo de pedidos (se houver menos de 3 produtos distintos nos últimos 30 dias)
    if (result.length < limit) {
      pushUnique(rankProductsFromOrders(orders, activeById, activeByName));
    }

    // 3. Produtos mais clicados no Neon (caso ainda falte completar 3)
    if (result.length < limit && isDbConfigured()) {
      try {
        const clickRows = await sql<{ product_id: string; clicks: number }>`
          SELECT product_id, COUNT(*)::int AS clicks
          FROM public.product_clicks
          GROUP BY product_id
          ORDER BY clicks DESC
          LIMIT 20
        `;
        pushUnique((clickRows || []).map((r) => String(r.product_id)));
      } catch {
        // Ignora silenciosamente se a tabela de cliques não existir ou falhar
      }
    }
  } catch (err) {
    console.error('Erro ao calcular produtos mais pedidos para o banner:', err);
  }

  return result.slice(0, limit);
}
