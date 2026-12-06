import React from "react";
import type { Metadata } from "next";
import { AccountCenterView } from "@/components/account/AccountCenterView";

export const metadata: Metadata = {
  title: "Tài khoản của tôi | PeakGear",
  description: "Quản lý hồ sơ cá nhân, sổ địa chỉ giao nhận và lịch sử đơn hàng tại PeakGear.",
  alternates: { canonical: "/account" },
  robots: { index: false, follow: true },
};

export default function AccountPage() {
  return <AccountCenterView initialTab="profile" />;
}
