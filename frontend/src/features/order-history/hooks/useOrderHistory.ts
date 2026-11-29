'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchOrderHistory } from '../services/orderHistoryApi';
import { Order, OrderHistoryStatusFilter } from '../types';

export function useOrderHistory() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<OrderHistoryStatusFilter>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setOrders(await fetchOrderHistory());
    } catch {
      setError('Không thể tải lịch sử đơn hàng. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadOrders(); }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesId = !kw || order.id.toLowerCase().includes(kw);
      const matchesStatus = status === 'ALL' || order.status.toUpperCase() === status;
      return matchesId && matchesStatus;
    });
  }, [orders, keyword, status]);

  return { orders, filteredOrders, keyword, setKeyword, status, setStatus, isLoading: loading, error, reload: loadOrders };
}
