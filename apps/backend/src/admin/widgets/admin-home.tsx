import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { sdk } from "../lib/client"

const HOME_KEY = "peakgear.admin.home"

const SIDEBAR_ORDER = {
  "core:Searchbar": { order: 0 },
  "core:nav:/dashboard": { order: 1 },
  "core:nav:/orders": { order: 2 },
  "core:nav:/returns": { order: 3 },
  "core:nav:/products": { order: 4 },
  "core:nav:/inventory": { order: 5 },
  "core:nav:/customers": { order: 6 },
  "core:nav:/promotions": { order: 7 },
  "core:nav:/price-lists": { order: 8 },
  "core:nav:/combos": { order: 9 },
}

type LayoutWidgets = Record<string, { order?: number } | undefined>

type LayoutConfigurationResponse = {
  personal_configuration?: { configuration?: { widgets?: LayoutWidgets } } | null
  default_configuration?: { configuration?: { widgets?: LayoutWidgets } } | null
}

function adminPath(pathname: string) {
  return pathname.replace(/^\/app(?=\/|$)/, "").replace(/\/$/, "") || "/"
}

const ORDER_LIST_ORDER = {
  "peakgear:order-list-returns": { order: 0 },
  "core:OrderListTable": { order: 1 },
}

function dashboardIsFirst(widgets?: LayoutWidgets) {
  return widgets?.["core:nav:/dashboard"]?.order === 1
}

function returnsWidgetIsFirst(widgets?: LayoutWidgets) {
  return widgets?.["peakgear:order-list-returns"]?.order === 0
}

const AdminHomeWidget = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()

  const { data } = useQuery({
    queryKey: ["peakgear-sidebar-layout"],
    queryFn: () => sdk.admin.layouts.retrieveConfiguration("sidebar"),
  })

  const { data: orderListLayout } = useQuery({
    queryKey: ["peakgear-order-list-layout"],
    queryFn: () => sdk.admin.layouts.retrieveConfiguration("order.list"),
  })

  const { mutate: saveSidebar, isPending, isSuccess } = useMutation({
    mutationFn: () =>
      sdk.admin.layouts.setConfiguration("sidebar", {
        is_default: true,
        configuration: { widgets: SIDEBAR_ORDER },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["peakgear-sidebar-layout"] })
      queryClient.invalidateQueries({ queryKey: ["layouts"] })
    },
  })

  const {
    mutate: saveOrderList,
    isPending: orderListPending,
    isSuccess: orderListSaved,
    isError: orderListFailed,
  } = useMutation({
    mutationFn: () =>
      sdk.admin.layouts.setConfiguration("order.list", {
        is_default: true,
        configuration: { widgets: ORDER_LIST_ORDER },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["peakgear-order-list-layout"] })
      queryClient.invalidateQueries({ queryKey: ["layouts"] })
    },
  })

  useEffect(() => {
    const path = adminPath(location.pathname)
    if (path === "/dashboard") {
      sessionStorage.setItem(HOME_KEY, "1")
      return
    }
    if (sessionStorage.getItem(HOME_KEY)) return
    if (path === "/" || path === "/orders") {
      navigate("/dashboard", { replace: true })
      return
    }
    sessionStorage.setItem(HOME_KEY, "1")
  }, [location.pathname, navigate])

  useEffect(() => {
    const layout = data as LayoutConfigurationResponse | undefined
    if (!layout || isPending || isSuccess) return
    if (layout.personal_configuration) return
    if (dashboardIsFirst(layout.default_configuration?.configuration?.widgets)) return
    saveSidebar()
  }, [data, isPending, isSuccess, saveSidebar])

  useEffect(() => {
    const layout = orderListLayout as LayoutConfigurationResponse | undefined
    if (!layout || orderListPending || orderListSaved || orderListFailed) return
    if (layout.personal_configuration) return
    if (returnsWidgetIsFirst(layout.default_configuration?.configuration?.widgets)) return
    saveOrderList()
  }, [orderListLayout, orderListPending, orderListSaved, orderListFailed, saveOrderList])

  return null
}

export const config = defineWidgetConfig({
  zone: "topbar",
})

export default AdminHomeWidget
