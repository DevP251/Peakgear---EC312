import React from "react";
import type { Metadata } from "next";
import { AccountCenterView } from "@/components/account/AccountCenterView";

export const metadata: Metadata = {
  title: "Lịch sử đơn hàng | PeakGear",
  description: "Tra cứu đơn hàng đã đặt, xem chi tiết gói Smart Bundle và theo dõi trạng thái vận chuyển.",
  alternates: { canonical: "/account/orders" },
  robots: { index: false, follow: true },
};

export default function AccountOrdersPage() {
  return <AccountCenterView initialTab="orders" />;
}
