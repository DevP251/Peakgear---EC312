import React from "react";
import { Metadata } from "next";
import { FinderResultsView } from "@/components/finder/FinderResultsView";
import { loadLiveCatalog } from "@/lib/api/live-catalog";
import { parseFinderQueryToAnswers } from "@/lib/finder-url";

interface ResultsPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: ResultsPageProps): Promise<Metadata> {
  const { id } = await params;
  return {
    title: `Kết Quả Định Vị Trang Bị #${id} | PeakGear`,
    description: "Danh sách trang bị leo núi, hiking & camping được đối chiếu trực tiếp từ thuộc tính kỹ thuật chuẩn hóa.",
    robots: {
      index: false,
      follow: true,
    },
  };
}

export default async function GearFinderResultsPage({ params, searchParams }: ResultsPageProps) {
  const { id } = await params;
  const resolvedSearchParams = await searchParams;
  const { hasQuery, answers } = parseFinderQueryToAnswers(resolvedSearchParams);
  const catalog = await loadLiveCatalog();

  return (
    <FinderResultsView
      catalog={catalog}
      answers={answers}
      resultId={id}
      hasQuery={hasQuery}
    />
  );
}
