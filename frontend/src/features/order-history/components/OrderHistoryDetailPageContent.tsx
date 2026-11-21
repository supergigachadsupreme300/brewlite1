'use client';

import Link from 'next/link';
import { useOrderHistory } from '../hooks/useOrderHistory';
import OrderHistoryFilters from './OrderHistoryFilters';
import OrderHistoryList from './OrderHistoryList';
import styles from './OrderHistory.module.css';

export default function OrderHistoryPageContent() {
  const { orders, filteredOrders, searchTerm, setSearchTerm, statusFilter, setStatusFilter, loading, error, retry } = useOrderHistory();
  const resetFilters = () => {
    setSearchTerm('');
    setStatusFilter('ALL');
  };

  return (
    <main className={styles.page}>
      <header className={styles.topbar}>
        <span className={styles.brand}>BREWLITE</span>
        <span className={styles.topbarNote}>TÀI KHOẢN KHÁCH HÀNG</span>
      </header>
      <Link href="/" className={styles.backLink}>← Trang chủ</Link>
      <h1 className={styles.heading}>Lịch sử đơn hàng</h1>
      <p className={styles.subheading}>Theo dõi thông tin và trạng thái các đơn hàng bạn đã đặt.</p>

      {!loading && !error && orders.length > 0 && (
        <OrderHistoryFilters searchTerm={searchTerm} onSearchChange={setSearchTerm} statusFilter={statusFilter} onStatusChange={setStatusFilter} onReset={resetFilters} />
      )}

      {loading ? (
        <section className={styles.stateBox} role="status">
          <h2 className={styles.stateTitle}>Đang tải dữ liệu</h2>
          <p className={styles.stateText}>Vui lòng chờ trong giây lát.</p>
        </section>
      ) : error ? (
        <section className={styles.stateBox} role="alert">
          <h2 className={styles.stateTitle}>Không thể tải lịch sử đơn hàng</h2>
          <p className={styles.stateText}>{error}</p>
          <button className={styles.primaryButton} type="button" onClick={() => void retry()}>Thử tải lại</button>
        </section>
      ) : orders.length === 0 ? (
        <section className={styles.stateBox}>
          <h2 className={styles.stateTitle}>Bạn chưa có đơn hàng nào</h2>
          <p className={styles.stateText}>Các đơn hàng đã đặt sẽ được hiển thị tại đây.</p>
          <Link className={styles.secondaryLink} href="/">Tiếp tục mua hàng →</Link>
        </section>
      ) : filteredOrders.length === 0 ? (
        <section className={styles.stateBox} role="status">
          <h2 className={styles.stateTitle}>Không tìm thấy đơn hàng phù hợp</h2>
          <p className={styles.stateText}>Hãy thử thay đổi từ khóa hoặc trạng thái lọc.</p>
          <button className={styles.primaryButton} type="button" onClick={resetFilters}>Xóa bộ lọc</button>
        </section>
      ) : (
        <>
          <div className={styles.sectionHeading}>
            <h2>Danh sách đơn hàng</h2>
            <span className={styles.count}>{filteredOrders.length} đơn hàng</span>
          </div>
          <OrderHistoryList orders={filteredOrders} />
        </>
      )}
    </main>
  );
}
