import { Image } from "expo-image"
import { router } from "expo-router"
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native"

import { OfflineBanner } from "@/components/offline-banner"
import { PurchaseBar } from "@/components/purchase-bar"
import { StackHeader } from "@/components/stack-header"
import { bulkyShippingFee, freeshipThreshold, palette, standardShippingFee } from "@/constants/palette"
import { useAuth } from "@/lib/auth-context"
import { useCart } from "@/lib/cart-context"
import { formatVnd } from "@/lib/money"
import { useNetwork } from "@/lib/network-context"
import type { CartLine } from "@/lib/types"

type CartBlock =
  | { kind: "line"; key: string; line: CartLine }
  | { kind: "finder"; key: string; bundleId: string; lines: CartLine[] }

function cartBlocks(lines: CartLine[]): CartBlock[] {
  const seen = new Set<string>()
  const blocks: CartBlock[] = []
  for (const line of lines) {
    if (line.bundleSource === "finder" && line.bundleId) {
      if (seen.has(line.bundleId)) continue
      seen.add(line.bundleId)
      blocks.push({
        kind: "finder",
        key: line.bundleId,
        bundleId: line.bundleId,
        lines: lines.filter((item) => item.bundleSource === "finder" && item.bundleId === line.bundleId),
      })
    } else {
      blocks.push({ kind: "line", key: line.id, line })
    }
  }
  return blocks
}

export function CartScreen() {
  const cart = useCart()
  const { session } = useAuth()
  const { offline } = useNetwork()
  const blocks = cartBlocks(cart.lines)
  const subtotal = cart.lines.reduce((sum, line) => sum + line.price * line.quantity, 0)
  const discount = cart.lines.reduce((sum, line) => sum + (line.discountAmount || 0), 0)
  const payable = Math.max(0, subtotal - discount)
  const bulky = cart.lines.some((line) => line.bulky)
  const shipping =
    payable === 0 ? 0 : bulky ? bulkyShippingFee : payable >= freeshipThreshold ? 0 : standardShippingFee
  const total = payable + shipping
  const count = cart.count
  const freeshipProgress = Math.min(100, Math.round((payable / freeshipThreshold) * 100))

  return (
    <View style={styles.screen}>
      <StackHeader title={count > 0 ? `Giỏ hàng (${count})` : "Giỏ hàng"} />
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={cart.busy} onRefresh={() => void cart.refresh()} tintColor={palette.accent} />}
      >
        <OfflineBanner />
        {cart.error ? <Text style={styles.error}>{cart.error}</Text> : null}
        {cart.ready && blocks.length === 0 ? (
          <View style={styles.emptyCopy}>
            <Text style={styles.copy}>Giỏ đang trống.</Text>
            {session ? null : <Text style={styles.copy}>Đăng nhập để thêm vào giỏ.</Text>}
          </View>
        ) : null}
        {blocks.length ? <Text accessibilityRole="header" style={styles.shop}>PeakGear</Text> : null}
        {blocks.map((block) =>
          block.kind === "finder" ? (
            <FinderBlock
              key={block.key}
              lines={block.lines}
              busy={cart.busy}
              locked={offline}
              onRemove={() => void cart.removeFinder(block.bundleId)}
            />
          ) : (
            <LineBlock
              key={block.key}
              line={block.line}
              busy={cart.busy}
              locked={offline}
              onQuantity={(quantity) => void cart.setQuantity(block.line.id, quantity)}
              onRemove={() => void cart.removeLine(block.line.id)}
            />
          )
        )}
        {blocks.length > 0 ? (
          <View style={styles.summary}>
            {bulky ? (
              <Text style={styles.copy}>
                Giỏ có lều hoặc gậy. Phí giao cồng kềnh {formatVnd(bulkyShippingFee)}, không áp mốc miễn phí{" "}
                {formatVnd(freeshipThreshold)}.
              </Text>
            ) : (
              <>
                <View style={styles.shipTrack}>
                  <View style={[styles.shipFill, { width: `${freeshipProgress}%` }]} />
                </View>
                <Text style={styles.copy}>
                  {payable >= freeshipThreshold
                    ? "Đủ điều kiện miễn phí giao tiêu chuẩn."
                    : `Mua thêm ${formatVnd(freeshipThreshold - payable)} để miễn phí giao tiêu chuẩn.`}
                </Text>
              </>
            )}
            <Row label="Tạm tính" value={formatVnd(subtotal)} />
            {discount > 0 ? <Row label="Giảm bộ Gear-Finder" value={`-${formatVnd(discount)}`} /> : null}
            <Row label="Phí vận chuyển dự tính" value={shipping === 0 ? "Miễn phí" : formatVnd(shipping)} />
            <Row label="Tổng thanh toán" value={formatVnd(total)} strong />
            <Text style={styles.vat}>Đã bao gồm thuế VAT (8%)</Text>
          </View>
        ) : null}
      </ScrollView>
      {blocks.length ? (
        <PurchaseBar total={formatVnd(total)} label={`Mua hàng (${count})`} disabled={offline || cart.busy} onPress={() => router.push("/checkout")} />
      ) : null}
    </View>
  )
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={strong ? styles.strong : styles.copy}>{label}</Text>
      <Text style={strong ? styles.strong : styles.copy}>{value}</Text>
    </View>
  )
}

