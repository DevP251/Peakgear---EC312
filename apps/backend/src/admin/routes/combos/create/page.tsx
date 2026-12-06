import { Button, Container, toast } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { Link, useNavigate } from "react-router-dom"
import { sdk } from "../../../lib/client"
import { ComboForm, fetchCatalog, toComboBody, type ComboFormValues } from "../combo-form"

const empty: ComboFormValues = {
  title: "",
  handle: "",
  description: "",
  thumbnail: "",
  use_case: "",
  activity: "hiking",
  price: 0,
  components: [],
}

const CreateComboPage = () => {
  const navigate = useNavigate()
  const { data, isLoading, isError } = useQuery({
    queryKey: ["combo-catalog"],
    queryFn: fetchCatalog,
  })

  const save = async (values: ComboFormValues) => {
    await sdk.client.fetch("/admin/combos", {
      method: "POST",
      body: toComboBody(values),
    })
    toast.success("Đã tạo combo")
    navigate("/combos")
  }

  return (
    <Container className="p-6">
      <Button variant="transparent" asChild className="mb-4">
        <Link to="/combos">Quay lại</Link>
      </Button>
      {isLoading ? <p>Đang tải sản phẩm...</p> : null}
      {isError ? <p>Không tải được sản phẩm.</p> : null}
      {data ? (
        <ComboForm
          heading="Tạo combo"
          submitLabel="Tạo combo"
          initial={empty}
          products={data}
          onSubmit={save}
        />
      ) : null}
    </Container>
  )
}

export default CreateComboPage
