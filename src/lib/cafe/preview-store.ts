import { PREVIEW_CAFE_CLINIC_ID } from "@/lib/preview";
import type {
  CafeCashShiftRow,
  CafeCustomerRow,
  CafeDrawerEntryRow,
  CafeOrderItemRow,
  CafeOrderRow,
  CafeProductRow,
  CafeTableRow,
} from "@/lib/cafe/types";

export interface CafePreviewState {
  products: CafeProductRow[];
  tables: CafeTableRow[];
  customers: CafeCustomerRow[];
  orders: CafeOrderRow[];
  orderItems: CafeOrderItemRow[];
  shifts: CafeCashShiftRow[];
  drawerEntries: CafeDrawerEntryRow[];
  orderSeq: number;
}

function createCafeSeed(): CafePreviewState {
  const c = PREVIEW_CAFE_CLINIC_ID;
  const now = new Date().toISOString();

  const products: CafeProductRow[] = [
    { id: "80000000-0000-4000-8000-000000000001", clinic_id: c, sku: "CF01", name: "Cappuccino", category: "Coffee", price_inr: 160, stock_qty: 80, is_veg: true, is_active: true, created_at: now },
    { id: "80000000-0000-4000-8000-000000000002", clinic_id: c, sku: "CF02", name: "Hazelnut Cold Coffee", category: "Coffee", price_inr: 190, stock_qty: 60, is_veg: true, is_active: true, created_at: now },
    { id: "80000000-0000-4000-8000-000000000003", clinic_id: c, sku: "CF03", name: "Classic Espresso", category: "Coffee", price_inr: 120, stock_qty: 100, is_veg: true, is_active: true, created_at: now },
    { id: "80000000-0000-4000-8000-000000000004", clinic_id: c, sku: "BK01", name: "Butter Croissant", category: "Bakery", price_inr: 140, stock_qty: 28, is_veg: true, is_active: true, created_at: now },
    { id: "80000000-0000-4000-8000-000000000005", clinic_id: c, sku: "SN01", name: "Paneer Tikka Sandwich", category: "Snacks", price_inr: 220, stock_qty: 35, is_veg: true, is_active: true, created_at: now },
    { id: "80000000-0000-4000-8000-000000000006", clinic_id: c, sku: "SN02", name: "Peri Peri Fries", category: "Snacks", price_inr: 150, stock_qty: 40, is_veg: true, is_active: true, created_at: now },
    { id: "80000000-0000-4000-8000-000000000007", clinic_id: c, sku: "DR01", name: "Peach Iced Tea", category: "Cold Drinks", price_inr: 130, stock_qty: 50, is_veg: true, is_active: true, created_at: now },
    { id: "80000000-0000-4000-8000-000000000008", clinic_id: c, sku: "DS01", name: "Walnut Brownie", category: "Dessert", price_inr: 170, stock_qty: 22, is_veg: true, is_active: true, created_at: now },
  ];

  const tables: CafeTableRow[] = [
    { id: "81000000-0000-4000-8000-000000000001", clinic_id: c, zone: "Main Floor", label: "Table 1", capacity: 2, status: "available", created_at: now },
    { id: "81000000-0000-4000-8000-000000000002", clinic_id: c, zone: "Main Floor", label: "Table 2", capacity: 4, status: "occupied", created_at: now },
    { id: "81000000-0000-4000-8000-000000000003", clinic_id: c, zone: "Main Floor", label: "Table 3", capacity: 4, status: "available", created_at: now },
    { id: "81000000-0000-4000-8000-000000000004", clinic_id: c, zone: "Outdoor", label: "Table 4", capacity: 6, status: "occupied", created_at: now },
    { id: "81000000-0000-4000-8000-000000000005", clinic_id: c, zone: "Outdoor", label: "Table 5", capacity: 2, status: "available", created_at: now },
  ];

  const customers: CafeCustomerRow[] = [
    { id: "82000000-0000-4000-8000-000000000001", clinic_id: c, phone: "9826400001", name: "Riya Malhotra", loyalty_points: 120, total_spent: 1650, visit_count: 4, created_at: now },
    { id: "82000000-0000-4000-8000-000000000002", clinic_id: c, phone: "9826400002", name: "Aarav Patel", loyalty_points: 45, total_spent: 680, visit_count: 2, created_at: now },
  ];

  const orders: CafeOrderRow[] = [
    {
      id: "83000000-0000-4000-8000-000000000001",
      clinic_id: c,
      order_number: "BH-0001",
      table_id: tables[1].id,
      table_label: "Table 2",
      order_type: "dine_in",
      customer_id: customers[0].id,
      customer_name: customers[0].name,
      customer_phone: customers[0].phone,
      kitchen_status: "served",
      payment_status: "paid",
      payment_method: "upi",
      subtotal: 540,
      discount_amount: 0,
      points_redeemed: 0,
      points_earned: 63,
      gst_rate: 18,
      cgst_amount: 48.6,
      sgst_amount: 48.6,
      total_amount: 637.2,
      amount_tendered: 637.2,
      change_due: 0,
      cash_paid: 0,
      upi_paid: 637.2,
      card_paid: 0,
      notes: "Less sugar in cappuccino",
      paid_at: now,
      refunded_at: null,
      created_at: now,
    },
    {
      id: "83000000-0000-4000-8000-000000000002",
      clinic_id: c,
      order_number: "BH-0002",
      table_id: tables[3].id,
      table_label: "Table 4",
      order_type: "dine_in",
      customer_id: customers[1].id,
      customer_name: customers[1].name,
      customer_phone: customers[1].phone,
      kitchen_status: "preparing",
      payment_status: "unpaid",
      payment_method: null,
      subtotal: 340,
      discount_amount: 0,
      points_redeemed: 0,
      points_earned: 40,
      gst_rate: 18,
      cgst_amount: 30.6,
      sgst_amount: 30.6,
      total_amount: 401.2,
      amount_tendered: 0,
      change_due: 0,
      cash_paid: 0,
      upi_paid: 0,
      card_paid: 0,
      notes: "Extra crispy fries",
      paid_at: null,
      refunded_at: null,
      created_at: now,
    },
  ];

  const orderItems: CafeOrderItemRow[] = [
    { id: "84000000-0000-4000-8000-000000000001", clinic_id: c, order_id: orders[0].id, product_id: products[0].id, product_name: "Cappuccino", unit_price: 160, quantity: 2, line_total: 320 },
    { id: "84000000-0000-4000-8000-000000000002", clinic_id: c, order_id: orders[0].id, product_id: products[4].id, product_name: "Paneer Tikka Sandwich", unit_price: 220, quantity: 1, line_total: 220 },
    { id: "84000000-0000-4000-8000-000000000003", clinic_id: c, order_id: orders[1].id, product_id: products[1].id, product_name: "Hazelnut Cold Coffee", unit_price: 190, quantity: 1, line_total: 190 },
    { id: "84000000-0000-4000-8000-000000000004", clinic_id: c, order_id: orders[1].id, product_id: products[5].id, product_name: "Peri Peri Fries", unit_price: 150, quantity: 1, line_total: 150 },
  ];

  const shifts: CafeCashShiftRow[] = [
    {
      id: "85000000-0000-4000-8000-000000000001",
      clinic_id: c,
      cashier_name: "Kabir Malhotra",
      status: "open",
      opening_float: 2000,
      closing_counted: null,
      expected_cash: null,
      variance: null,
      notes: "Morning shift opened",
      opened_at: now,
      closed_at: null,
    },
  ];

  const drawerEntries: CafeDrawerEntryRow[] = [
    {
      id: "86000000-0000-4000-8000-000000000001",
      clinic_id: c,
      shift_id: shifts[0].id,
      entry_type: "cash_out",
      amount: 180,
      reason: "Fresh milk & ice delivery",
      created_at: now,
    },
  ];

  return {
    products,
    tables,
    customers,
    orders,
    orderItems,
    shifts,
    drawerEntries,
    orderSeq: 2,
  };
}

const g = globalThis as typeof globalThis & {
  __cafePosPreviewState?: CafePreviewState;
};

export function getCafePosPreviewStore(): CafePreviewState {
  if (!g.__cafePosPreviewState) {
    g.__cafePosPreviewState = createCafeSeed();
  }
  return g.__cafePosPreviewState;
}
