import React from "react";
import { storeApi } from "@/lib/api";
import { OrderConfirmedView } from "@/components/checkout/OrderConfirmedView";

interface OrderConfirmedProps {
  searchParams: Promise<{ id?: string }>;
}

export default async function OrderConfirmedPage({ searchParams }: OrderConfirmedProps) {
  const { id } = await searchParams;
  const order = id ? await storeApi.getOrder(id) : null;

  return <OrderConfirmedView initialOrder={order} orderIdParam={id} />;
}
