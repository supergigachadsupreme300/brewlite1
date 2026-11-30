import Link from 'next/link';
import { Order } from '../types';
import styles from './OrderHistory.module.css';

const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
const date = (value: string) => new Date(value).toLocaleString('vi-VN');
const statusLabels: Record<string, string> = {
  PENDING: 'Chờ thanh toán', PAID: 'Đã thanh toán', PREPARING: 'Đang chuẩn bị',
  READY: 'Sẵn sàng nhận', COMPLETED: 'Đã hoàn thành', PAYMENT_FAILED: 'Thanh toán thất bại', CANCELLED: 'Đã hủy',
};

export default function OrderHistoryDetail({
  order,
  isUpdating = false,
  onCancel,
}: {
  order: Order;
  isUpdating?: boolean;
  onCancel?: (nextStatus: 'CANCELLED') => Promise<boolean> | void;
}) {
  const items = order.items || [];
  const quantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const itemsSubtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  return (
    <>
      <Link href="/orders" className={styles.backLink}>← Quay lại lịch sử đơn hàng</Link>
      <h1 className={styles.heading}>Chi tiết đơn hàng</h1>
      <p className={styles.subheading}>Mã đơn hàng: <strong>#{order.id}</strong></p>
      <div className={styles.detailGrid}>
        <section className={styles.panel}>
          <h2>Thông tin đơn hàng</h2>
          <div className={styles.infoRows}>
            <div className={styles.infoRow}><span>Ngày đặt</span><strong>{date(order.createdAt)}</strong></div>
            <div className={styles.infoRow}><span>Trạng thái</span><strong>{statusLabels[order.status] || order.status}</strong></div>
            <div className={styles.infoRow}><span>Tổng số lượng</span><strong>{quantity}</strong></div>
            <div className={styles.infoRow}><span>Tổng tiền</span><strong>{money(order.total)}</strong></div>
          </div>
        </section>
        {(order.customerName || order.customerPhone || order.fulfillmentType || order.tableNumber !== undefined || order.note || order.paymentMethod) && (
          <section className={styles.panel}>
            <h2>Thông tin nhận hàng</h2>
            <div className={styles.infoRows}>
              {order.customerName && <div className={styles.infoRow}><span>Người nhận</span><strong>{order.customerName}</strong></div>}
              {order.customerPhone && <div className={styles.infoRow}><span>Số điện thoại</span><strong>{order.customerPhone}</strong></div>}
              {order.fulfillmentType && <div className={styles.infoRow}><span>Hình thức nhận</span><strong>{order.fulfillmentType}</strong></div>}
              {order.tableNumber !== undefined && <div className={styles.infoRow}><span>Số bàn</span><strong>{order.tableNumber}</strong></div>}
              {order.note && <div className={styles.infoRow}><span>Ghi chú</span><strong>{order.note}</strong></div>}
              {order.paymentMethod && <div className={styles.infoRow}><span>Thanh toán</span><strong>{order.paymentMethod}</strong></div>}
            </div>
          </section>
        )}
      </div>
      {(order.status === 'PENDING' || order.status === 'PAID' || order.status === 'PAYMENT_FAILED') && (
        <section className={styles.panel}>
          <h2>Thao tác</h2>
          <div className={styles.infoRows}>
            {(order.status === 'PENDING' || order.status === 'PAYMENT_FAILED') && (
              <a href={`/payment?orderId=${order.id}`} className={styles.primaryButton}>Thanh toán đơn hàng</a>
            )}
            <button
              className={styles.secondaryButton}
              type="button"
              disabled={isUpdating}
              onClick={() => onCancel?.('CANCELLED')}
            >
              {isUpdating ? 'Đang hủy...' : 'Hủy đơn hàng'}
            </button>
          </div>
        </section>
      )}
      <section className={styles.panel}>
        <h2>Sản phẩm trong đơn hàng</h2>
        {items.length === 0 ? <p className={styles.stateText}>Không có thông tin sản phẩm trong dữ liệu đơn hàng.</p> : (
          <div className={styles.itemList}>
            {items.map((item) => (
              <div key={item.id} className={styles.item}>
                <div className={styles.itemMain}>
                  {item.productImage && (
                    <img
                      className={styles.productImage}
                      src={item.productImage}
                      alt={item.productName || `Sản phẩm ${item.productId}`}
                      loading="lazy"
                      onError={(event) => { event.currentTarget.style.display = 'none'; }}
                    />
                  )}
                  <div>
                    <span className={styles.itemName}>{item.productName || `Sản phẩm ${item.productId}`}</span>
                    <span className={styles.itemMeta}>{item.size ? `Size ${item.size} · ` : ''}{money(item.unitPrice)} × {item.quantity}</span>
                  </div>
                </div>
                <span className={styles.itemPrice}>{money(item.lineTotal)}</span>
              </div>
            ))}
          </div>
        )}
        <div className={styles.summaryRows}>
          <div className={styles.summaryRow}><span>Tạm tính sản phẩm</span><span>{money(itemsSubtotal)}</span></div>
          <div className={styles.totalRow}><span>Tổng thanh toán</span><span>{money(order.total)}</span></div>
        </div>
      </section>
    </>
  );
}
