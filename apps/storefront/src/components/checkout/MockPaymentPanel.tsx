"use client";

import React, { useEffect, useState } from "react";
import { requestMockPaymentLink } from "@/lib/medusa-customer";

const linkRequests = new Map<string, Promise<{ url: string; paid: boolean }>>();

function loadPaymentLink(orderId: string) {
  const existing = linkRequests.get(orderId);
  if (existing) return existing;
  const request = requestMockPaymentLink(orderId).catch((error: unknown) => {
    linkRequests.delete(orderId);
    throw error;
  });
  linkRequests.set(orderId, request);
  return request;
}

export function MockPaymentPanel({
  orderId,
  method,
  onPaid,
}: {
  orderId: string;
  method: string;
  onPaid?: () => void;
}) {
  const [url, setUrl] = useState("");
  const [image, setImage] = useState("");
  const [paid, setPaid] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (method !== "bank_transfer" && method !== "ewallet") return;
    let active = true;
    loadPaymentLink(orderId)
      .then(async (result) => {
        if (!active) return;
        if (result.paid || !result.url) {
          setPaid(true);
          onPaid?.();
          return;
        }
        setUrl(result.url);
        const qr = await import("qrcode");
        const dataUrl = await qr.toDataURL(result.url, { margin: 1, width: 220 });
        if (active) setImage(dataUrl);
      })
      .catch(() => {
        if (active) setError("Không tạo được mã thanh toán giả lập. Vui lòng tải lại trang khi đang đăng nhập.");
      });
    return () => {
      active = false;
    };
  }, [orderId, method]);

  if (method !== "bank_transfer" && method !== "ewallet") return null;

  return (
    <div className="mt-6 mx-auto max-w-md rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 text-left">
      <p className="text-xs font-bold text-[#111827]">Thanh toán giả lập</p>
      <p className="mt-1 text-[11px] leading-relaxed text-[#64748B]">
        Đây không phải cổng ngân hàng. Quét mã hoặc mở liên kết, rồi bấm xác nhận trên trang giả lập.
        Điện thoại quét localhost có thể không mở được máy này.
      </p>
      {paid ? (
        <p className="mt-3 text-xs font-semibold text-[#16A34A]">Đơn này đã được thanh toán.</p>
      ) : null}
      {error ? <p className="mt-3 text-xs font-semibold text-[#DC2626]">{error}</p> : null}
      {image ? (
        <img
          src={image}
          alt="Mã QR thanh toán giả lập"
          width={220}
          height={220}
          className="mx-auto mt-3 rounded-xl border border-[#CBD5E1] bg-white"
        />
      ) : null}
      {url ? (
        <a
          href={url}
          className="mt-3 inline-flex text-xs font-bold text-[#F97316] hover:text-[#ea580c]"
        >
          Mở trang giả lập
        </a>
      ) : null}
    </div>
  );
}
