'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Order } from '../types';
import { updateOrderStatus } from '../../order/services/orderApi';

const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
const date = (value: string) => new Date(value).toLocaleString('vi-VN');

export default function OrderHistoryCard({ order, onChanged }: { order: Order; onChanged?: () => void }) {
  const [isCancelling, setIsCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const quantity = (order.items || []).reduce((sum, item) => sum + item.quantity, 0);

  const canCancel = order.status === 'PENDING' || order.status === 'PAID' || order.status === 'PAYMENT_FAILED';

  const handleCancel = async () => {
    if (!confirm('Bạn có chắc muốn hủy đơn hàng này?')) return;
    setIsCancelling(true);
    setError(null);
    try {
      await updateOrderStatus(order.id, 'CANCELLED');
      onChanged?.();
    } catch (e: any) {
      setError(e?.message || 'Không thể hủy đơn hàng.');
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <article style={{ border: '1px solid #ddd', borderRadius: 10, padding: 16, display: 'grid', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <strong>Đơn hàng #{order.id}</strong><span>{order.status}</span>
      </div>
      <span>Ngày đặt: {date(order.createdAt)}</span>
      <span>Số lượng sản phẩm: {quantity}</span>
      <strong>Tổng tiền: {money(order.total)}</strong>
      {error && <span style={{ color: '#dc2626', fontSize: 12 }}>{error}</span>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Link href={`/orders/${encodeURIComponent(order.id)}`}>Xem chi tiết</Link>
        {canCancel && (
          <button
            onClick={handleCancel}
            disabled={isCancelling}
            style={{ background: '#fee2e2', color: '#991b1b', border: '1px solid #fecaca', borderRadius: 6, padding: '4px 10px', cursor: isCancelling ? 'not-allowed' : 'pointer' }}
          >
            {isCancelling ? 'Đang hủy...' : 'Hủy đơn'}
          </button>
        )}
      </div>
    </article>
  );
}
