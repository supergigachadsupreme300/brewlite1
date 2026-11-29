'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchOrderHistoryDetail } from '../services/orderHistoryApi';
import { Order } from '../types';

export function useOrderHistoryDetail(orderId: string) {
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrder = useCallback(async () => {
    if (!orderId) {
      setError('Mã đơn hàng không hợp lệ.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setOrder(await fetchOrderHistoryDetail(orderId));
    } catch {
      setOrder(null);
      setError('Không tìm thấy đơn hàng hoặc không thể tải chi tiết.');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => { void loadOrder(); }, [loadOrder]);
  return { order, loading, error, retry: loadOrder };
}
