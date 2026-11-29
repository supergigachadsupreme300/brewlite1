
'use client'

import { useState, useRef, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import { useCartStore } from '@/features/cart/stores/cartStore'
import type {
  PaymentMethod,
  PaymentPayload,
  PaymentResult,
} from '@/features/payment'

export default function PaymentPage() {
  const searchParams = useSearchParams()
  const [orderId, setOrderId] = useState(searchParams.get('orderId') || '')
  const [orderMethod, setOrderMethod] = useState<PaymentMethod | null>(null)
  // method selection removed; use order's stored method
  const [loadingOrder, setLoadingOrder] = useState(false)
  const [result, setResult] = useState<PaymentResult | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const idempotencyKeyRef = useRef<string>(crypto.randomUUID())

  // Fetch the order to display its stored payment method (no re-selection).
  useEffect(() => {
    idempotencyKeyRef.current = crypto.randomUUID()
    if (!orderId.trim()) {
      setOrderMethod(null)
      return
    }
    setLoadingOrder(true)
    fetch(`http://localhost:8000/orders/${encodeURIComponent(orderId.trim())}`, {
      headers: {
        ...(typeof window !== 'undefined' && localStorage.getItem('brewlite_token')
          ? { Authorization: `Bearer ${localStorage.getItem('brewlite_token')}` }
          : {}),
      },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.paymentMethod) setOrderMethod(data.paymentMethod as PaymentMethod)
        else setOrderMethod(null)
      })
      .catch(() => setOrderMethod(null))
      .finally(() => setLoadingOrder(false))
  }, [orderId])

  // Reuse one idempotency key per order so retries don't create duplicate payments.
  const getIdempotencyKey = () => {
    if (!idempotencyKeyRef.current) idempotencyKeyRef.current = crypto.randomUUID()
    return idempotencyKeyRef.current
  }

  async function handlePayment() {
    if (!orderId.trim()) {
      setError('Vui lòng nhập Order ID.')
      setResult(null)
      return
    }

    setLoading(true)
    setError('')
    setResult(null)

    const token = typeof window !== 'undefined' ? localStorage.getItem('brewlite_token') : null
    const payload: PaymentPayload = {
      orderId: orderId.trim(),
      method: (orderMethod || 'WALLET') as PaymentMethod,
      idempotencyKey: getIdempotencyKey(),
    }

    try {
      const response = await fetch('http://localhost:8000/payments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Không thể xử lý thanh toán.')
      }

      const res = data as PaymentResult
      setResult(res)
      // Clear cart only after successful payment (US-05).
      if (res.paymentStatus === 'SUCCESS') {
        try {
          useCartStore.getState().clearCart()
          useCartStore.persist.clearStorage()
        } catch {
          // ignore
        }
      } else {
        // Allow retry with a new attempt after a failure.
        idempotencyKeyRef.current = crypto.randomUUID()
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể kết nối đến backend.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10 text-gray-900">
      <div className="mx-auto max-w-lg rounded-xl bg-white p-6 shadow-md">
        <h1 className="mb-2 text-2xl font-bold">Thanh toán đơn hàng</h1>
        <p className="mb-6 text-sm text-gray-500">
          Chọn phương thức thanh toán để tiếp tục.
        </p>

        <label className="mb-2 block text-sm font-medium">
          Order ID
        </label>
        <input
          value={orderId}
          onChange={(e) => setOrderId(e.target.value)}
          placeholder="Nhập mã đơn hàng"
          className="mb-5 w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500"
        />

        <p className="mb-3 text-sm font-medium">Phương thức thanh toán</p>

        <div className="mb-6 rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-sm">
          {loadingOrder
            ? 'Đang tải phương thức thanh toán của đơn...'
            : orderMethod
              ? `Phương thức đã chọn trong đơn: ${orderMethod === 'WALLET' ? 'Ví điện tử' : orderMethod === 'CARD' ? 'Thẻ' : orderMethod}`
              : 'Đơn hàng chưa có phương thức thanh toán (mặc định Ví điện tử).'}
        </div>

        <button
          type="button"
          onClick={handlePayment}
          disabled={loading}
          className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? 'Đang xử lý...' : 'Thanh toán'}
        </button>

        {error && (
          <div className="mt-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
            <p className="font-semibold">Thanh toán chưa thành công</p>
            <p className="mt-1">{error}</p>
            <button
              type="button"
              onClick={handlePayment}
              disabled={loading}
              className="mt-3 font-semibold underline"
            >
              Thử lại
            </button>
          </div>
        )}

        {result && (
          <div
            className={`mt-5 rounded-lg p-4 ${
              result.paymentStatus === 'SUCCESS'
                ? 'bg-green-50 text-green-800'
                : 'bg-red-50 text-red-800'
            }`}
          >
            <h2 className="font-bold">
              {result.paymentStatus === 'SUCCESS'
                ? 'Thanh toán thành công'
                : 'Thanh toán thất bại'}
            </h2>
            <p className="mt-2">{result.message}</p>
            <div className="mt-3 space-y-1 text-sm">
              <p>Mã thanh toán: {result.paymentId}</p>
              <p>Mã đơn hàng: {result.orderId}</p>
              <p>
                Số tiền: {result.amount.toLocaleString('vi-VN')} VND
              </p>
              <p>
                Phương thức:{' '}
                {result.method === 'WALLET' ? 'Ví điện tử' : 'Thẻ'}
              </p>
              <p>Trạng thái thanh toán: {result.paymentStatus}</p>
              <p>Trạng thái đơn hàng: {result.orderStatus}</p>
            </div>

            {result.paymentStatus === 'FAILED' && (
              <button
                type="button"
                onClick={handlePayment}
                disabled={loading}
                className="mt-3 font-semibold underline"
              >
                Thanh toán lại
              </button>
            )}
          </div>
        )}
      </div>
    </main>
  )
}
