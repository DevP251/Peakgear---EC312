import { Image } from "expo-image"
import { router } from "expo-router"
import { useRef, type ComponentRef } from "react"
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native"

import { ComboCard } from "@/components/combo-card"
import { OfflineBanner } from "@/components/offline-banner"
import { ProductCard } from "@/components/product-card"
import { useTabClearance } from "@/components/peak-tab-bar"
import { palette } from "@/constants/palette"
import { useCatalog } from "@/lib/catalog-context"
import { sellableVariantId } from "@/lib/map-product"

const HERO =
  "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=1200&auto=format&fit=crop"

const ACTIVITIES = [
  {
    id: "trekking",
    title: "Trekking Khắc Nghiệt",
    description: "Trang bị chuyên sâu cho hành trình dài ngày, địa hình dốc đá hiểm trở và tải trọng lớn.",
    badge: "Kỹ thuật cao",
    image: "https://images.unsplash.com/photo-1551632811-561732d1e306?q=80&w=800&auto=format&fit=crop",
  },
  {
    id: "hiking",
    title: "Hiking Cuối Tuần",
    description: "Gọn nhẹ, thoáng khí và cơ động cho những cung đường dốc ngắn và dạo bộ địa hình.",
    badge: "Siêu nhẹ & thoáng khí",
    image: "https://images.unsplash.com/photo-1501555088652-021faa106b9b?q=80&w=800&auto=format&fit=crop",
  },
  {
    id: "camping",
    title: "Cắm Trại & Sinh Tồn",
    description: "Lều trại, túi ngủ ấm áp, bếp nấu dã ngoại và phụ kiện tiện nghi ngoài trời.",
    badge: "Tiện nghi & bền bỉ",
    image: "https://images.unsplash.com/photo-1510312305653-8ed496efae75?q=80&w=800&auto=format&fit=crop",
  },
]

