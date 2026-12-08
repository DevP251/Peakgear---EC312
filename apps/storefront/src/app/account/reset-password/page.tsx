import React, { Suspense } from "react";
import type { Metadata } from "next";
import { CustomerResetPasswordView } from "@/components/account/CustomerResetPasswordView";

export const metadata: Metadata = {
  title: "Đặt mật khẩu mới | PeakGear",
  description: "Đặt mật khẩu mới cho tài khoản khách PeakGear.",
  alternates: { canonical: "/account/reset-password" },
  robots: { index: false, follow: false },
};

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-xs text-[#64748B]">Đang tải...</div>}>
      <CustomerResetPasswordView />
    </Suspense>
  );
}
