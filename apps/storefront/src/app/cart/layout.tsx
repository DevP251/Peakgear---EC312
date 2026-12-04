import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Giỏ hàng | PeakGear",
  description: "Xem lại sản phẩm và gói trang bị đã chọn trước khi thanh toán tại PeakGear.",
  alternates: { canonical: "/cart" },
  robots: { index: false, follow: true },
};

export default function CartLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
