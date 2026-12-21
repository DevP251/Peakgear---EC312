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
  "core:nav:/products": { order: 3 },
  "core:nav:/inventory": { order: 4 },
  "core:nav:/customers": { order: 5 },
  "core:nav:/promotions": { order: 6 },
  "core:nav:/price-lists": { order: 7 },
  "core:nav:/combos": { order: 8 },
}

type LayoutWidgets = Record<string, { order?: number } | undefined>

type LayoutConfigurationResponse = {
  personal_configuration?: { configuration?: { widgets?: LayoutWidgets } } | null
  default_configuration?: { configuration?: { widgets?: LayoutWidgets } } | null
}

function adminPath(pathname: string) {
  return pathname.replace(/^\/app(?=\/|$)/, "").replace(/\/$/, "") || "/"
}

function dashboardIsFirst(widgets?: LayoutWidgets) {
  return widgets?.["core:nav:/dashboard"]?.order === 1
}

const AdminHomeWidget = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()

  const { data } = useQuery({
    queryKey: ["peakgear-sidebar-layout"],
    queryFn: () => sdk.admin.layouts.retrieveConfiguration("sidebar"),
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

  return null
}

export const config = defineWidgetConfig({
  zone: "topbar",
})

export default AdminHomeWidget
