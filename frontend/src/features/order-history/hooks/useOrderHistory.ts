'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { getOrders } from '../services/orderHistoryApi';
import { Order, OrderHistoryStatusFilter } from '../types';

export function useOrderHistory() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderHistoryStatusFilter>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setOrders(await getOrders());
    } catch {
      setError('Không thể tải lịch sử đơn hàng. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadOrders(); }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesId = !keyword || order.id.toLowerCase().includes(keyword);
      const matchesStatus = statusFilter === 'ALL' || order.status.toUpperCase() === statusFilter;
      return matchesId && matchesStatus;
    });
  }, [orders, searchTerm, statusFilter]);

  return { orders, filteredOrders, searchTerm, setSearchTerm, statusFilter, setStatusFilter, loading, error, retry: loadOrders };
}
