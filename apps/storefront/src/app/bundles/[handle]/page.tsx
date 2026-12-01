import React from "react";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { storeApi } from "@/lib/api";
import { BundleDetailView } from "@/components/bundle/BundleDetailView";

interface BundlePageProps {
  params: Promise<{ handle: string }>;
}

export async function generateMetadata({ params }: BundlePageProps): Promise<Metadata> {
  const { handle } = await params;
  const bundle = await storeApi.getBundleByHandle(handle);

  if (!bundle) {
    return {
      title: "Không tìm thấy gói trang bị | PeakGear",
    };
  }

  const discount = bundle.discountPercent ?? bundle.discountPercentage;

  return {
    title: `${bundle.title} - Gói Tiết Kiệm ${discount}% | PeakGear`,
    description: bundle.description,
    alternates: {
      canonical: `/bundles/${bundle.handle}`,
    },
    openGraph: {
      title: `${bundle.title} - Gói Tiết Kiệm ${discount}% | PeakGear`,
      description: bundle.description,
      url: `/bundles/${bundle.handle}`,
      type: "website",
      locale: "vi_VN",
    },
  };
}

export default async function BundleDetailPage({ params }: BundlePageProps) {
  const { handle } = await params;
  const bundle = await storeApi.getBundleByHandle(handle);

  if (!bundle) {
    notFound();
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://peakgear.vn";
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Trang chủ", item: siteUrl },
      { "@type": "ListItem", position: 2, name: "Gói trang bị", item: `${siteUrl}/collections/all` },
      { "@type": "ListItem", position: 3, name: bundle.title, item: `${siteUrl}/bundles/${bundle.handle}` },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <BundleDetailView bundle={bundle} />
    </>
  );
}
