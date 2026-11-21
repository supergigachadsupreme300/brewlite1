import Link from 'next/link';
import { Order } from '../types';

const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
const date = (value: string) => new Date(value).toLocaleString('vi-VN');

export default function OrderHistoryCard({ order }: { order: Order }) {
  const quantity = (order.items || []).reduce((sum, item) => sum + item.quantity, 0);
  return (
    <article style={{ border: '1px solid #ddd', borderRadius: 10, padding: 16, display: 'grid', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <strong>Đơn hàng #{order.id}</strong><span>{order.status}</span>
      </div>
      <span>Ngày đặt: {date(order.createdAt)}</span>
      <span>Số lượng sản phẩm: {quantity}</span>
      <strong>Tổng tiền: {money(order.total)}</strong>
      <div><Link href={`/orders/${encodeURIComponent(order.id)}`}>Xem chi tiết</Link></div>
    </article>
  );
}
