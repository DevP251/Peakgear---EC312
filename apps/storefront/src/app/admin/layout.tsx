import React from "react";
import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/AdminShell";

export const metadata: Metadata = {
  title: "Cổng Quản trị Vận hành | PeakGear Ops",
  description: "Hệ thống quản trị đơn hàng, tồn kho, Smart Bundle và cấu hình Gear-Finder nội bộ PeakGear.",
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