export function HomeScreen() {
  const catalog = useCatalog()
  const { width } = useWindowDimensions()
  const bottom = useTabClearance()
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const activitiesY = useRef(0)
  const cardWidth = (width - 44) / 2
  const products = catalog.products.slice(0, 8)
  const combos = catalog.combos

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.screen}
      contentContainerStyle={{ paddingBottom: bottom }}
      refreshControl={
        <RefreshControl refreshing={catalog.refreshing} onRefresh={() => void catalog.refresh()} tintColor={palette.accent} />
      }
    >
      <View style={styles.hero}>
        <Image source={{ uri: HERO }} style={StyleSheet.absoluteFill} contentFit="cover" />
        <View style={[styles.heroShade, StyleSheet.absoluteFill]} />
        <View style={styles.heroBody}>
          <View style={styles.pill}>
            <View style={styles.pillDot} />
            <Text style={styles.pillText}>Tiêu chuẩn outdoor</Text>
          </View>
          <Text style={styles.heroTitle}>Chinh phục mọi địa hình với trang bị chuẩn kỹ thuật</Text>
          <Text style={styles.heroCopy}>
            Tuyển chọn trang bị chuyên dụng từ Decathlon & FanFan. Tối ưu trọng lượng, bền bỉ trong mọi điều kiện thời tiết khắc nghiệt tại Việt Nam.
          </Text>
          <Pressable accessibilityRole="button" onPress={() => router.push("/catalog")} style={styles.primary}>
            <Text style={styles.primaryText}>Khám phá sản phẩm</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => scrollRef.current?.scrollTo({ y: activitiesY.current, animated: true })}
            style={styles.secondary}
          >
            <Text style={styles.secondaryText}>Chọn theo hoạt động</Text>
          </Pressable>
          <View style={styles.metrics}>
            <View style={styles.metric}>
              <Text style={styles.metricValue}>{catalog.ready ? catalog.products.filter((product) => product.stock > 0).length : "—"}</Text>
              <Text style={styles.metricLabel}>Sản phẩm sẵn kho</Text>
            </View>
            <View style={styles.metric}>
              <Text style={styles.metricValue}>30 ngày</Text>
              <Text style={styles.metricLabel}>Đổi trả miễn phí</Text>
            </View>
            <View style={styles.metric}>
              <Text style={styles.metricValue}>100%</Text>
              <Text style={styles.metricLabel}>Chính hãng</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.finder}>
          <Text style={styles.finderKicker}>Peakgear Smart Gear-Finder</Text>
          <Text style={styles.finderTitle}>Chưa biết chọn trang bị nào cho chuyến đi sắp tới?</Text>
          <Text style={styles.finderCopy}>
            Trả lời vài câu hỏi kỹ thuật. Hệ thống đối chiếu thông số thực tế để lọc sản phẩm và bộ trang bị phù hợp.
          </Text>
          <Pressable accessibilityRole="button" onPress={() => router.push("/finder")} style={styles.primary}>
            <Text style={styles.primaryText}>Bắt đầu chọn trang bị</Text>
          </Pressable>
        </View>
      </View>

      <View
        style={styles.section}
        onLayout={(event) => {
          activitiesY.current = event.nativeEvent.layout.y
        }}
      >
        <Text style={styles.kicker}>Định hướng theo hoạt động</Text>
        <Text style={styles.heading}>Danh mục hoạt động ngoài trời</Text>
        <View style={styles.stack}>
          {ACTIVITIES.map((activity) => (
            <Pressable
              key={activity.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: "/catalog", params: { activity: activity.id } })}
              style={styles.activity}
            >
              <Image source={{ uri: activity.image }} style={styles.activityImage} contentFit="cover" />
              <View style={styles.activityBody}>
                <Text style={styles.badge}>{activity.badge}</Text>
                <Text style={styles.activityTitle}>{activity.title}</Text>
                <Text style={styles.activityCopy}>{activity.description}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.kicker}>Thiết bị tiêu biểu</Text>
        <Text style={styles.heading}>Sản phẩm đang được xem</Text>
        <OfflineBanner />
        {catalog.ready && products.length === 0 ? (
          <Text style={styles.note}>{catalog.error || "Chưa có sản phẩm để hiển thị."}</Text>
        ) : (
          <View style={styles.grid}>
            {products.map((product) => (
              <ProductCard
                key={product.id}
                id={product.id}
                name={product.name}
                brand={product.brand}
                price={product.price}
                thumbnail={product.thumbnail}
                stock={product.stock}
                variantId={sellableVariantId(product)}
                requiresVariant={product.variants.length > 1}
                width={cardWidth}
                rating={product.rating}
                reviewCount={product.reviewCount}
              />
            ))}
          </View>
        )}
        <Pressable accessibilityRole="button" onPress={() => router.push("/catalog")}>
          <Text style={styles.link}>Xem toàn bộ sản phẩm</Text>
        </Pressable>
      </View>

      {combos.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.kicker}>Combo giá cố định</Text>
          <Text style={styles.heading}>Gói trang bị đồng bộ</Text>
          <Text style={styles.note}>Mỗi combo là một sản phẩm, một giá, một dòng trong giỏ.</Text>
          <View style={styles.grid}>
            {combos.map((combo) => (
              <ComboCard key={combo.id} combo={combo} width={cardWidth} />
            ))}
          </View>
        </View>
      ) : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  hero: {
    minHeight: 520,
    backgroundColor: palette.hero,
    overflow: "hidden",
  },
  heroShade: {
    backgroundColor: "rgba(17,24,39,0.72)",
  },
  heroBody: {
    padding: 20,
    gap: 12,
  },
  pill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  pillDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: palette.yellow,
  },
  pillText: {
    color: palette.yellow,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  heroTitle: {
    color: palette.white,
    fontSize: 32,
    lineHeight: 38,
    fontWeight: "800",
  },
  heroCopy: {
    color: "#E2E8F0",
    fontSize: 15,
    lineHeight: 22,
  },
  primary: {
    minHeight: 48,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: palette.accent,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  primaryText: {
    color: palette.white,
    fontSize: 15,
    fontWeight: "800",
  },
  secondary: {
    minHeight: 48,
    borderRadius: 12,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: {
    color: palette.white,
    fontSize: 15,
    fontWeight: "700",
  },
  metrics: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.16)",
  },
  metric: {
    flex: 1,
    gap: 2,
  },
  metricValue: {
    color: palette.white,
    fontSize: 18,
    fontWeight: "800",
  },
  metricLabel: {
    color: "#CBD5E1",
    fontSize: 11,
    lineHeight: 15,
  },
  section: {
    paddingHorizontal: 16,
    paddingTop: 24,
    gap: 12,
  },
  finder: {
    backgroundColor: palette.hero,
    borderRadius: 24,
    borderCurve: "continuous",
    padding: 20,
    gap: 10,
  },
  finderKicker: {
    color: palette.yellow,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  finderTitle: {
    color: palette.white,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "800",
  },
  finderCopy: {
    color: "#CBD5E1",
    fontSize: 14,
    lineHeight: 20,
  },
  kicker: {
    color: palette.accent,
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  heading: {
    color: palette.text,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "800",
  },
  stack: {
    gap: 12,
  },
  activity: {
    backgroundColor: palette.card,
    borderRadius: 18,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    overflow: "hidden",
  },
  activityImage: {
    height: 150,
    backgroundColor: palette.hero,
  },
  activityBody: {
    padding: 14,
    gap: 6,
  },
  badge: {
    alignSelf: "flex-start",
    color: palette.text,
    backgroundColor: palette.background,
    overflow: "hidden",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 12,
    fontWeight: "700",
  },
  activityTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: "800",
  },
  activityCopy: {
    color: palette.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  note: {
    color: palette.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  link: {
    color: palette.accent,
    fontSize: 14,
    fontWeight: "800",
  },
})
