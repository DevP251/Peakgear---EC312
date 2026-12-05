"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCart } from "@/lib/cart-context";
import { useAuth } from "@/lib/auth-context";
import { storeApi } from "@/lib/api";
import type { ShippingOption, CartItem } from "@/types/storefront";

const CHECKOUT_STEP_LABELS = [
  { step: 1, title: "Thông tin Giao nhận" },
  { step: 2, title: "Phương thức Vận chuyển" },
  { step: 3, title: "Thanh toán & Hóa đơn VAT" },
  { step: 4, title: "Xác nhận & Pháp lý" },
  { step: 5, title: "Đặt hàng thành công" },
];

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, clearCart } = useCart();
  const { session } = useAuth();

  // Step 1: Contact & Delivery Address
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [province, setProvince] = useState("Thành phố Hồ Chí Minh");
  const [district, setDistrict] = useState("Thành phố Thủ Đức");
  const [ward, setWard] = useState("Phường Linh Trung");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [prefilledFromSession, setPrefilledFromSession] = useState(false);

  // Step 2: Shipping Method
  const [shippingMethod, setShippingMethod] = useState<"standard" | "express">("standard");
  const [shippingOptions, setShippingOptions] = useState<ShippingOption[]>([]);

  // Step 3: Payment Method & Optional VAT Invoice
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "bank_transfer" | "ewallet">("cod");
  const [requestVatInvoice, setRequestVatInvoice] = useState(false);
  const [vatCompanyName, setVatCompanyName] = useState("");
  const [vatTaxId, setVatTaxId] = useState("");
  const [vatEmail, setVatEmail] = useState("");

  // Step 4: Mandatory Legal Agreement Checkbox (STRICTLY UNCHECKED BY DEFAULT per Decree 85/2021 & 13/2023)
  const [agreeTerms, setAgreeTerms] = useState(false);

  // Status & Validation
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderCompletedRedirecting, setOrderCompletedRedirecting] = useState(false);

  // Auto-fill delivery info when customer logs in
  useEffect(() => {
    if (session && !prefilledFromSession) {
      setEmail((prev) => prev || session.email || "");
      setFullName((prev) => prev || session.fullName || "");
      setPhone((prev) => prev || session.phone || "");
      if (session.defaultAddress) {
        setProvince(session.defaultAddress.province || "Thành phố Hồ Chí Minh");
        setDistrict(session.defaultAddress.district || "");
        setWard(session.defaultAddress.ward || "");
        setAddress((prev) => prev || session.defaultAddress?.address || "");
      }
      setVatEmail((prev) => prev || session.email || "");
      setPrefilledFromSession(true);
    }
  }, [session, prefilledFromSession]);

  const netSubtotal = Math.max(0, cart.subtotal - (cart.bundleDiscount ?? 0));

  useEffect(() => {
    storeApi.getShippingOptions(netSubtotal).then(setShippingOptions).catch(() => {});
  }, [netSubtotal]);

  // Empty cart friendly auto-redirect after 4s if accessed directly with empty cart
  useEffect(() => {
    if (cart.items.length === 0 && !orderCompletedRedirecting) {
      const timer = setTimeout(() => {
        router.replace("/collections/all");
      }, 4500);
      return () => clearTimeout(timer);
    }
  }, [cart.items.length, orderCompletedRedirecting, router]);

  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat("vi-VN").format(amount) + " ₫";
  };

  // Decoupled calculations from Adapter
  const checkoutTotals = storeApi.calculateCheckoutTotals(cart, shippingMethod);
  const { subtotal, discountTotal, shippingTotal, total: grandTotal, vatAmount } = checkoutTotals;
  const itemCount = cart.itemCount ?? cart.items.reduce((acc, it) => acc + it.quantity, 0);

  // Group cart items into BundleCartGroup clusters + standalone items for right sidebar
  const { bundleGroups, standaloneItems } = useMemo(() => {
    const groups: Record<string, { title: string; rate?: number; items: CartItem[] }> = {};
    const standalones: CartItem[] = [];
    for (const it of cart.items) {
      if (it.bundleId) {
        if (!groups[it.bundleId]) {
          groups[it.bundleId] = {
            title: it.bundleTitle || "Gói Smart Bundle",
            rate: it.bundleDiscountRate,
            items: [],
          };
        }
        groups[it.bundleId].items.push(it);
      } else {
        standalones.push(it);
      }
    }
    return { bundleGroups: Object.entries(groups), standaloneItems: standalones };
  }, [cart.items]);

  const vnPhoneRegex = /^(0|\+84)(3|5|7|8|9)[0-9]{8}$/;
  const vnTaxIdRegex = /^\d{10}(-\d{3})?$|^\d{13}$/;

  const validate = () => {
    const errs: Record<string, string> = {};
    const normalizedPhone = phone.replace(/[\s.-]/g, "");

    if (!email.trim() || !/\S+@\S+\.\S+/.test(email.trim())) {
      errs.email = "Vui lòng nhập địa chỉ email hợp lệ để nhận xác nhận đơn hàng.";
    }
    if (!fullName.trim() || fullName.trim().length < 2) {
      errs.fullName = "Vui lòng nhập đầy đủ họ và tên người nhận hàng.";
    }
    if (!normalizedPhone || !vnPhoneRegex.test(normalizedPhone)) {
      errs.phone = "Số điện thoại Việt Nam phải gồm 10 số bắt đầu bằng 03, 05, 07, 08, 09.";
    }
    if (!district.trim() || !ward.trim()) {
      errs.region = "Vui lòng nhập đầy đủ Quận/Huyện và Phường/Xã giao hàng.";
    }
    if (!address.trim() || address.trim().length < 5) {
      errs.address = "Vui lòng nhập địa chỉ cụ thể (số nhà, tên đường, tòa nhà).";
    }

    if (requestVatInvoice) {
      if (!vatCompanyName.trim() || vatCompanyName.trim().length < 3) {
        errs.vatCompanyName = "Vui lòng nhập tên công ty / đơn vị xuất hóa đơn.";
      }
      const cleanTax = vatTaxId.trim().replace(/\s+/g, "");
      if (!vnTaxIdRegex.test(cleanTax)) {
        errs.vatTaxId = "Mã số thuế doanh nghiệp phải gồm 10 hoặc 13 chữ số (vd: 0316891234).";
      }
      if (!vatEmail.trim() || !/\S+@\S+\.\S+/.test(vatEmail.trim())) {
        errs.vatEmail = "Vui lòng nhập email hợp lệ để nhận hóa đơn điện tử VAT.";
      }
    }

    if (!agreeTerms) {
      errs.terms =
        "Quý khách bắt buộc đồng ý với Điều khoản dịch vụ, Chính sách đổi trả và xử lý dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP trước khi đặt hàng.";
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.items.length === 0) return;

    if (!validate()) {
      window.scrollTo({ top: 220, behavior: "smooth" });
      return;
    }

    setIsSubmitting(true);

    try {
      const normalizedPhone = phone.replace(/[\s.-]/g, "");
      const fullAddressLine = `${address.trim()}, ${ward.trim()}`;
      const selectedShipOpt = shippingOptions.find((s) => s.id === shippingMethod);

      const order = await storeApi.createOrder({
        customer: {
          customerId: session?.role === "customer" ? session.id : undefined,
          email: email.trim(),
          first_name: fullName.trim(),
          phone: normalizedPhone,
        },
        shipping_address: {
          first_name: fullName.trim(),
          address_1: fullAddressLine,
          city: province,
          province: district.trim(),
          postal_code: "70000",
          country_code: "vn",
          phone: normalizedPhone,
        },
        items: cart.items.map((item) => ({
          productId: item.productId,
          sku: item.sku,
          title: item.title || item.name || item.product?.title || "Sản phẩm",
          quantity: item.quantity,
          unit_price: item.price || item.unitPrice || 0,
          thumbnail: item.thumbnail || item.image || item.product?.thumbnail,
          bundleId: item.bundleId,
          bundleTitle: item.bundleTitle,
          bundleDiscountRate: item.bundleDiscountRate,
        })),
        shipping_method: {
          name:
            selectedShipOpt?.name ||
            (shippingMethod === "express" ? "Giao nhanh 24h" : "Giao tiêu chuẩn (2–4 ngày)"),
          price: shippingTotal,
        },
        payment_method: paymentMethod,
        subtotal,
        discount_total: discountTotal,
        shipping_total: shippingTotal,
        vat_total: vatAmount,
        total: grandTotal,
        note: note.trim() || undefined,
        vatInvoice: requestVatInvoice
          ? {
              companyName: vatCompanyName.trim(),
              taxId: vatTaxId.trim().replace(/\s+/g, ""),
              email: vatEmail.trim(),
            }
          : undefined,
      });

      if (typeof window !== "undefined") {
        try {
          sessionStorage.setItem(`pg_order_${order.id}`, JSON.stringify(order));
          sessionStorage.setItem("pg_last_order", JSON.stringify(order));
        } catch {
          // ignore storage quota errors
        }
      }

      setOrderCompletedRedirecting(true);
      clearCart();
      router.push(`/checkout/success?id=${order.id}`);
    } catch {
      setErrors({
        form: "Có lỗi xảy ra trong quá trình khởi tạo đơn hàng. Vui lòng kiểm tra lại thông tin và thử lại.",
      });
      setIsSubmitting(false);
    }
  };

  if (cart.items.length === 0 && !orderCompletedRedirecting) {
    return (
      <div className="bg-[#F8FAFC] min-h-[65vh] flex items-center justify-center py-16">
        <div className="max-w-md w-full mx-auto px-6 py-10 bg-white border border-[#CBD5E1] rounded-3xl text-center shadow-xs">
          <div className="size-14 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] flex items-center justify-center mx-auto mb-4 text-[#64748B]">
            <svg width="26" height="26" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
          </div>
          <h1 className="text-xl font-black text-[#111827] mb-2">Giỏ hàng của bạn đang trống</h1>
          <p className="text-xs text-[#64748B] leading-relaxed mb-6">
            Chưa có sản phẩm nào để thanh toán. Hệ thống sẽ đưa bạn về trang Tất cả sản phẩm để chọn trang bị phù hợp.
          </p>
          <Link
            href="/collections/all"
            className="inline-flex items-center justify-center px-6 py-3 rounded-xl font-bold text-xs bg-[#F97316] text-white hover:bg-[#ea580c] transition-colors"
          >
            Khám phá tất cả sản phẩm →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F8FAFC] py-8 lg:py-12 min-h-screen">
      <div className="pg-container">
        {/* Breadcrumb */}
        <nav aria-label="Đường dẫn" className="flex items-center gap-2 text-xs text-[#64748B] mb-6">
          <Link href="/" className="hover:text-[#111827] transition-colors">
            Trang chủ
          </Link>
          <span>/</span>
          <Link href="/cart" className="hover:text-[#111827] transition-colors">
            Giỏ hàng
          </Link>
          <span>/</span>
          <span className="font-semibold text-[#111827]">Thanh toán 5 bước</span>
        </nav>

        {/* VISUAL 5-STEP STEPPER */}
        <div className="bg-white border border-[#CBD5E1] rounded-2xl p-4 mb-8 shadow-xs">
          <ol className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
            {CHECKOUT_STEP_LABELS.map((item) => {
              const isCurrent = item.step <= 4;
              return (
                <li
                  key={item.step}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl font-semibold ${
                    isCurrent
                      ? "bg-[#111827] text-white"
                      : "bg-[#F8FAFC] text-[#64748B] border border-[#CBD5E1]/60"
                  }`}
                >
                  <span
                    className={`size-5 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 tabular-nums ${
                      isCurrent ? "bg-[#F97316] text-white" : "bg-slate-200 text-[#64748B]"
                    }`}
                  >
                    {item.step}
                  </span>
                  <span className="truncate">{item.title}</span>
                </li>
              );
            })}
          </ol>
        </div>

        <form onSubmit={handlePlaceOrder} noValidate>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* LEFT COLUMN: STEPS 1 -> 4 */}
            <div className="lg:col-span-7 space-y-6">
              {/* STEP 1: DELIVERY INFORMATION */}
              <section className="bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-7 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-5 pb-3.5 border-b border-[#CBD5E1]">
                  <div className="flex items-center gap-3">
                    <span className="size-7 rounded-full bg-[#111827] text-[#FACC15] text-xs font-black flex items-center justify-center tabular-nums">
                      1
                    </span>
                    <h1 className="text-base sm:text-lg font-extrabold text-[#111827] uppercase tracking-wide">
                      Bước 1 — Thông Tin Giao Nhận
                    </h1>
                  </div>

                  {!session ? (
                    <Link
                      href="/account/login?returnTo=/checkout"
                      className="text-xs font-bold text-[#F97316] hover:underline"
                    >
                      Đăng nhập để tự điền địa chỉ →
                    </Link>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-[#16A34A]/10 text-[#16A34A] text-[11px] font-bold">
                      ✓ Đã đồng bộ từ tài khoản {session.fullName}
                    </span>
                  )}
                </div>

                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="chkFullName" className="block font-semibold text-[#111827] mb-1.5">
                        Họ và tên người nhận <span className="text-[#DC2626]">*</span>
                      </label>
                      <input
                        id="chkFullName"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Nguyễn Minh Khang"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827] focus:bg-white focus:outline-hidden focus:border-[#111827]"
                      />
                      {errors.fullName && <p className="text-[11px] text-[#DC2626] mt-1">{errors.fullName}</p>}
                    </div>

                    <div>
                      <label htmlFor="chkPhone" className="block font-semibold text-[#111827] mb-1.5">
                        Số điện thoại Việt Nam <span className="text-[#DC2626]">*</span>
                      </label>
                      <input
                        id="chkPhone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0909 123 456"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827] tabular-nums focus:bg-white focus:outline-hidden focus:border-[#111827]"
                      />
                      {errors.phone && <p className="text-[11px] text-[#DC2626] mt-1">{errors.phone}</p>}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="chkEmail" className="block font-semibold text-[#111827] mb-1.5">
                      Email nhận thông báo vận đơn <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="chkEmail"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="khachhang@peakgear.vn"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827] focus:bg-white focus:outline-hidden focus:border-[#111827]"
                    />
                    {errors.email && <p className="text-[11px] text-[#DC2626] mt-1">{errors.email}</p>}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-semibold text-[#111827] mb-1.5">Tỉnh / Thành phố</label>
                      <select
                        value={province}
                        onChange={(e) => setProvince(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827] focus:outline-hidden focus:border-[#111827]"
                      >
                        <option value="Thành phố Hồ Chí Minh">Thành phố Hồ Chí Minh</option>
                        <option value="Thành phố Hà Nội">Thành phố Hà Nội</option>
                        <option value="Thành phố Đà Nẵng">Thành phố Đà Nẵng</option>
                        <option value="Tỉnh Lâm Đồng">Tỉnh Lâm Đồng</option>
                        <option value="Tỉnh Bình Dương">Tỉnh Bình Dương</option>
                        <option value="Tỉnh Khánh Hòa">Tỉnh Khánh Hòa</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-[#111827] mb-1.5">
                        Quận / Huyện <span className="text-[#DC2626]">*</span>
                      </label>
                      <input
                        type="text"
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                        placeholder="Thành phố Thủ Đức"
                        className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827] focus:bg-white focus:outline-hidden focus:border-[#111827]"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-[#111827] mb-1.5">
                        Phường / Xã <span className="text-[#DC2626]">*</span>
                      </label>
                      <input
                        type="text"
                        value={ward}
                        onChange={(e) => setWard(e.target.value)}
                        placeholder="Phường Linh Trung"
                        className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827] focus:bg-white focus:outline-hidden focus:border-[#111827]"
                      />
                    </div>
                  </div>
                  {errors.region && <p className="text-[11px] text-[#DC2626]">{errors.region}</p>}

                  <div>
                    <label htmlFor="chkAddress" className="block font-semibold text-[#111827] mb-1.5">
                      Địa chỉ cụ thể (Số nhà, tên đường) <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="chkAddress"
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="vd: Khu phố 6, Đường Hàn Thuyên"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827] focus:bg-white focus:outline-hidden focus:border-[#111827]"
                    />
                    {errors.address && <p className="text-[11px] text-[#DC2626] mt-1">{errors.address}</p>}
                  </div>

                  <div>
                    <label htmlFor="chkNote" className="block font-semibold text-[#111827] mb-1.5">
                      Ghi chú giao hàng (tùy chọn)
                    </label>
                    <input
                      id="chkNote"
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="vd: Giao giờ hành chính, gọi trước khi giao 15 phút"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827] focus:bg-white focus:outline-hidden focus:border-[#111827]"
                    />
                  </div>
                </div>
              </section>

              {/* STEP 2: SHIPPING METHOD */}
              <section className="bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-7 shadow-xs">
                <div className="flex items-center gap-3 mb-5 pb-3.5 border-b border-[#CBD5E1]">
                  <span className="size-7 rounded-full bg-[#111827] text-[#FACC15] text-xs font-black flex items-center justify-center tabular-nums">
                    2
                  </span>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#111827] uppercase tracking-wide">
                    Bước 2 — Phương Thức Vận Chuyển
                  </h2>
                </div>

                <div className="space-y-3 text-xs">
                  {(shippingOptions.length > 0
                    ? shippingOptions
                    : [
                        {
                          id: "standard",
                          name: "Giao tiêu chuẩn (2–4 ngày)",
                          description: "Vận chuyển liên tỉnh toàn quốc 2 - 4 ngày làm việc",
                          price: netSubtotal >= 500000 ? 0 : 35000,
                          estimatedDelivery: "2 - 4 ngày",
                        },
                        {
                          id: "express",
                          name: "Giao nhanh 24h",
                          description: "Ưu tiên đóng gói và giao nhanh trong 24 giờ",
                          price: 55000,
                          estimatedDelivery: "24 giờ",
                        },
                      ]
                  ).map((opt) => {
                    const isSelected = shippingMethod === opt.id;
                    return (
                      <label
                        key={opt.id}
                        className={`flex items-center justify-between p-4 rounded-2xl border cursor-pointer transition-all ${
                          isSelected
                            ? "border-[#111827] bg-[#F8FAFC] ring-1 ring-[#111827]"
                            : "border-[#CBD5E1] hover:border-slate-400"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="radio"
                            name="shippingMethod"
                            value={opt.id}
                            checked={isSelected}
                            onChange={() => setShippingMethod(opt.id as "standard" | "express")}
                            className="text-[#F97316] focus:ring-[#F97316]"
                          />
                          <div>
                            <div className="font-bold text-[#111827] flex items-center gap-2">
                              <span>{opt.name}</span>
                              {opt.id === "express" && (
                                <span className="px-2 py-0.5 rounded bg-[#FACC15] text-[#111827] text-[10px] font-bold">
                                  Ưu tiên 24h
                                </span>
                              )}
                            </div>
                            <div className="text-[#64748B] mt-0.5">{opt.description || opt.estimatedDelivery}</div>
                          </div>
                        </div>

                        <div className="text-right shrink-0 ml-3">
                          {opt.price === 0 ? (
                            <span className="font-extrabold text-[#16A34A] tabular-nums">Miễn phí (0 ₫)</span>
                          ) : (
                            <span className="font-bold text-[#111827] tabular-nums">{formatPrice(opt.price)}</span>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </section>

              {/* STEP 3: PAYMENT METHOD & VAT INVOICE */}
              <section className="bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-7 shadow-xs">
                <div className="flex items-center gap-3 mb-5 pb-3.5 border-b border-[#CBD5E1]">
                  <span className="size-7 rounded-full bg-[#111827] text-[#FACC15] text-xs font-black flex items-center justify-center tabular-nums">
                    3
                  </span>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#111827] uppercase tracking-wide">
                    Bước 3 — Phương Thức Thanh Toán &amp; Hóa Đơn VAT
                  </h2>
                </div>

                <div className="space-y-3 text-xs">
                  {/* 1. COD */}
                  <label
                    className={`flex items-start gap-3 p-4 rounded-2xl border cursor-pointer transition-all ${
                      paymentMethod === "cod"
                        ? "border-[#111827] bg-[#F8FAFC] ring-1 ring-[#111827]"
                        : "border-[#CBD5E1] hover:border-slate-400"
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="cod"
                      checked={paymentMethod === "cod"}
                      onChange={() => setPaymentMethod("cod")}
                      className="mt-0.5 text-[#F97316] focus:ring-[#F97316]"
                    />
                    <div>
                      <div className="font-bold text-[#111827]">1. Thanh toán khi nhận hàng (COD)</div>
                      <div className="text-[#64748B] mt-0.5">
                        Đồng kiểm ngoại quan sản phẩm đúng tem mác, kích cỡ trước khi thanh toán tiền mặt cho bưu tá.
                      </div>
                    </div>
                  </label>

                  {/* 2. Bank Transfer / VietQR */}
                  <div
                    className={`rounded-2xl border transition-all overflow-hidden ${
                      paymentMethod === "bank_transfer"
                        ? "border-[#111827] bg-[#F8FAFC] ring-1 ring-[#111827]"
                        : "border-[#CBD5E1] hover:border-slate-400"
                    }`}
                  >
                    <label className="flex items-start gap-3 p-4 cursor-pointer">
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="bank_transfer"
                        checked={paymentMethod === "bank_transfer"}
                        onChange={() => setPaymentMethod("bank_transfer")}
                        className="mt-0.5 text-[#F97316] focus:ring-[#F97316]"
                      />
                      <div className="flex-1">
                        <div className="font-bold text-[#111827] flex items-center gap-2">
                          <span>2. Chuyển khoản ngân hàng / VietQR</span>
                          <span className="px-2 py-0.5 rounded bg-[#16A34A]/15 text-[#16A34A] text-[10px] font-bold">
                            Đối soát tự động 24/7
                          </span>
                        </div>
                        <div className="text-[#64748B] mt-0.5">
                          Quét mã QR hoặc chuyển khoản nhanh Napas 247 với nội dung mã đơn hàng.
                        </div>
                      </div>
                    </label>

                    {paymentMethod === "bank_transfer" && (
                      <div className="mx-4 mb-4 p-4 rounded-xl bg-white border border-[#CBD5E1] grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                        <div className="sm:col-span-3 flex flex-col items-center justify-center p-3 rounded-xl bg-[#111827] text-white text-center">
                          <span className="font-mono text-[10px] text-[#FACC15] font-bold">VIETQR</span>
                          <div className="my-2 size-14 rounded bg-white text-[#111827] flex items-center justify-center font-mono text-[10px] font-black">
                            QR 24/7
                          </div>
                          <span className="text-[10px] text-slate-300">Napas247</span>
                        </div>
                        <div className="sm:col-span-9 space-y-1 text-xs">
                          <p className="text-[#64748B]">
                            Ngân hàng: <strong className="text-[#111827]">Vietcombank — CN TP. Thủ Đức</strong>
                          </p>
                          <p className="text-[#64748B]">
                            Số tài khoản: <strong className="font-mono text-[#111827] tabular-nums">1042 8899 6868</strong>
                          </p>
                          <p className="text-[#64748B]">
                            Chủ tài khoản: <strong className="text-[#111827]">CONG TY TNHH PEAKGEAR OUTDOOR VN</strong>
                          </p>
                          <p className="text-[#64748B]">
                            Số tiền: <strong className="text-[#F97316] tabular-nums">{formatPrice(grandTotal)}</strong> • Nội dung:{" "}
                            <strong className="font-mono text-[#111827]">PG2026 {phone.replace(/\D/g, "") || "SDT"}</strong>
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 3. VNPAY / MoMo Online Gateway */}
                  <div
                    className={`rounded-2xl border transition-all ${
                      paymentMethod === "ewallet"
                        ? "border-[#111827] bg-[#F8FAFC] ring-1 ring-[#111827]"
                        : "border-[#CBD5E1] hover:border-slate-400"
                    }`}
                  >
                    <label className="flex items-start gap-3 p-4 cursor-pointer">
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="ewallet"
                        checked={paymentMethod === "ewallet"}
                        onChange={() => setPaymentMethod("ewallet")}
                        className="mt-0.5 text-[#F97316] focus:ring-[#F97316]"
                      />
                      <div>
                        <div className="font-bold text-[#111827]">
                          3. Thanh toán trực tuyến qua VNPAY / Ví MoMo
                        </div>
                        <div className="text-[#64748B] mt-0.5">
                          Hỗ trợ ứng dụng VNPAY-QR, Ví điện tử MoMo và thẻ ATM / Visa / Master nội địa &amp; quốc tế.
                        </div>
                      </div>
                    </label>
                    {paymentMethod === "ewallet" && (
                      <div className="mx-4 mb-4 p-3.5 rounded-xl bg-white border border-[#CBD5E1] flex items-center justify-between text-xs">
                        <span className="text-[#111827] font-semibold">
                          Cổng thanh toán mô phỏng chuẩn bảo mật PCI-DSS
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-[#16A34A]/10 text-[#16A34A] font-bold text-[11px]">
                          Sẵn sàng kết nối
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Expandable Electronic VAT Invoice Option */}
                  <div className="pt-3 mt-3 border-t border-[#CBD5E1]">
                    <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={requestVatInvoice}
                        onChange={(e) => setRequestVatInvoice(e.target.checked)}
                        className="size-4 rounded border-[#CBD5E1] text-[#F97316] focus:ring-[#F97316]"
                      />
                      <span className="font-bold text-[#111827]">
                        Yêu cầu xuất hóa đơn điện tử (VAT) cho công ty / tổ chức
                      </span>
                    </label>

                    {requestVatInvoice && (
                      <div className="mt-4 p-4 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-3">
                        <div>
                          <label className="block font-semibold text-[#111827] mb-1">
                            Tên công ty / Đơn vị <span className="text-[#DC2626]">*</span>
                          </label>
                          <input
                            type="text"
                            value={vatCompanyName}
                            onChange={(e) => setVatCompanyName(e.target.value)}
                            placeholder="Công ty TNHH ..."
                            className="w-full px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-white text-[#111827]"
                          />
                          {errors.vatCompanyName && (
                            <p className="text-[11px] text-[#DC2626] mt-1">{errors.vatCompanyName}</p>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block font-semibold text-[#111827] mb-1">
                              Mã số thuế (10 hoặc 13 số) <span className="text-[#DC2626]">*</span>
                            </label>
                            <input
                              type="text"
                              value={vatTaxId}
                              onChange={(e) => setVatTaxId(e.target.value)}
                              placeholder="0316891234"
                              className="w-full px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-white font-mono tabular-nums text-[#111827]"
                            />
                            {errors.vatTaxId && <p className="text-[11px] text-[#DC2626] mt-1">{errors.vatTaxId}</p>}
                          </div>

                          <div>
                            <label className="block font-semibold text-[#111827] mb-1">
                              Email nhận hóa đơn điện tử <span className="text-[#DC2626]">*</span>
                            </label>
                            <input
                              type="email"
                              value={vatEmail}
                              onChange={(e) => setVatEmail(e.target.value)}
                              placeholder="ketoan@congty.vn"
                              className="w-full px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-white text-[#111827]"
                            />
                            {errors.vatEmail && <p className="text-[11px] text-[#DC2626] mt-1">{errors.vatEmail}</p>}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* STEP 4: TRANSPARENT REVIEW & LEGAL COMMITMENT (NĐ 85/2021 & 13/2023) */}
              <section
                className={`bg-white border rounded-3xl p-6 sm:p-7 shadow-xs transition-colors ${
                  errors.terms ? "border-[#DC2626] bg-red-50/20" : "border-[#CBD5E1]"
                }`}
              >
                <div className="flex items-center gap-3 mb-5 pb-3.5 border-b border-[#CBD5E1]">
                  <span className="size-7 rounded-full bg-[#111827] text-[#FACC15] text-xs font-black flex items-center justify-center tabular-nums">
                    4
                  </span>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#111827] uppercase tracking-wide">
                    Bước 4 — Xác Nhận &amp; Cam Kết Pháp Lý
                  </h2>
                </div>

                {/* Transparent Breakdown Table */}
                <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-2 text-xs mb-5">
                  <div className="flex justify-between text-[#64748B]">
                    <span>Tạm tính ({itemCount} sản phẩm)</span>
                    <span className="font-semibold text-[#111827] tabular-nums">{formatPrice(subtotal)}</span>
                  </div>
                  {discountTotal > 0 && (
                    <div className="flex justify-between text-[#16A34A] font-semibold">
                      <span>Chiết khấu gói Smart Bundle</span>
                      <span className="tabular-nums">-{formatPrice(discountTotal)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#64748B]">
                    <span>Thuế GTGT (VAT 8% đã bao gồm trong giá hàng hóa)</span>
                    <span className="font-mono tabular-nums text-[#111827]">{formatPrice(vatAmount)}</span>
                  </div>
                  <div className="flex justify-between text-[#64748B]">
                    <span>Phí vận chuyển (tách bạch theo NĐ 85/2021)</span>
                    <span className="font-semibold text-[#111827] tabular-nums">
                      {shippingTotal === 0 ? "0 ₫ (Miễn phí)" : formatPrice(shippingTotal)}
                    </span>
                  </div>
                  <div className="pt-2.5 border-t border-[#CBD5E1] flex justify-between items-baseline">
                    <span className="font-bold text-sm text-[#111827]">Tổng thanh toán cuối cùng</span>
                    <span className="text-xl font-black text-[#F97316] tabular-nums">{formatPrice(grandTotal)}</span>
                  </div>
                </div>

                {/* Mandatory Unchecked Checkbox */}
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    id="termsAgreementCheckbox"
                    checked={agreeTerms}
                    onChange={(e) => {
                      setAgreeTerms(e.target.checked);
                      if (e.target.checked && errors.terms) {
                        setErrors((prev) => {
                          const next = { ...prev };
                          delete next.terms;
                          return next;
                        });
                      }
                    }}
                    className="mt-1 size-4 rounded border-[#CBD5E1] text-[#F97316] focus:ring-[#F97316] cursor-pointer"
                  />
                  <label
                    htmlFor="termsAgreementCheckbox"
                    className="text-xs text-[#111827] leading-relaxed cursor-pointer select-none"
                  >
                    Tôi đã đọc và đồng ý với{" "}
                    <Link
                      href="/policies/dieu-kien-giao-dich-chung"
                      target="_blank"
                      className="font-bold text-[#F97316] underline"
                    >
                      Điều khoản dịch vụ
                    </Link>
                    ,{" "}
                    <Link
                      href="/policies/doi-tra-hoan-tien"
                      target="_blank"
                      className="font-bold text-[#F97316] underline"
                    >
                      Chính sách đổi trả
                    </Link>{" "}
                    và cho phép PeakGear xử lý dữ liệu cá nhân để thực hiện đơn hàng theo{" "}
                    <Link
                      href="/policies/bao-ve-thong-tin-ca-nhan"
                      target="_blank"
                      className="font-bold text-[#F97316] underline"
                    >
                      Nghị định 13/2023/NĐ-CP
                    </Link>
                    .
                  </label>
                </div>

                {errors.terms && (
                  <p className="text-[11px] font-semibold text-[#DC2626] mt-2 pl-7">{errors.terms}</p>
                )}
              </section>
            </div>

            {/* RIGHT COLUMN: STICKY ORDER SUMMARY */}
            <aside className="lg:col-span-5">
              <div className="bg-white border border-[#CBD5E1] rounded-3xl p-6 shadow-xs sticky top-24">
                <h2 className="text-base font-extrabold uppercase tracking-wider text-[#111827] pb-4 border-b border-[#CBD5E1] mb-4">
                  Tóm Tắt Đơn Hàng ({itemCount} món)
                </h2>

                {/* Grouped BundleCartGroup + Standalone Items */}
                <div className="max-h-72 overflow-y-auto space-y-3 mb-5 pr-1 text-xs">
                  {bundleGroups.map(([bId, grp]) => (
                    <div key={bId} className="rounded-2xl border border-[#111827]/25 bg-[#F8FAFC] p-3 space-y-2">
                      <div className="flex items-center justify-between pb-1.5 border-b border-[#CBD5E1]">
                        <span className="font-extrabold text-[#111827] truncate">{grp.title}</span>
                        <span className="px-2 py-0.5 rounded bg-[#F97316]/15 text-[#F97316] text-[10px] font-bold">
                          Combo {grp.rate ? `-${grp.rate}%` : ""}
                        </span>
                      </div>
                      {grp.items.map((item) => (
                        <div key={item.id} className="flex items-center justify-between gap-2">
                          <span className="text-[#111827] truncate">
                            {item.title || item.name} <strong className="text-[#64748B]">×{item.quantity}</strong>
                          </span>
                          <span className="font-semibold tabular-nums shrink-0">
                            {formatPrice((item.price || item.unitPrice || 0) * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ))}

                  {standaloneItems.map((item) => {
                    const img = item.thumbnail || item.image || item.product?.thumbnail || "/images/placeholder.svg";
                    const title = item.title || item.name || item.product?.title || "Sản phẩm";
                    const unitPrice = item.price || item.unitPrice || 0;
                    return (
                      <div key={item.id} className="py-2 flex items-center gap-3 border-b border-[#CBD5E1]/50 last:border-b-0">
                        <div className="relative size-12 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] overflow-hidden shrink-0">
                          <Image src={img} alt={title} fill sizes="48px" className="object-contain p-1" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-[#111827] truncate">{title}</div>
                          <div className="text-[#64748B] tabular-nums">
                            SL: {item.quantity} × {formatPrice(unitPrice)}
                          </div>
                        </div>
                        <div className="font-bold text-[#111827] tabular-nums text-right">
                          {formatPrice(unitPrice * item.quantity)}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Totals Summary */}
                <div className="space-y-2.5 text-xs pt-4 border-t border-[#CBD5E1] mb-6">
                  <div className="flex justify-between text-[#64748B]">
                    <span>Tạm tính hàng hóa</span>
                    <span className="font-semibold text-[#111827] tabular-nums">{formatPrice(subtotal)}</span>
                  </div>
                  {discountTotal > 0 && (
                    <div className="flex justify-between text-[#16A34A] font-semibold">
                      <span>Chiết khấu gói Bundle</span>
                      <span className="tabular-nums">-{formatPrice(discountTotal)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#64748B]">
                    <span>Phí vận chuyển ({shippingMethod === "express" ? "Giao nhanh 24h" : "Tiêu chuẩn"})</span>
                    <span className="font-semibold text-[#111827] tabular-nums">
                      {shippingTotal === 0 ? <span className="text-[#16A34A]">0 ₫ (Miễn phí)</span> : formatPrice(shippingTotal)}
                    </span>
                  </div>
                  <div className="pt-3 border-t border-[#CBD5E1] flex justify-between items-baseline">
                    <div>
                      <span className="text-sm font-bold text-[#111827]">Tổng thanh toán</span>
                      <div className="text-[11px] text-[#16A34A] font-medium">Đã gồm VAT 8%</div>
                    </div>
                    <span className="text-2xl font-black text-[#111827] tabular-nums">{formatPrice(grandTotal)}</span>
                  </div>
                </div>

                {errors.form && (
                  <div className="p-3 mb-4 rounded-xl bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                    {errors.form}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`w-full min-h-[50px] py-3.5 px-6 rounded-xl font-bold text-sm text-white transition-all shadow-md flex items-center justify-center gap-2 ${
                    isSubmitting
                      ? "bg-slate-400 cursor-wait"
                      : "bg-[#F97316] hover:bg-[#ea580c] active:bg-[#c2410c] shadow-orange-500/20"
                  }`}
                >
                  {isSubmitting ? "ĐANG KHỞI TẠO ĐƠN HÀNG..." : "HOÀN TẤT ĐẶT HÀNG (BƯỚC 5/5)"}
                </button>
              </div>
            </aside>
          </div>
        </form>
      </div>
    </div>
  );
}
