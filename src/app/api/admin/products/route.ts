import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { getAllProducts, saveProduct, deleteProduct, saveCategory, getAllCategories } from '@/lib/productsStore';
import { Product } from '@/types';

export async function GET() {
  const auth = await isAuthenticated();
  if (!auth) {
    return NextResponse.json({ success: false, error: 'Não autorizado' }, { status: 401 });
  }

  const products = await getAllProducts();
  return NextResponse.json(
    { success: true, products },
    {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
      },
    }
  );
}

export async function POST(request: Request) {
  const auth = await isAuthenticated();
  if (!auth) {
    return NextResponse.json({ success: false, error: 'Não autorizado' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const product: Product = body.product;

    if (!product.id || !product.name || !product.price || !product.category) {
      return NextResponse.json({ success: false, error: 'Campos obrigatórios ausentes' }, { status: 400 });
    }

    let updatedCategories = undefined;
    if (body.newCategoryName) {
      await saveCategory({
        id: product.category,
        name: body.newCategoryName,
        description: `Produtos da categoria ${body.newCategoryName}`,
      });
      updatedCategories = await getAllCategories();
    }

    if (product.isBestSeller) {
      const allExisting = await getAllProducts();
      for (const p of allExisting) {
        if (p.id !== product.id && p.isBestSeller) {
          await saveProduct({ ...p, isBestSeller: false });
        }
      }
    }

    const saved = await saveProduct(product);
    return NextResponse.json({
      success: true,
      product: saved,
      ...(updatedCategories ? { categories: updatedCategories } : {}),
    });
  } catch (error) {
    console.error('Erro ao salvar produto:', error);
    return NextResponse.json({ success: false, error: 'Erro ao processar dados do produto' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const auth = await isAuthenticated();
  if (!auth) {
    return NextResponse.json({ success: false, error: 'Não autorizado' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID do produto não informado' }, { status: 400 });
    }

    const deleted = await deleteProduct(id);
    return NextResponse.json({ success: true, deleted });
  } catch (error) {
    console.error('Erro ao excluir produto:', error);
    return NextResponse.json({ success: false, error: 'Erro ao excluir produto' }, { status: 500 });
  }
}
