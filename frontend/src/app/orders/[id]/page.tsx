'use client'

import { useState } from 'react'
import { useOrderHistoryDetail } from '../../../features/order-history/hooks/useOrderHistoryDetail'
import OrderHistoryDetail from '../../../features/order-history/components/OrderHistoryDetail'
import { updateOrderStatus } from '../../../features/order/services/orderApi'

export default function OrderDetailPage({ params }: { params: { id: string } }) {
  const { order, loading, error, retry } = useOrderHistoryDetail(params.id)
  const [isUpdating, setIsUpdating] = useState(false)

  const handleCancel = async () => {
    if (!order) return false
    setIsUpdating(true)
    try {
      await updateOrderStatus(order.id, 'CANCELLED')
      await retry()
      return true
    } catch {
      return false
    } finally {
      setIsUpdating(false)
    }
  }

  if (loading) return <div className="p-8">Đang tải...</div>
  if (error || !order) return <div className="p-8 text-red-600">{error || 'Không tìm thấy đơn hàng.'}</div>
  return (
    <OrderHistoryDetail
      order={order}
      isUpdating={isUpdating}
      onCancel={handleCancel}
    />
  )
}