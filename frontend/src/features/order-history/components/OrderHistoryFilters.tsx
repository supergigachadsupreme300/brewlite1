import { ORDER_STATUSES, OrderHistoryStatusFilter } from '../types';
import styles from './OrderHistory.module.css';

const statusLabels: Record<string, string> = {
  PENDING: 'Chờ thanh toán', PAID: 'Đã thanh toán', PREPARING: 'Đang chuẩn bị',
  READY: 'Sẵn sàng nhận', COMPLETED: 'Đã hoàn thành', PAYMENT_FAILED: 'Thanh toán thất bại', CANCELLED: 'Đã hủy',
};

export default function OrderHistoryFilters({
  statusFilter, onStatusChange, onReset,
}: {
  statusFilter: OrderHistoryStatusFilter;
  onStatusChange: (value: OrderHistoryStatusFilter) => void;
  onReset: () => void;
}) {
  return (
    <section aria-label="Lọc đơn hàng" className={styles.filterPanel}>
      <label className={styles.field}>
        TRẠNG THÁI ĐƠN HÀNG
        <select className={styles.select} value={statusFilter} onChange={(event) => onStatusChange(event.target.value as OrderHistoryStatusFilter)}>
          <option value="ALL">Tất cả trạng thái</option>
          {ORDER_STATUSES.map((status) => <option key={status} value={status}>{statusLabels[status] || status}</option>)}
        </select>
      </label>
      <div className={styles.filterActions}>
        <button className={styles.resetButton} type="button" onClick={onReset} disabled={statusFilter === 'ALL'}>
          Xóa bộ lọc
        </button>
      </div>
    </section>
  );
}
