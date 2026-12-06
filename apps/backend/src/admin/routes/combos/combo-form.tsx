import { useMemo, useState } from "react"
import { Button, Heading, Input, Label, Select, Text, Textarea, toast } from "@medusajs/ui"
import { sdk } from "../../lib/client"

const vnd = new Intl.NumberFormat("vi-VN")

export type ComboActivity = "hiking" | "trekking" | "camping"

export type CatalogProduct = {
  id: string
  title: string
  thumbnail: string | null
  variants: { id: string; title: string }[]
}

export type ComboComponentDraft = {
  variant_id: string
  product_title: string
  variant_title: string
  quantity: number
}

export type ComboFormValues = {
  title: string
  handle: string
  description: string
  thumbnail: string
  use_case: string
  activity: ComboActivity
  price: number
  components: ComboComponentDraft[]
}

type ComboFormProps = {
  heading: string
  submitLabel: string
  initial: ComboFormValues
  products: CatalogProduct[]
  onSubmit: (values: ComboFormValues) => Promise<void>
}

const ACTIVITIES: { value: ComboActivity; label: string }[] = [
  { value: "hiking", label: "Đi bộ" },
  { value: "trekking", label: "Trekking" },
  { value: "camping", label: "Cắm trại" },
]

function errorText(error: unknown) {
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") {
    return error.message
  }
  return "Không lưu được combo"
}

