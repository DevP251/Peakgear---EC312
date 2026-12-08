"use client";

import React, { useState } from "react";
import { useSearchParams } from "next/navigation";
import { confirmMockPayment } from "@/lib/medusa-customer";
import { formatVnd } from "@/components/account/OrderBreakdownView";

export function MockPaymentView() {
  const params = useSearchParams();
  const orderId = params.get("order") || "";
  const token = params.get("token") || "";
  const amount = Number(params.get("amount"));
  const [status, setStatus] = useState<"idle" | "paid" | "error">("idle");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function confirm() {
    if (!orderId || !token) {
      setStatus("error");
      setMessage("Thiếu mã đơn hoặc mã xác nhận.");
      return;
    }
    setPending(true);
    setMessage("");
    try {
      await confirmMockPayment(orderId, token);
      setStatus("paid");
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Không xác nhận được thanh toán.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <p className="text-[11px] font-bold uppercase tracking-wider text-[#F97316]">Đồ án PeakGear</p>
      <h1 className="mt-2 text-2xl font-black text-[#111827]">Thanh toán giả lập</h1>
      <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
        Đây là trang giả lập của đồ án, không phải cổng ngân hàng, VNPAY hay MoMo. Bấm xác nhận chỉ
        đánh dấu đơn đã thanh toán trên cửa hàng.
      </p>
      <div className="mt-6 rounded-2xl border border-[#CBD5E1] bg-white p-5 text-sm">
        <p className="text-[#64748B]">
          Mã đơn: <span className="font-mono font-bold text-[#111827]">{orderId || "—"}</span>
        </p>
        <p className="mt-2 text-[#64748B]">
          Số tiền:{" "}
          <span className="font-bold text-[#111827]">
            {Number.isFinite(amount) && amount > 0 ? formatVnd(amount) : "—"}
          </span>
        </p>
        {status === "paid" ? (
          <p className="mt-4 text-sm font-bold text-[#16A34A]">Đã thanh toán</p>
        ) : (
          <button
            type="button"
            onClick={confirm}
            disabled={pending}
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-[#111827] px-5 py-3 text-xs font-bold text-white hover:bg-[#F97316] disabled:opacity-60"
          >
            {pending ? "Đang xác nhận..." : "Xác nhận đã thanh toán"}
          </button>
        )}
        {status === "error" && message ? (
          <p className="mt-3 text-xs font-semibold text-[#DC2626]">{message}</p>
        ) : null}
      </div>
    </main>
  );
}
