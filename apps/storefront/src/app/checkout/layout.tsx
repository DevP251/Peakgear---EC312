import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Thanh toán đơn hàng | PeakGear",
  description: "Hoàn tất thông tin giao nhận, chọn phương thức vận chuyển và thanh toán minh bạch tại PeakGear.",
  alternates: { canonical: "/checkout" },
  robots: { index: false, follow: true },
};

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
