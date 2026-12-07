import { NextResponse } from 'next/server';
import { getAllProducts, getAllCategories } from '@/lib/productsStore';
import { getTopRequestedProductIds } from '@/lib/topRequested';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  searchParams.get('t');

  try {
    const [products, categories] = await Promise.all([
      getAllProducts(),
      getAllCategories(),
    ]);
    const topRequestedProductIds = await getTopRequestedProductIds(products, 3);

    return NextResponse.json(
      { success: true, products, categories, topRequestedProductIds },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
          'Pragma': 'no-cache',
          'Expires': '0',
          'Surrogate-Control': 'no-store',
        },
      }
    );
  } catch (error) {
    console.error('Erro na rota /api/products:', error);
    return NextResponse.json({ success: false, error: 'Erro ao carregar produtos' }, { status: 500 });
  }
}
