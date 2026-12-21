import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Tag } from "@medusajs/icons"
import { Button, Container, Heading, StatusBadge, Table, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { sdk } from "../../lib/client"
import type { ComboActivity } from "./combo-form"

const vnd = new Intl.NumberFormat("vi-VN")

type ComboRow = {
  id: string
  title: string
  handle: string
  status: string
  price: number
  component_count: number
  available_quantity: number
  activity: ComboActivity
}

const ACTIVITY_LABEL: Record<ComboActivity, string> = {
  hiking: "Đi bộ",
  trekking: "Trekking",
  camping: "Cắm trại",
}

const CombosPage = () => {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["combos"],
    queryFn: () => sdk.client.fetch<{ combos: ComboRow[] }>("/admin/combos"),
  })
  const combos = data?.combos || []

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading>Combo</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Giá cố định, tồn kho tính từ từng món thành phần.
          </Text>
        </div>
        <Button asChild>
          <Link to="/combos/create">Tạo combo</Link>
        </Button>
      </div>
      {isLoading ? <Text className="px-6 py-4">Đang tải...</Text> : null}
      {isError ? <Text className="px-6 py-4">Không tải được danh sách combo.</Text> : null}
      {!isLoading && !isError && combos.length === 0 ? (
        <Text className="px-6 py-4">Chưa có combo.</Text>
      ) : null}
      {combos.length > 0 ? (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Tên</Table.HeaderCell>
              <Table.HeaderCell>Handle</Table.HeaderCell>
              <Table.HeaderCell>Giá</Table.HeaderCell>
              <Table.HeaderCell>Số món</Table.HeaderCell>
              <Table.HeaderCell>Số bộ còn bán</Table.HeaderCell>
              <Table.HeaderCell>Trạng thái</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {combos.map((combo) => (
              <Table.Row key={combo.id}>
                <Table.Cell>
                  <Link to={`/combos/${combo.id}`} className="txt-compact-small-plus">
                    {combo.title}
                  </Link>
                  <Text size="xsmall" className="text-ui-fg-subtle">{ACTIVITY_LABEL[combo.activity]}</Text>
                </Table.Cell>
                <Table.Cell>{combo.handle}</Table.Cell>
                <Table.Cell>{vnd.format(combo.price)} đ</Table.Cell>
                <Table.Cell>{combo.component_count}</Table.Cell>
                <Table.Cell>{combo.available_quantity}</Table.Cell>
                <Table.Cell>
                  <StatusBadge color={combo.status === "published" ? "green" : "grey"}>
                    {combo.status === "published" ? "Đang bán" : combo.status}
                  </StatusBadge>
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      ) : null}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Combo",
  icon: Tag,
  rank: 1,
})

export default CombosPage