export function ComboForm({ heading, submitLabel, initial, products, onSubmit }: ComboFormProps) {
  const [title, setTitle] = useState(initial.title)
  const [handle, setHandle] = useState(initial.handle)
  const [description, setDescription] = useState(initial.description)
  const [thumbnail, setThumbnail] = useState(initial.thumbnail)
  const [useCase, setUseCase] = useState(initial.use_case)
  const [activity, setActivity] = useState<ComboActivity>(initial.activity)
  const [price, setPrice] = useState(initial.price > 0 ? String(initial.price) : "")
  const [components, setComponents] = useState<ComboComponentDraft[]>(initial.components)
  const [search, setSearch] = useState("")
  const [pendingVariant, setPendingVariant] = useState("")
  const [saving, setSaving] = useState(false)

  const chosen = useMemo(() => new Set(components.map((component) => component.variant_id)), [components])
  const matches = useMemo(() => {
    const query = search.trim().toLowerCase()
    return products
      .filter((product) => product.variants.some((variant) => !chosen.has(variant.id)))
      .filter((product) => !query || product.title.toLowerCase().includes(query))
      .slice(0, 20)
  }, [products, search, chosen])

  const addVariant = (product: CatalogProduct, variantId: string) => {
    const variant = product.variants.find((item) => item.id === variantId)
    if (!variant || chosen.has(variant.id)) return
    setComponents((current) => [
      ...current,
      {
        variant_id: variant.id,
        product_title: product.title,
        variant_title: variant.title,
        quantity: 1,
      },
    ])
    setPendingVariant("")
  }

  const save = async () => {
    const amount = Number(price)
    if (!title.trim() || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(handle.trim())) {
      toast.error("Nhập tên và handle hợp lệ")
      return
    }
    if (!Number.isInteger(amount) || amount <= 0) {
      toast.error("Giá phải là số nguyên dương, đơn vị vnd")
      return
    }
    if (components.length < 2 || components.some((component) => !Number.isInteger(component.quantity) || component.quantity < 1)) {
      toast.error("Combo cần ít nhất hai món, mỗi món một số lượng nguyên dương")
      return
    }
    setSaving(true)
    try {
      await onSubmit({
        title: title.trim(),
        handle: handle.trim(),
        description: description.trim(),
        thumbnail: thumbnail.trim(),
        use_case: useCase.trim(),
        activity,
        price: amount,
        components,
      })
    } catch (error) {
      toast.error(errorText(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-y-6">
      <Heading>{heading}</Heading>
      <div className="grid grid-cols-1 gap-4 medium:grid-cols-2">
        <div className="flex flex-col gap-y-2">
          <Label>Tên combo</Label>
          <Input value={title} onChange={(event) => setTitle(event.target.value)} />
        </div>
        <div className="flex flex-col gap-y-2">
          <Label>Handle</Label>
          <Input value={handle} onChange={(event) => setHandle(event.target.value)} placeholder="goi-trekking-cuoi-tuan" />
        </div>
        <div className="flex flex-col gap-y-2">
          <Label>Hoạt động</Label>
          <Select value={activity} onValueChange={(value) => setActivity(value as ComboActivity)}>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              {ACTIVITIES.map((item) => (
                <Select.Item key={item.value} value={item.value}>
                  {item.label}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
        </div>
        <div className="flex flex-col gap-y-2">
          <Label>Giá bán cố định (vnd)</Label>
          <Input value={price} onChange={(event) => setPrice(event.target.value)} inputMode="numeric" />
          <Text size="small" className="text-ui-fg-subtle">
            {Number.isInteger(Number(price)) && Number(price) > 0 ? `${vnd.format(Number(price))} đ` : "Nhập số nguyên, không nhân 100"}
          </Text>
        </div>
        <div className="flex flex-col gap-y-2 medium:col-span-2">
          <Label>Mô tả</Label>
          <Textarea value={description} onChange={(event) => setDescription(event.target.value)} />
        </div>
        <div className="flex flex-col gap-y-2 medium:col-span-2">
          <Label>Ngữ cảnh sử dụng</Label>
          <Textarea value={useCase} onChange={(event) => setUseCase(event.target.value)} />
        </div>
        <div className="flex flex-col gap-y-2 medium:col-span-2">
          <Label>Ảnh (URL)</Label>
          <Input value={thumbnail} onChange={(event) => setThumbnail(event.target.value)} placeholder="https://..." />
        </div>
      </div>

      <div className="flex flex-col gap-y-3">
        <Heading level="h2">Món trong combo</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Chọn sản phẩm đã có trong cửa hàng. Tồn bán được của combo lấy từ tồn từng món, không nhập tồn riêng.
        </Text>
        <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm sản phẩm" />
        <div className="flex max-h-64 flex-col gap-y-2 overflow-auto">
          {matches.map((product) => (
            <div key={product.id} className="flex items-center justify-between gap-x-3 rounded-md border border-ui-border-base px-3 py-2">
              <Text size="small" className="truncate">{product.title}</Text>
              {product.variants.length === 1 ? (
                <Button size="small" variant="secondary" type="button" onClick={() => addVariant(product, product.variants[0].id)}>
                  Thêm
                </Button>
              ) : (
                <div className="flex items-center gap-x-2">
                  <Select value={pendingVariant} onValueChange={setPendingVariant}>
                    <Select.Trigger className="w-40">
                      <Select.Value placeholder="Phân loại" />
                    </Select.Trigger>
                    <Select.Content>
                      {product.variants.filter((variant) => !chosen.has(variant.id)).map((variant) => (
                        <Select.Item key={variant.id} value={variant.id}>
                          {variant.title}
                        </Select.Item>
                      ))}
                    </Select.Content>
                  </Select>
                  <Button
                    size="small"
                    variant="secondary"
                    type="button"
                    disabled={!product.variants.some((variant) => variant.id === pendingVariant)}
                    onClick={() => addVariant(product, pendingVariant)}
                  >
                    Thêm
                  </Button>
                </div>
              )}
            </div>
          ))}
          {matches.length === 0 ? <Text size="small">Không còn sản phẩm phù hợp.</Text> : null}
        </div>

        <div className="flex flex-col gap-y-2">
          {components.map((component) => (
            <div key={component.variant_id} className="grid grid-cols-[1fr_120px_auto] items-center gap-x-3">
              <div>
                <Text size="small" weight="plus">{component.product_title}</Text>
                <Text size="xsmall" className="text-ui-fg-subtle">{component.variant_title}</Text>
              </div>
              <Input
                type="number"
                min={1}
                value={String(component.quantity)}
                onChange={(event) => {
                  const quantity = Number(event.target.value)
                  setComponents((current) => current.map((item) => (
                    item.variant_id === component.variant_id ? { ...item, quantity } : item
                  )))
                }}
              />
              <Button
                size="small"
                variant="danger"
                type="button"
                onClick={() => setComponents((current) => current.filter((item) => item.variant_id !== component.variant_id))}
              >
                Bỏ
              </Button>
            </div>
          ))}
        </div>
      </div>

      <div>
        <Button type="button" isLoading={saving} onClick={() => void save()}>
          {submitLabel}
        </Button>
      </div>
    </div>
  )
}

export async function fetchCatalog() {
  const response = await sdk.client.fetch<{ products: CatalogProduct[] }>("/admin/combos/catalog")
  return response.products
}

export function toComboBody(values: ComboFormValues) {
  return {
    title: values.title,
    handle: values.handle,
    description: values.description || undefined,
    thumbnail: values.thumbnail || undefined,
    use_case: values.use_case || undefined,
    activity: values.activity,
    price: values.price,
    components: values.components.map((component) => ({
      variant_id: component.variant_id,
      quantity: component.quantity,
    })),
  }
}
