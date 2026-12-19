import { Suspense } from "react";
import type { Metadata } from "next";
import { getAllProducts } from "@/lib/productsStore";
import { isMaintenanceEnvActive } from "@/lib/storeSettingsStore";
import { StorefrontHome } from "@/components/StorefrontHome";

interface ProductPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ modelo?: string }>;
}

export async function generateMetadata({
  params,
  searchParams,
}: ProductPageProps): Promise<Metadata> {
  const { id } = await params;
  const { modelo } = await searchParams;

  try {
    const products = await getAllProducts();
    const product = products.find((p) => p.id === id);

    if (!product) {
      return {
        title: "Produto não encontrado",
      };
    }

    const matchedVariation = modelo
      ? product.variations?.find((v) => v.name === modelo)
      : undefined;

    const productImage =
      matchedVariation?.images?.[0] ||
      matchedVariation?.image ||
      product.image ||
      product.images?.[0] ||
      "/icon.png?v=2";

    const title = matchedVariation
      ? `${product.name} (${matchedVariation.name})`
      : product.name;

    const description =
      matchedVariation?.description?.trim() ||
      product.description ||
      "Lembrancinhas personalizadas e papelaria afetiva | Wê Lembrancinhas";

    const canonicalPath = `/produto/${encodeURIComponent(product.id)}${
      matchedVariation ? `?modelo=${encodeURIComponent(matchedVariation.name)}` : ""
    }`;

    return {
      title,
      description,
      alternates: {
        canonical: canonicalPath,
      },
      openGraph: {
        title: `${title} | Wê Lembrancinhas`,
        description,
        url: canonicalPath,
        siteName: "Wê Lembrancinhas",
        locale: "pt_BR",
        type: "website",
        images: [
          {
            url: productImage,
            alt: title,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title: `${title} | Wê Lembrancinhas`,
        description,
        images: [productImage],
      },
    };
  } catch {
    return {
      title: "Wê Lembrancinhas",
    };
  }
}

async function ProductPageContent({ params, searchParams }: ProductPageProps) {
  const { id } = await params;
  const { modelo } = await searchParams;
  return (
    <StorefrontHome
      initialProductId={id}
      initialModelName={modelo}
      forceMaintenance={isMaintenanceEnvActive()}
    />
  );
}

export default function ProductPage(props: ProductPageProps) {
  return (
    <Suspense fallback={<StorefrontHome />}>
      <ProductPageContent {...props} />
    </Suspense>
  );
}
