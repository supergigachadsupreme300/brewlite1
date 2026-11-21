import { Order } from '../types';
import OrderHistoryCard from './OrderHistoryCard';

export default function OrderHistoryList({ orders }: { orders: Order[] }) {
  if (orders.length === 0) return <p role="status">Không tìm thấy đơn hàng phù hợp.</p>;
  return <div style={{ display: 'grid', gap: 12 }}>{orders.map((order) => <OrderHistoryCard key={order.id} order={order} />)}</div>;
}
