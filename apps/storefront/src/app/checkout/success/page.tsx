import React from "react";
import type { Metadata } from "next";
import { storeApi } from "@/lib/api";
import { OrderConfirmedView } from "@/components/checkout/OrderConfirmedView";

export const metadata: Metadata = {
  title: "Đặt hàng thành công | PeakGear",
  description: "Xác nhận hoàn tất đơn hàng và tra cứu thông tin vận đơn tại PeakGear.",
  robots: { index: false, follow: false },
};

interface CheckoutSuccessPageProps {
  searchParams: Promise<{ id?: string }>;
}

export default async function CheckoutSuccessPage({ searchParams }: CheckoutSuccessPageProps) {
  const { id } = await searchParams;
  const order = id ? await storeApi.getOrder(id) : null;

  return <OrderConfirmedView initialOrder={order} orderIdParam={id} />;
}
