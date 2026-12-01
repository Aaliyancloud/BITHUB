export interface BusinessSettings {
  id: number;
  business_name: string;
  tagline: string;
  location_short: string;
  full_address: string;
  contact_number: string;
  whatsapp_number: string;
  opening_time: string;
  closing_time: string;
  closing_time_provisional: boolean;
  weekly_off: string;
  currency: string;
  ordering_model: string;
  tax_enabled: boolean;
  tax_rate: number;
  service_charge_enabled: boolean;
  service_charge_rate: number;
  easypaisa_enabled: boolean;
  easypaisa_account_title: string;
  easypaisa_account_number: string;
  jazzcash_enabled: boolean;
  jazzcash_account_title: string;
  jazzcash_account_number: string;
  cash_enabled: boolean;
  payment_integration_status: string;
  updated_at: string;
}

export interface CafeStatus {
  isOpen: boolean;
  currentPktTime: string;
  note: string;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  sort_order: number;
  is_active?: boolean;
}

export interface ProductVariant {
  id: number;
  product_id: number;
  name: string;
  price: number;
  cost_price?: number | null;
  is_available: boolean;
  sort_order: number;
}

export interface ProductAddon {
  id: number;
  product_id: number | null;
  category_id: number | null;
  name: string;
  price: number;
  is_available: boolean;
  sort_order: number;
}

export interface Product {
  id: number;
  category_id: number;
  name: string;
  description: string | null;
  image_url: string | null;
  image_status: 'supplied' | 'awaiting_owner';
  base_price: number | null;
  cost_price?: number | null;
  is_available: boolean;
  needs_clarification: boolean;
  clarification_note: string | null;
  allow_instructions: boolean;
  sort_order: number;
  variants: ProductVariant[];
  addons: ProductAddon[];
}

export interface DiningTable {
  id: number;
  table_number: number;
  label: string;
  capacity: number;
  is_active: boolean;
  active_order_count?: number;
  qr_token?: string;
  qrUrl?: string;
  qrDataUrl?: string;
  qrSvg?: string;
  occupied?: boolean;
  activeOrders?: Array<{
    id: number;
    order_number: string;
    table_number: number;
    status: string;
    total_amount: number;
    payment_status: string;
    created_at: string;
  }>;
}

export interface CartItem {
  cartKey: string;
  productId: number;
  productName: string;
  imageUrl: string | null;
  variantId: number | null;
  variantName: string | null;
  unitPrice: number;
  addons: Array<{ id: number; name: string; price: number }>;
  quantity: number;
  specialInstructions: string;
}

export type OrderStatus =
  | 'New'
  | 'Accepted'
  | 'Preparing'
  | 'Ready'
  | 'Served'
  | 'Completed'
  | 'Rejected'
  | 'Cancelled';

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number | null;
  product_name: string;
  variant_id: number | null;
  variant_name: string | null;
  unit_price: number;
  quantity: number;
  addons: Array<{ id: number; name: string; price: number }>;
  addons_total: number;
  line_total: number;
  special_instructions: string | null;
}

export interface OrderStatusHistory {
  id: number;
  order_id: number;
  from_status: string | null;
  to_status: string;
  note: string | null;
  changed_by: string;
  created_at: string;
}

export interface PaymentRecord {
  id: number;
  order_id: number;
  order_number: string;
  table_number?: number;
  order_status?: string;
  method: string;
  amount: number;
  transaction_reference: string | null;
  status: 'Pending' | 'Submitted' | 'Verified' | 'Failed' | 'Refunded';
  gateway_provider: string;
  verified_by: string | null;
  verified_at: string | null;
  refund_amount: number;
  refund_reason: string | null;
  refunded_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderRecord {
  id: number;
  order_number: string;
  table_id: number;
  table_number: number;
  status: OrderStatus;
  rejection_reason: string | null;
  cancellation_reason: string | null;
  special_instructions: string | null;
  subtotal: number;
  tax_amount: number;
  service_charge_amount: number;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
  history?: OrderStatusHistory[];
  payment?: PaymentRecord;
}

export interface ExpenseRecord {
  id: number;
  category: string;
  amount: number;
  expense_date: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface NotificationRecord {
  id: number;
  recipient_role: 'owner' | 'customer';
  order_id: number | null;
  order_number: string | null;
  type: string;
  title: string;
  message: string;
  is_read: number;
  created_at: string;
}

export interface SavedCustomerOrderRef {
  orderNumber: string;
  orderAccessToken: string;
  tableNumber: number;
  createdAt: string;
}
