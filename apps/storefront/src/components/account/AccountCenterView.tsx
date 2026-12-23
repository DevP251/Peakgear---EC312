'use client'

import React, { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { storeApi } from '@/lib/api'
import { SepayPaymentPanel } from '@/components/checkout/SepayPaymentPanel'
import { OrderReturnPanel } from './OrderReturnPanel'
import type { Order } from '@/types/storefront'
import { PasswordInput, evaluatePasswordStrength } from './PasswordInput'
import {
  OrderStatusBadge,
  PaymentStateBadge,
  OrderItemsBreakdown,
  formatPaymentMethodLabel,
  formatVnd,
} from './OrderBreakdownView'

type AccountTab = 'profile' | 'orders' | 'security'

interface AccountCenterViewProps {
  initialTab?: AccountTab
}

export function AccountCenterView({ initialTab = 'profile' }: AccountCenterViewProps) {
  const router = useRouter()
  const { session, isLoading, updateProfile, changePassword, logout } = useAuth()

  const [activeTab, setActiveTab] = useState<AccountTab>(initialTab)
  const [orders, setOrders] = useState<Order[]>([])
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null)
  const [loadingOrders, setLoadingOrders] = useState(false)
  const [cancelingOrderId, setCancelingOrderId] = useState<string | null>(null)
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null)
  const [cancelError, setCancelError] = useState<{ id: string; text: string } | null>(null)
  const [refundBankName, setRefundBankName] = useState('')
  const [refundAccountNumber, setRefundAccountNumber] = useState('')
  const [refundAccountName, setRefundAccountName] = useState('')
  const [payNonce, setPayNonce] = useState(0)

  // Profile form state
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [province, setProvince] = useState('Thành phố Hồ Chí Minh')
  const [district, setDistrict] = useState('')
  const [ward, setWard] = useState('')
  const [address, setAddress] = useState('')
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [savingProfile, setSavingProfile] = useState(false)

  // Security password form state (local ephemeral only)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [pwMsg, setPwMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [savingPw, setSavingPw] = useState(false)

  useEffect(() => {
    setActiveTab(initialTab)
  }, [initialTab])

  useEffect(() => {
    if (!isLoading && !session) {
      router.replace('/account/login?returnTo=/account')
    }
  }, [isLoading, session, router])

  useEffect(() => {
    if (!session) return
    setFullName(session.fullName || '')
    setPhone(session.phone || '')
    if (session.defaultAddress) {
      setProvince(session.defaultAddress.province || 'Thành phố Hồ Chí Minh')
      setDistrict(session.defaultAddress.district || '')
      setWard(session.defaultAddress.ward || '')
      setAddress(session.defaultAddress.address || '')
    }
  }, [session])

  const loadOrders = useCallback(async (silent?: boolean) => {
    if (!session) return
    if (silent !== true) setLoadingOrders(true)
    try {
      const list = await storeApi.getCustomerOrders(session)
      setOrders(list)
      setExpandedOrderId((current) => current ?? list[0]?.id ?? null)
    } finally {
      if (silent !== true) setLoadingOrders(false)
    }
  }, [session])

  useEffect(() => {
    if (session?.role === 'customer') {
      loadOrders()
    }
  }, [session, loadOrders])

  const cancelTarget = orders.find((order) => order.id === cancelTargetId) || null
  const cancelNeedsRefund =
    cancelTarget?.payment_method === 'bank_transfer' && cancelTarget.payment_status === 'paid'

  const handleCancelOrder = async (orderId: string) => {
    const needsRefund = cancelNeedsRefund
    if (
      needsRefund &&
      (!refundBankName.trim() || !refundAccountNumber.trim() || !refundAccountName.trim())
    ) {
      setCancelError({
        id: orderId,
        text: 'Nhập ngân hàng, số tài khoản và tên chủ tài khoản để hoàn tiền.',
      })
      return
    }

    setCancelTargetId(null)
    setCancelingOrderId(orderId)
    setCancelError(null)
    try {
      await storeApi.cancelCustomerOrder(
        orderId,
        needsRefund
          ? {
              refund_bank_name: refundBankName.trim(),
              refund_account_number: refundAccountNumber.trim(),
              refund_account_name: refundAccountName.trim(),
            }
          : undefined
      )
      setRefundBankName('')
      setRefundAccountNumber('')
      setRefundAccountName('')
      await loadOrders()
    } catch (err) {
      setCancelError({
        id: orderId,
        text: err instanceof Error ? err.message : 'Không hủy được đơn.',
      })
    } finally {
      setCancelingOrderId(null)
    }
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingProfile(true)
    setProfileMsg(null)
    try {
      await updateProfile({
        fullName,
        phone,
        defaultAddress: {
          province,
          district,
          ward,
          address,
        },
      })
      setProfileMsg({ type: 'success', text: 'Đã lưu cập nhật hồ sơ cá nhân và địa chỉ giao hàng mặc định.' })
    } catch (err) {
      setProfileMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể cập nhật thông tin.',
      })
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPwMsg(null)
    const strength = evaluatePasswordStrength(newPassword)
    if (!currentPassword) {
      setPwMsg({ type: 'error', text: 'Vui lòng nhập mật khẩu hiện tại.' })
      return
    }
    if (!strength.isValid) {
      setPwMsg({ type: 'error', text: 'Mật khẩu mới cần tối thiểu 8 ký tự gồm cả chữ cái và chữ số.' })
      return
    }
    if (newPassword !== confirmNewPassword) {
      setPwMsg({ type: 'error', text: 'Mật khẩu xác nhận không khớp.' })
      return
    }

    setSavingPw(true)
    try {
      await changePassword(currentPassword, newPassword)
      // Wipe passwords immediately from local state
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
      setPwMsg({ type: 'success', text: 'Đổi mật khẩu thành công. Phiên hiện tại vẫn được bảo toàn an toàn.' })
    } catch (err) {
      setPwMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Đổi mật khẩu thất bại.',
      })
    } finally {
      setSavingPw(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    router.push('/')
  }

  if (isLoading || !session || session.role !== 'customer') {
    return (
      <div className="py-20 text-center text-xs text-[#64748B]">
        Đang xác thực phiên tài khoản khách hàng...
      </div>
    )
  }

  return (
    <div className="bg-[#F8FAFC] py-8 lg:py-12 min-h-screen">
      <div className="pg-container">
        {/* Breadcrumb */}
        <nav aria-label="Đường dẫn" className="flex items-center gap-2 text-xs text-[#64748B] mb-6">
          <Link href="/" className="hover:text-[#111827]">Trang chủ</Link>
          <span>/</span>
          <span className="font-semibold text-[#111827]">Trung tâm tài khoản</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT SIDEBAR */}
          <aside className="lg:col-span-3">
            <div className="bg-white border border-[#CBD5E1] rounded-3xl p-6 shadow-xs sticky top-24">
              <div className="pb-5 mb-5 border-b border-[#CBD5E1]">
                <div className="size-12 rounded-2xl bg-[#111827] text-[#FACC15] font-black text-lg flex items-center justify-center mb-3">
                  {session.fullName.charAt(0).toUpperCase()}
                </div>
                <h1 className="text-base font-extrabold text-[#111827] truncate">{session.fullName}</h1>
                <p className="text-xs text-[#64748B] truncate mt-0.5">{session.email}</p>
                <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full bg-[#16A34A]/10 text-[#16A34A] text-[10px] font-bold uppercase tracking-wider">
                  Thành viên PeakGear
                </span>
              </div>

              <nav className="space-y-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-semibold transition-colors ${
                    activeTab === 'profile'
                      ? 'bg-[#111827] text-white'
                      : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#111827]'
                  }`}
                >
                  <span>Hồ sơ &amp; Sổ địa chỉ</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-semibold transition-colors ${
                    activeTab === 'orders'
                      ? 'bg-[#111827] text-white'
                      : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#111827]'
                  }`}
                >
                  <span>Lịch sử đơn hàng</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                      activeTab === 'orders' ? 'bg-[#F97316] text-white' : 'bg-slate-100 text-[#111827]'
                    }`}
                  >
                    {orders.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('security')}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-semibold transition-colors ${
                    activeTab === 'security'
                      ? 'bg-[#111827] text-white'
                      : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#111827]'
                  }`}
                >
                  <span>Đổi mật khẩu an toàn</span>
                </button>
              </nav>

              <div className="pt-5 mt-5 border-t border-[#CBD5E1]">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full py-2.5 px-3.5 rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#DC2626] hover:bg-red-50 transition-colors"
                >
                  Đăng xuất tài khoản
                </button>
              </div>
            </div>
          </aside>

          {/* MAIN CONTENT */}
          <div className="lg:col-span-9">
            {/* TAB 1: PROFILE & ADDRESS */}
            {activeTab === 'profile' && (
              <div className="bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-8 shadow-xs">
                <div className="pb-4 mb-6 border-b border-[#CBD5E1]">
                  <h2 className="text-xl font-black text-[#111827]">Hồ Sơ Cá Nhân &amp; Sổ Địa Chỉ</h2>
                  <p className="text-xs text-[#64748B] mt-1">
                    Thông tin này sẽ được tự động điền vào Bước 1 khi quý khách tiến hành đặt hàng tại trang Thanh toán.
                  </p>
                </div>

                {profileMsg && (
                  <div
                    className={`mb-6 p-3.5 rounded-xl text-xs font-semibold border ${
                      profileMsg.type === 'success'
                        ? 'bg-[#16A34A]/10 border-[#16A34A]/30 text-[#16A34A]'
                        : 'bg-red-50 border-[#DC2626]/30 text-[#DC2626]'
                    }`}
                  >
                    {profileMsg.text}
                  </div>
                )}

                <form onSubmit={handleSaveProfile} className="space-y-5 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-semibold text-[#111827] mb-1.5">Email đăng nhập</label>
                      <input
                        type="email"
                        value={session.email}
                        disabled
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-slate-100 text-[#64748B] cursor-not-allowed"
                      />
                    </div>
                    <div>
                      <label htmlFor="profFullName" className="block font-semibold text-[#111827] mb-1.5">
                        Họ và tên người nhận <span className="text-[#DC2626]">*</span>
                      </label>
                      <input
                        id="profFullName"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827] focus:bg-white focus:outline-hidden focus:border-[#111827]"
                      />
                    </div>
                    <div>
                      <label htmlFor="profPhone" className="block font-semibold text-[#111827] mb-1.5">
                        Số điện thoại (VN) <span className="text-[#DC2626]">*</span>
                      </label>
                      <input
                        id="profPhone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827] tabular-nums focus:bg-white focus:outline-hidden focus:border-[#111827]"
                      />
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#CBD5E1]">
                    <h3 className="text-sm font-bold text-[#111827] mb-4">Địa chỉ giao hàng mặc định</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                      <div>
                        <label className="block font-semibold text-[#111827] mb-1.5">Tỉnh / Thành phố</label>
                        <select
                          value={province}
                          onChange={(e) => setProvince(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827] focus:outline-hidden focus:border-[#111827]"
                        >
                          <option value="Thành phố Hồ Chí Minh">Thành phố Hồ Chí Minh</option>
                          <option value="Thành phố Hà Nội">Thành phố Hà Nội</option>
                          <option value="Thành phố Đà Nẵng">Thành phố Đà Nẵng</option>
                          <option value="Tỉnh Lâm Đồng">Tỉnh Lâm Đồng</option>
                          <option value="Tỉnh Bình Dương">Tỉnh Bình Dương</option>
                          <option value="Tỉnh Khánh Hòa">Tỉnh Khánh Hòa</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-[#111827] mb-1.5">Quận / Huyện / TP</label>
                        <input
                          type="text"
                          value={district}
                          onChange={(e) => setDistrict(e.target.value)}
                          placeholder="Thành phố Thủ Đức"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827] focus:bg-white focus:outline-hidden focus:border-[#111827]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#111827] mb-1.5">Phường / Xã</label>
                        <input
                          type="text"
                          value={ward}
                          onChange={(e) => setWard(e.target.value)}
                          placeholder="Phường Linh Trung"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827] focus:bg-white focus:outline-hidden focus:border-[#111827]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold text-[#111827] mb-1.5">Số nhà, tên đường cụ thể</label>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Khu phố 6, Đường Hàn Thuyên"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827] focus:bg-white focus:outline-hidden focus:border-[#111827]"
                      />
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="px-6 py-3 rounded-xl bg-[#F97316] text-white font-bold text-xs hover:bg-[#ea580c] transition-colors disabled:opacity-50"
                    >
                      {savingProfile ? 'Đang lưu...' : 'Lưu thông tin hồ sơ'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* TAB 2: ORDER HISTORY */}
            {activeTab === 'orders' && (
              <div className="space-y-5">
                <div className="bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-8 shadow-xs flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-black text-[#111827]">Lịch Sử Đơn Hàng Đã Đặt</h2>
                    <p className="text-xs text-[#64748B] mt-1">
                      Trạng thái đơn hàng được đồng bộ trực tiếp từ Trung tâm điều phối vận hành PeakGear.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadOrders()}
                    className="px-4 py-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-xs font-semibold text-[#111827] hover:bg-slate-100"
                  >
                    Làm mới trạng thái
                  </button>
                </div>

                {loadingOrders ? (
                  <div className="bg-white border border-[#CBD5E1] rounded-3xl p-12 text-center text-xs text-[#64748B]">
                    Đang tải lịch sử đơn hàng...
                  </div>
                ) : orders.length === 0 ? (
                  <div className="bg-white border border-[#CBD5E1] rounded-3xl p-12 text-center">
                    <p className="text-base font-bold text-[#111827] mb-2">Bạn chưa có đơn hàng nào</p>
                    <p className="text-xs text-[#64748B] mb-6">
                      Khám phá 400+ trang bị trekking, hiking &amp; camping hoặc chọn gói Smart Bundle tiết kiệm đến 20%.
                    </p>
                    <Link
                      href="/collections/all"
                      className="inline-flex items-center px-6 py-3 rounded-xl bg-[#F97316] text-white text-xs font-bold hover:bg-[#ea580c]"
                    >
                      Bắt đầu mua sắm
                    </Link>
                  </div>
                ) : (
                  orders.map((order) => {
                    const isExpanded = expandedOrderId === order.id
                    return (
                      <div
                        key={order.id}
                        className="bg-white border border-[#CBD5E1] rounded-3xl overflow-hidden shadow-xs"
                      >
                        {/* Order Summary Row */}
                        <div className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 bg-[#F8FAFC] border-b border-[#CBD5E1]">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span className="font-mono text-sm font-black text-[#111827]">{order.id}</span>
                              <OrderStatusBadge status={order.status} />
                              <PaymentStateBadge
                                method={order.payment_method}
                                paymentStatus={order.payment_status}
                              />
                            </div>
                            <p className="text-xs text-[#64748B] tabular-nums">
                              Đặt ngày {new Date(order.createdAt).toLocaleString('vi-VN')} •{' '}
                              {formatPaymentMethodLabel(order.payment_method)}
                            </p>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <span className="block text-[11px] text-[#64748B]">Tổng thanh toán</span>
                              <span className="text-base font-black text-[#F97316] tabular-nums">
                                {formatVnd(order.total)}
                              </span>
                            </div>

                            {order.status === 'pending' ? (
                              <button
                                type="button"
                                onClick={() => setCancelTargetId(order.id)}
                                disabled={cancelingOrderId === order.id}
                                className="px-3.5 py-2 rounded-xl border border-[#DC2626]/40 bg-white text-xs font-bold text-[#DC2626] hover:bg-red-50 disabled:opacity-50"
                              >
                                {cancelingOrderId === order.id ? 'Đang hủy...' : 'Hủy đơn'}
                              </button>
                            ) : null}

                            {canReopenPayment(order) ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setExpandedOrderId(order.id)
                                  setPayNonce((current) => current + 1)
                                }}
                                className="px-3.5 py-2 rounded-xl bg-[#F97316] text-white text-xs font-bold hover:bg-[#ea580c]"
                              >
                                Thanh toán
                              </button>
                            ) : null}

                            <button
                              type="button"
                              onClick={() => {
                                if (isExpanded) {
                                  setExpandedOrderId(null)
                                  return
                                }
                                setExpandedOrderId(order.id)
                                setPayNonce((current) => current + 1)
                              }}
                              className="px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-white text-xs font-bold text-[#111827] hover:bg-slate-50"
                            >
                              {isExpanded ? 'Thu gọn' : 'Chi tiết'}
                            </button>
                          </div>
                        </div>

                        {cancelError?.id === order.id ? (
                          <p className="px-5 sm:px-6 py-3 text-xs font-semibold text-[#DC2626] bg-red-50">
                            {cancelError.text}
                          </p>
                        ) : null}

                        {/* Expanded Order Detail */}
                        {isExpanded && (
                          <div className="p-5 sm:p-6 space-y-5">
                            {canReopenPayment(order) ? (
                              <SepayPaymentPanel
                                key={`${order.id}-${payNonce}`}
                                orderId={order.id}
                                method={order.payment_method}
                                onPaid={() => {
                                  void loadOrders()
                                }}
                                onExpired={() => {
                                  void loadOrders()
                                }}
                              />
                            ) : null}

                            {(order.tracking || []).length > 0 ? (
                              <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-3 text-xs">
                                <p className="font-bold text-[#111827]">Vận đơn</p>
                                {(order.tracking || []).map((row, index) => (
                                  <div key={`${row.trackingNumber}-${index}`} className="space-y-1">
                                    {row.trackingNumber ? (
                                      <p className="font-semibold text-[#111827] font-mono">{row.trackingNumber}</p>
                                    ) : null}
                                    {row.shippedAt ? (
                                      <p className="text-[#64748B]">
                                        Gửi ngày {new Date(row.shippedAt).toLocaleString('vi-VN')}
                                      </p>
                                    ) : null}
                                    {row.deliveredAt ? (
                                      <p className="text-[#64748B]">
                                        Giao ngày {new Date(row.deliveredAt).toLocaleString('vi-VN')}
                                      </p>
                                    ) : null}
                                    {row.trackingUrl ? (
                                      <a
                                        href={row.trackingUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex font-bold text-[#F97316] hover:text-[#ea580c]"
                                      >
                                        Theo dõi vận đơn
                                      </a>
                                    ) : null}
                                  </div>
                                ))}
                              </div>
                            ) : null}

                            <OrderItemsBreakdown order={order} />

                            <OrderReturnPanel
                              order={order}
                              onRequested={() => {
                                void loadOrders(true)
                              }}
                            />

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-[#CBD5E1] text-xs">
                              <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-1">
                                <p className="font-bold text-[#111827] mb-1">Địa chỉ nhận hàng &amp; Vận chuyển</p>
                                <p className="font-semibold text-[#111827]">
                                  {order.shipping_address.first_name} • {order.shipping_address.phone}
                                </p>
                                <p className="text-[#64748B]">
                                  {order.shipping_address.address_1}, {order.shipping_address.province},{' '}
                                  {order.shipping_address.city}
                                </p>
                                <p className="text-[#16A34A] font-medium pt-1">
                                  Phương thức: {order.shipping_method.name}
                                </p>
                                {order.vatInvoice && (
                                  <p className="text-[#111827] pt-1 border-t border-[#CBD5E1]/60 mt-2">
                                    <strong>Hóa đơn VAT:</strong> {order.vatInvoice.companyName} (MST:{' '}
                                    <span className="font-mono">{order.vatInvoice.taxId}</span>)
                                  </p>
                                )}
                              </div>

                              <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-2">
                                <div className="flex justify-between text-[#64748B]">
                                  <span>Tạm tính hàng hóa</span>
                                  <span className="font-semibold text-[#111827] tabular-nums">
                                    {formatVnd(order.subtotal)}
                                  </span>
                                </div>
                                {order.discount_total > 0 && (
                                  <div className="flex justify-between text-[#16A34A] font-semibold">
                                    <span>Chiết khấu Smart Bundle</span>
                                    <span className="tabular-nums">-{formatVnd(order.discount_total)}</span>
                                  </div>
                                )}
                                <div className="flex justify-between text-[#64748B]">
                                  <span>Phí vận chuyển</span>
                                  <span className="font-semibold text-[#111827] tabular-nums">
                                    {order.shipping_total === 0 ? 'Miễn phí' : formatVnd(order.shipping_total)}
                                  </span>
                                </div>
                                <div className="pt-2 border-t border-[#CBD5E1] flex justify-between items-baseline">
                                  <span className="font-bold text-[#111827]">Tổng cộng (đã gồm VAT 8%)</span>
                                  <span className="text-lg font-black text-[#111827] tabular-nums">
                                    {formatVnd(order.total)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })
                )}
              </div>
            )}

            {/* TAB 3: CHANGE PASSWORD */}
            {activeTab === 'security' && (
              <div className="bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-8 shadow-xs max-w-xl">
                <div className="pb-4 mb-6 border-b border-[#CBD5E1]">
                  <h2 className="text-xl font-black text-[#111827]">Đổi Mật Khẩu An Toàn</h2>
                  <p className="text-xs text-[#64748B] mt-1">
                    Mật khẩu chỉ được kiểm chứng một chiều và tuyệt đối không lưu trữ trong bộ nhớ trình duyệt.
                  </p>
                </div>

                {pwMsg && (
                  <div
                    className={`mb-5 p-3.5 rounded-xl text-xs font-semibold border ${
                      pwMsg.type === 'success'
                        ? 'bg-[#16A34A]/10 border-[#16A34A]/30 text-[#16A34A]'
                        : 'bg-red-50 border-[#DC2626]/30 text-[#DC2626]'
                    }`}
                  >
                    {pwMsg.text}
                  </div>
                )}

                <form onSubmit={handleChangePassword} className="space-y-4">
                  <PasswordInput
                    id="accCurrentPw"
                    label="Mật khẩu hiện tại"
                    value={currentPassword}
                    onChange={setCurrentPassword}
                    autoComplete="current-password"
                  />

                  <PasswordInput
                    id="accNewPw"
                    label="Mật khẩu mới"
                    value={newPassword}
                    onChange={setNewPassword}
                    autoComplete="new-password"
                    showStrength
                  />

                  <PasswordInput
                    id="accConfirmNewPw"
                    label="Xác nhận mật khẩu mới"
                    value={confirmNewPassword}
                    onChange={setConfirmNewPassword}
                    autoComplete="new-password"
                  />

                  <button
                    type="submit"
                    disabled={savingPw}
                    className="px-6 py-3 rounded-xl bg-[#111827] text-white font-bold text-xs hover:bg-[#F97316] transition-colors disabled:opacity-50"
                  >
                    {savingPw ? 'Đang cập nhật...' : 'Cập nhật mật khẩu mới'}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
      {cancelTargetId ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="cancel-order-title">
          <button
            type="button"
            className="fixed inset-0 bg-[#111827]/60"
            aria-label="Đóng"
            onClick={() => setCancelTargetId(null)}
          />
          <div className="relative w-full max-w-md bg-white border border-[#CBD5E1] rounded-3xl p-6 shadow-2xl">
            <h2 id="cancel-order-title" className="text-base font-black text-[#111827]">
              Hủy đơn này?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#64748B]">
              Chỉ hủy được khi đơn còn <strong className="text-[#111827]">Chờ xác nhận</strong>. Đơn đã có vận đơn hoặc đã sang bước sau sẽ không hủy được.
            </p>
            {cancelNeedsRefund ? (
              <div className="mt-4 space-y-3">
                <p className="text-xs leading-relaxed text-[#64748B]">
                  Đơn đã thanh toán. Nhập tài khoản nhận hoàn cả tổng đơn, gồm phí giao.
                </p>
                <label className="block text-xs font-bold text-[#111827]">
                  Ngân hàng
                  <input
                    value={refundBankName}
                    onChange={(event) => setRefundBankName(event.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs font-medium"
                  />
                </label>
                <label className="block text-xs font-bold text-[#111827]">
                  Số tài khoản
                  <input
                    value={refundAccountNumber}
                    onChange={(event) => setRefundAccountNumber(event.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs font-medium"
                  />
                </label>
                <label className="block text-xs font-bold text-[#111827]">
                  Tên chủ tài khoản
                  <input
                    value={refundAccountName}
                    onChange={(event) => setRefundAccountName(event.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs font-medium"
                  />
                </label>
                {cancelError?.id === cancelTargetId ? (
                  <p className="text-xs font-semibold text-[#DC2626]">{cancelError.text}</p>
                ) : null}
              </div>
            ) : null}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelTargetId(null)}
                className="px-4 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-xs font-bold text-[#111827] hover:bg-[#F8FAFC]"
              >
                Giữ đơn
              </button>
              <button
                type="button"
                onClick={() => handleCancelOrder(cancelTargetId)}
                className="px-4 py-2.5 rounded-xl bg-[#DC2626] text-white text-xs font-bold hover:bg-[#b91c1c]"
              >
                Xác nhận hủy
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function canReopenPayment(order: Order) {
  return (
    order.status !== 'cancelled' &&
    order.payment_method === 'bank_transfer' &&
    order.payment_status === 'unpaid'
  )
}
