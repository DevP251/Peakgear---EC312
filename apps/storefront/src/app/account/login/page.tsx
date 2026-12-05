import React, { Suspense } from "react";
import type { Metadata } from "next";
import { CustomerLoginView } from "@/components/account/CustomerLoginView";

export const metadata: Metadata = {
  title: "Đăng nhập tài khoản | PeakGear",
  description: "Đăng nhập tài khoản khách hàng PeakGear để theo dõi đơn hàng và quản lý sổ địa chỉ giao nhận.",
  alternates: { canonical: "/account/login" },
  robots: { index: false, follow: true },
};

export default function CustomerLoginPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-xs text-[#64748B]">Đang tải trang đăng nhập...</div>}>
      <CustomerLoginView />
    </Suspense>
  );
}
