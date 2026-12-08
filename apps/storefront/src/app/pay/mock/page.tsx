import React, { Suspense } from "react";
import type { Metadata } from "next";
import { MockPaymentView } from "@/components/checkout/MockPaymentView";

export const metadata: Metadata = {
  title: "Thanh toán giả lập | PeakGear",
  description: "Trang xác nhận thanh toán giả lập của đồ án PeakGear.",
  robots: { index: false, follow: false },
};

export default function MockPaymentPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-xs text-[#64748B]">Đang tải...</div>}>
      <MockPaymentView />
    </Suspense>
  );
}