function LineBlock({
  line,
  busy,
  locked,
  onQuantity,
  onRemove,
}: {
  line: CartLine
  busy: boolean
  locked: boolean
  onQuantity: (quantity: number) => void
  onRemove: () => void
}) {
  const variant = [line.variantSize, line.variantColor].filter(Boolean).join(" / ")
  const frozen = busy || locked
  return (
    <View style={styles.card}>
      {line.image ? (
        <Image source={{ uri: line.image }} style={styles.thumb} contentFit="cover" recyclingKey={line.id} />
      ) : (
        <View style={styles.thumb} />
      )}
      <View style={styles.cardBody}>
        {line.bundleSource === "preset" ? <Text style={styles.kicker}>COMBO</Text> : null}
        <Text style={styles.name}>{line.name}</Text>
        {variant ? <Text style={styles.copy}>{variant}</Text> : null}
        <Text style={styles.price}>{formatVnd(line.price)}</Text>
        <View style={styles.qtyRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Giảm số lượng" disabled={frozen} onPress={() => onQuantity(line.quantity - 1)} style={[styles.qty, frozen && styles.frozen]}>
            <Text style={styles.qtyText}>−</Text>
          </Pressable>
          <Text style={styles.qtyValue}>{line.quantity}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Tăng số lượng" disabled={frozen} onPress={() => onQuantity(line.quantity + 1)} style={[styles.qty, frozen && styles.frozen]}>
            <Text style={styles.qtyText}>+</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={frozen} onPress={onRemove} style={frozen && styles.frozen}>
            <Text style={styles.remove}>Xóa</Text>
          </Pressable>
        </View>
      </View>
    </View>
  )
}

function FinderBlock({
  lines,
  busy,
  locked,
  onRemove,
}: {
  lines: CartLine[]
  busy: boolean
  locked: boolean
  onRemove: () => void
}) {
  const discount = lines.reduce((sum, line) => sum + (line.discountAmount || 0), 0)
  const frozen = busy || locked
  return (
    <View style={styles.cardColumn}>
      <Text style={styles.kicker}>BỘ GEAR-FINDER</Text>
      {lines.map((line) => (
        <View key={line.id} style={styles.bundleItem}>
          {line.image ? <Image source={{ uri: line.image }} style={styles.bundleThumb} contentFit="cover" recyclingKey={line.id} /> : <View style={styles.bundleThumb} />}
          <View style={styles.cardBody}>
            <Text style={styles.name}>{line.name}</Text>
            <Text style={styles.copy}>{line.quantity} × {formatVnd(line.price)}</Text>
          </View>
        </View>
      ))}
      {discount > 0 ? <Text style={styles.save}>Đã giảm {formatVnd(discount)}</Text> : null}
      <Pressable accessibilityRole="button" disabled={frozen} onPress={onRemove} style={frozen && styles.frozen}>
        <Text style={styles.remove}>Xóa bộ</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  frozen: { opacity: 0.5 },
  bundleItem: { flexDirection: "row", alignItems: "center", gap: 8 },
  bundleThumb: { width: 44, height: 44, borderRadius: 6, backgroundColor: palette.background },
  shop: { color: palette.text, fontSize: 15, fontWeight: "800", padding: 12, backgroundColor: palette.card },
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  fill: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 12,
  },
  emptyCopy: {
    gap: 4,
  },
  card: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: palette.card,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    padding: 12,
  },
  cardColumn: {
    backgroundColor: palette.card,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    padding: 12,
    gap: 8,
  },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: palette.background,
  },
  cardBody: {
    flex: 1,
    gap: 4,
  },
  kicker: {
    color: palette.accent,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  name: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "800",
  },
  price: {
    color: palette.accentPressed,
    fontSize: 15,
    fontWeight: "800",
  },
  copy: {
    color: palette.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  error: {
    color: palette.danger,
    fontSize: 13,
    lineHeight: 18,
  },
  qtyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  qty: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyText: {
    color: palette.text,
    fontSize: 18,
    fontWeight: "700",
  },
  qtyValue: {
    minWidth: 20,
    textAlign: "center",
    color: palette.text,
    fontWeight: "800",
  },
  remove: {
    color: palette.danger,
    fontSize: 13,
    fontWeight: "800",
  },
  save: {
    color: palette.success,
    fontSize: 13,
    fontWeight: "700",
  },
  summary: {
    backgroundColor: palette.card,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    padding: 14,
    gap: 8,
  },
  shipTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: palette.line,
    overflow: "hidden",
  },
  shipFill: {
    height: 8,
    backgroundColor: palette.success,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  strong: {
    color: palette.text,
    fontSize: 16,
    fontWeight: "800",
  },
  vat: {
    color: palette.success,
    fontSize: 13,
    fontWeight: "600",
  },
})
