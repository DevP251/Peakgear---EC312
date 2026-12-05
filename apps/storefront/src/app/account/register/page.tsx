import React, { Suspense } from "react";
import type { Metadata } from "next";
import { CustomerRegisterView } from "@/components/account/CustomerRegisterView";

export const metadata: Metadata = {
  title: "Đăng ký tài khoản thành viên | PeakGear",
  description: "Tạo tài khoản khách hàng PeakGear tuân thủ chuẩn bảo vệ dữ liệu cá nhân Nghị định 13/2023/NĐ-CP.",
  alternates: { canonical: "/account/register" },
  robots: { index: false, follow: true },
};

export default function CustomerRegisterPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-xs text-[#64748B]">Đang tải trang đăng ký...</div>}>
      <CustomerRegisterView />
    </Suspense>
  );
}
