export type CafeOrderType = "dine_in" | "takeaway";
export type CafeKitchenStatus =
  | "pending"
  | "preparing"
  | "ready"
  | "served"
  | "cancelled";
export type CafePaymentStatus = "unpaid" | "paid" | "refunded";
export type CafePaymentMethod = "cash" | "upi" | "card" | "split";
export type CafeTableStatus = "available" | "occupied" | "reserved";
export type CafeShiftStatus = "open" | "closed";
export type CafeDrawerEntryType = "cash_in" | "cash_out";

export interface CafeProductRow {
  id: string;
  clinic_id: string;
  sku: string | null;
  name: string;
  category: string;
  price_inr: number;
  stock_qty: number;
  is_veg: boolean;
  is_active: boolean;
  created_at: string;
}

export interface CafeTableRow {
  id: string;
  clinic_id: string;
  zone: string;
  label: string;
  capacity: number;
  status: CafeTableStatus;
  created_at: string;
}

export interface CafeCustomerRow {
  id: string;
  clinic_id: string;
  phone: string;
  name: string;
  loyalty_points: number;
  total_spent: number;
  visit_count: number;
  created_at: string;
}

export interface CafeOrderItemRow {
  id: string;
  clinic_id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface CafeOrderRow {
  id: string;
  clinic_id: string;
  order_number: string;
  table_id: string | null;
  table_label: string | null;
  order_type: CafeOrderType;
  customer_id: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  kitchen_status: CafeKitchenStatus;
  payment_status: CafePaymentStatus;
  payment_method: CafePaymentMethod | null;
  subtotal: number;
  discount_amount: number;
  points_redeemed: number;
  points_earned: number;
  gst_rate: number;
  cgst_amount: number;
  sgst_amount: number;
  total_amount: number;
  amount_tendered: number;
  change_due: number;
  cash_paid: number;
  upi_paid: number;
  card_paid: number;
  notes: string | null;
  paid_at: string | null;
  refunded_at: string | null;
  created_at: string;
}

export interface CafeCashShiftRow {
  id: string;
  clinic_id: string;
  cashier_name: string;
  status: CafeShiftStatus;
  opening_float: number;
  closing_counted: number | null;
  expected_cash: number | null;
  variance: number | null;
  notes: string | null;
  opened_at: string;
  closed_at: string | null;
}

export interface CafeDrawerEntryRow {
  id: string;
  clinic_id: string;
  shift_id: string;
  entry_type: CafeDrawerEntryType;
  amount: number;
  reason: string;
  created_at: string;
}
