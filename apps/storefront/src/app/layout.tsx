import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { CartProvider } from "@/lib/cart-context";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { ToastContainer } from "@/components/ui/ToastContainer";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://peakgear.vn";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "PeakGear - Trang bị Dã ngoại & Thể thao Chuyên nghiệp",
  description: "Trang bị trekking, hiking, camping chính hãng Decathlon & FanFan. Bền bỉ, an toàn, tối ưu hiệu suất dã ngoại.",
  openGraph: {
    siteName: "PeakGear",
    type: "website",
    locale: "vi_VN",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={inter.variable} suppressHydrationWarning>
      <body
        className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#111827] antialiased selection:bg-[#F97316]/20 selection:text-[#111827]"
        suppressHydrationWarning
      >
        <AuthProvider>
          <CartProvider>
            <SiteHeader />
            <main className="flex-1">{children}</main>
            <Footer />
            <CartDrawer />
            <ToastContainer />
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
