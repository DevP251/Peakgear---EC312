import React from "react";
import { OrderConfirmedView } from "@/components/checkout/OrderConfirmedView";

interface OrderConfirmedProps {
  searchParams: Promise<{ id?: string }>;
}

export default async function OrderConfirmedPage({ searchParams }: OrderConfirmedProps) {
  const { id } = await searchParams;
  return <OrderConfirmedView initialOrder={null} orderIdParam={id} />;
}
