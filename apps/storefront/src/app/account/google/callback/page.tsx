import React, { Suspense } from "react"
import type { Metadata } from "next"
import { GoogleCallbackView } from "@/components/account/GoogleCallbackView"

export const metadata: Metadata = {
  title: "Đăng nhập Google | PeakGear",
  description: "Hoàn tất đăng nhập tài khoản khách PeakGear bằng Google.",
  alternates: { canonical: "/account/google/callback" },
  robots: { index: false, follow: false },
}

export default function GoogleCallbackPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-xs text-[#64748B]">Đang xác thực Google...</div>}>
      <GoogleCallbackView />
    </Suspense>
  )
}
