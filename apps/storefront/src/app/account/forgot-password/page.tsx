import React, { Suspense } from "react";
import type { Metadata } from "next";
import { CustomerForgotPasswordView } from "@/components/account/CustomerForgotPasswordView";

export const metadata: Metadata = {
  title: "Quên mật khẩu | PeakGear",
  description: "Yêu cầu link đặt lại mật khẩu tài khoản khách PeakGear.",
  alternates: { canonical: "/account/forgot-password" },
  robots: { index: false, follow: true },
};

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-xs text-[#64748B]">Đang tải...</div>}>
      <CustomerForgotPasswordView />
    </Suspense>
  );
}
