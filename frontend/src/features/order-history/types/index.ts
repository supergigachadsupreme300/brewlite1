/** Order History read models. Fields from the domain diagram are required;
 * presentation fields are optional because the Order module may not provide them yet. */
export type OrderStatus =
  | 'PENDING'
  | 'PAID'
  | 'PREPARING'
  | 'READY'
  | 'COMPLETED'
  | 'PAYMENT_FAILED'
  | 'CANCELLED';

export const ORDER_STATUSES: OrderStatus[] = [
  'PENDING', 'PAID', 'PREPARING', 'READY', 'COMPLETED', 'PAYMENT_FAILED', 'CANCELLED',
];

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  productName?: string;
  productImage?: string;
  size?: string;
}

export interface Order {
  id: string;
  userId: string;
  status: OrderStatus | string;
  total: number;
  createdAt: string;
  updatedAt: string;
  items?: OrderItem[];
  // Optional fields are displayed only when supplied by the Order API/mock.
  customerName?: string;
  customerPhone?: string;
  fulfillmentType?: string;
  tableNumber?: string | number;
  note?: string;
  paymentMethod?: string;
}

export type OrderHistoryStatusFilter = 'ALL' | OrderStatus;
