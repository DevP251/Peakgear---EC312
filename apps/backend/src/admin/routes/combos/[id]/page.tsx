import { Button, Container, toast } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { Link, useNavigate, useParams } from "react-router-dom"
import { sdk } from "../../../lib/client"
import {
  ComboForm,
  fetchCatalog,
  toComboBody,
  type ComboActivity,
  type ComboFormValues,
} from "../combo-form"

type ComboDetail = {
  id: string
  title: string
  handle: string
  description: string
  thumbnail: string | null
  use_case: string
  activity: ComboActivity
  price: number
  components: {
    variant_id: string
    product_title: string
    variant_title: string
    quantity: number
  }[]
}

const EditComboPage = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const comboQuery = useQuery({
    queryKey: ["combo", id],
    enabled: Boolean(id),
    queryFn: () => sdk.client.fetch<{ combo: ComboDetail }>(`/admin/combos/${id}`),
  })
  const catalogQuery = useQuery({
    queryKey: ["combo-catalog"],
    queryFn: fetchCatalog,
  })

  const combo = comboQuery.data?.combo
  const initial: ComboFormValues | null = combo
    ? {
      title: combo.title,
      handle: combo.handle,
      description: combo.description,
      thumbnail: combo.thumbnail || "",
      use_case: combo.use_case,
      activity: combo.activity,
      price: combo.price,
      components: combo.components.map((component) => ({
        variant_id: component.variant_id,
        product_title: component.product_title,
        variant_title: component.variant_title,
        quantity: component.quantity,
      })),
    }
    : null

  const save = async (values: ComboFormValues) => {
    await sdk.client.fetch(`/admin/combos/${id}`, {
      method: "POST",
      body: toComboBody(values),
    })
    toast.success("Đã cập nhật combo")
    navigate("/combos")
  }

  return (
    <Container className="p-6">
      <Button variant="transparent" asChild className="mb-4">
        <Link to="/combos">Quay lại</Link>
      </Button>
      {comboQuery.isLoading || catalogQuery.isLoading ? <p>Đang tải combo...</p> : null}
      {comboQuery.isError || catalogQuery.isError ? <p>Không tải được combo.</p> : null}
      {initial && catalogQuery.data ? (
        <ComboForm
          heading="Sửa combo"
          submitLabel="Lưu combo"
          initial={initial}
          products={catalogQuery.data}
          onSubmit={save}
        />
      ) : null}
    </Container>
  )
}

export default EditComboPage
