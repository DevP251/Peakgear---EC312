import React from "react";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { storeApi } from "@/lib/api";
import { ProductDetailView } from "@/components/product/ProductDetailView";

export const dynamic = "force-dynamic"

interface ProductPageProps {
  params: Promise<{ handle: string }>;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { handle } = await params;
  const product = await storeApi.getProductByHandle(handle);

  if (!product) {
    return {
      title: "Không tìm thấy sản phẩm | PeakGear",
    };
  }

  const productTitle = product.title || product.name || "Sản phẩm";
  const desc = (product.shortDescription || product.description || "").slice(0, 160);
  const ogImage = product.thumbnail || product.images?.[0];

  return {
    title: `${productTitle} - ${product.brand} | PeakGear`,
    description: desc,
    alternates: {
      canonical: `/products/${product.handle}`,
    },
    openGraph: {
      title: `${productTitle} - ${product.brand} | PeakGear`,
      description: desc,
      url: `/products/${product.handle}`,
      type: "website",
      locale: "vi_VN",
      ...(ogImage ? { images: [{ url: ogImage, alt: `${productTitle} - ${product.brand}` }] } : {}),
    },
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { handle } = await params;
  const product = await storeApi.getProductByHandle(handle);

  if (!product) {
    notFound();
  }

  // Fetch bundles related to this product or its activities
  const primaryActivity =
    product.activity ||
    product.activities?.find((a) => ["trekking", "hiking", "camping"].includes(a.toLowerCase())) ||
    "all";
  const allBundles = await storeApi.getBundles();
  const productActivities = new Set(
    [product.activity, ...(product.activities || [])]
      .filter((a): a is string => Boolean(a))
      .map((a) => a.toLowerCase())
  );
  const relatedBundles = allBundles.filter(
    (b) =>
      b.components.some((c) => c.productId === product.id) ||
      productActivities.has(b.activity.toLowerCase())
  );

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://peakgear.vn";
  const productTitle = product.title || product.name;
  const validImages = (product.images || [])
    .filter((img) => typeof img === "string" && !img.includes("NO_URL"))
    .map((img) => (img.startsWith("http") ? img : `${siteUrl}${img}`));

  // Product & BreadcrumbList JSON-LD. AggregateRating only when real reviews exist.
  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: productTitle,
    description: product.description,
    sku: product.sku,
    image: validImages,
    brand: {
      "@type": "Brand",
      name: product.brand,
    },
    offers: {
      "@type": "Offer",
      url: `${siteUrl}/products/${product.handle}`,
      priceCurrency: "VND",
      price: product.price,
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
    ...(product.reviewCount && product.rating
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: product.rating,
            reviewCount: product.reviewCount,
          },
        }
      : {}),
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Trang chủ", item: siteUrl },
      {
        "@type": "ListItem",
        position: 2,
        name: primaryActivity === "all" ? "Trang bị" : primaryActivity,
        item: `${siteUrl}/collections/${primaryActivity}`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: productTitle,
        item: `${siteUrl}/products/${product.handle}`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <ProductDetailView product={product} relatedBundles={relatedBundles} />
    </>
  );
}
