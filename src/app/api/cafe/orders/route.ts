import crypto from "crypto";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth";
import { requireCafeContext } from "@/lib/cafe/auth";
import { getCafePosPreviewStore } from "@/lib/cafe/preview-store";
import type {
  CafeCustomerRow,
  CafeOrderItemRow,
  CafeOrderRow,
  CafeProductRow,
} from "@/lib/cafe/types";
import {
  cafeCreateOrderSchema,
  cafeOrderPatchSchema,
  calculateCafeOrderTotals,
  parseCafeMaxSeq,
} from "@/lib/cafe/validation";
import { usePreviewClientStore } from "@/lib/preview";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { cafe } = await requireCafeContext("any");

    let orders: CafeOrderRow[] = [];
    let items: CafeOrderItemRow[] = [];

    if (usePreviewClientStore()) {
      const store = getCafePosPreviewStore();
      orders = store.orders;
      items = store.orderItems;
    } else {
      const supabase = await createServerSupabaseClient();
      const [oRes, iRes] = await Promise.all([
        supabase
          .from("cafe_orders")
          .select("*")
          .eq("clinic_id", cafe.id)
          .order("created_at", { ascending: false })
          .limit(100),
        supabase.from("cafe_order_items").select("*").eq("clinic_id", cafe.id),
      ]);
      if (oRes.error) return NextResponse.json({ error: oRes.error.message }, { status: 500 });
      orders = (oRes.data ?? []) as CafeOrderRow[];
      items = (iRes.data ?? []) as CafeOrderItemRow[];
    }

    const itemsByOrder = new Map<string, CafeOrderItemRow[]>();
    for (const it of items) {
      const arr = itemsByOrder.get(it.order_id) ?? [];
      arr.push({
        ...it,
        unit_price: Number(it.unit_price),
        line_total: Number(it.line_total),
      });
      itemsByOrder.set(it.order_id, arr);
    }

    const enriched = orders.map((o) => ({
      ...o,
      subtotal: Number(o.subtotal),
      discount_amount: Number(o.discount_amount),
      cgst_amount: Number(o.cgst_amount),
      sgst_amount: Number(o.sgst_amount),
      total_amount: Number(o.total_amount),
      amount_tendered: Number(o.amount_tendered),
      change_due: Number(o.change_due),
      cash_paid: Number(o.cash_paid),
      upi_paid: Number(o.upi_paid),
      card_paid: Number(o.card_paid),
      items: itemsByOrder.get(o.id) ?? [],
    }));

    return NextResponse.json({
      cafeName: cafe.name,
      city: cafe.city,
      address: cafe.clinic_address_text,
      orders: enriched,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { cafe } = await requireCafeContext("pos");
    const parsed = cafeCreateOrderSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid order" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const now = new Date().toISOString();
    const prefix = cafe.name
      .replace(/[^A-Za-z]/g, "")
      .slice(0, 2)
      .toUpperCase() || "CF";

    if (usePreviewClientStore()) {
      const store = getCafePosPreviewStore();
      const lineItems: Array<{
        product: CafeProductRow;
        quantity: number;
        unitPrice: number;
        lineTotal: number;
      }> = [];
      let subtotal = 0;

      for (const reqItem of input.items) {
        const prod = store.products.find((p) => p.id === reqItem.product_id);
        if (!prod) {
          return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
        }
        const unitPrice = Number(prod.price_inr);
        const lineTotal = Math.round(unitPrice * reqItem.quantity * 100) / 100;
        subtotal += lineTotal;
        lineItems.push({ product: prod, quantity: reqItem.quantity, unitPrice, lineTotal });
      }

      let customer: CafeCustomerRow | null = null;
      if (input.customer_phone) {
        customer = store.customers.find((c) => c.phone === input.customer_phone) ?? null;
        if (!customer) {
          customer = {
            id: crypto.randomUUID(),
            clinic_id: cafe.id,
            phone: input.customer_phone,
            name: input.customer_name?.trim() || "Guest",
            loyalty_points: 0,
            total_spent: 0,
            visit_count: 0,
            created_at: now,
          };
          store.customers.unshift(customer);
        }
      }

      const totals = calculateCafeOrderTotals({
        subtotal,
        discountAmount: input.discount_amount,
        requestedRedeemPoints: input.redeem_points,
        availablePoints: customer?.loyalty_points ?? 0,
        hasCustomer: Boolean(customer),
        gstRate: input.gst_rate,
      });

      let cashPaid = 0;
      let upiPaid = 0;
      let cardPaid = 0;
      let amountTendered = 0;
      let changeDue = 0;

      if (input.pay_now) {
        const method = input.payment_method ?? "upi";
        if (method === "cash") {
          amountTendered = Math.max(totals.totalAmount, input.amount_tendered ?? totals.totalAmount);
          changeDue = Math.round((amountTendered - totals.totalAmount) * 100) / 100;
          cashPaid = totals.totalAmount;
        } else if (method === "upi") {
          upiPaid = totals.totalAmount;
          amountTendered = totals.totalAmount;
        } else if (method === "card") {
          cardPaid = totals.totalAmount;
          amountTendered = totals.totalAmount;
        } else {
          cashPaid = input.cash_paid ?? 0;
          upiPaid = input.upi_paid ?? 0;
          cardPaid = input.card_paid ?? 0;
          amountTendered = Math.round((cashPaid + upiPaid + cardPaid) * 100) / 100;
        }
      }

      store.orderSeq += 1;
      const order: CafeOrderRow = {
        id: crypto.randomUUID(),
        clinic_id: cafe.id,
        order_number: `${prefix}-${String(store.orderSeq).padStart(4, "0")}`,
        table_id: input.table_id || null,
        table_label:
          input.order_type === "takeaway"
            ? "Takeaway"
            : input.table_label || null,
        order_type: input.order_type,
        customer_id: customer?.id ?? null,
        customer_name: customer?.name ?? (input.customer_name || null),
        customer_phone: customer?.phone ?? null,
        kitchen_status: "pending",
        payment_status: input.pay_now ? "paid" : "unpaid",
        payment_method: input.pay_now ? input.payment_method ?? "upi" : null,
        subtotal: totals.subtotal,
        discount_amount: totals.discountAmount,
        points_redeemed: totals.pointsRedeemed,
        points_earned: totals.pointsEarned,
        gst_rate: totals.gstRate,
        cgst_amount: totals.cgstAmount,
        sgst_amount: totals.sgstAmount,
        total_amount: totals.totalAmount,
        amount_tendered: amountTendered,
        change_due: changeDue,
        cash_paid: cashPaid,
        upi_paid: upiPaid,
        card_paid: cardPaid,
        notes: input.notes || null,
        paid_at: input.pay_now ? now : null,
        refunded_at: null,
        created_at: now,
      };
      store.orders.unshift(order);

      const savedItems: CafeOrderItemRow[] = lineItems.map((li) => {
        li.product.stock_qty = Math.max(0, li.product.stock_qty - li.quantity);
        return {
          id: crypto.randomUUID(),
          clinic_id: cafe.id,
          order_id: order.id,
          product_id: li.product.id,
          product_name: li.product.name,
          unit_price: li.unitPrice,
          quantity: li.quantity,
          line_total: li.lineTotal,
        };
      });
      store.orderItems.push(...savedItems);

      if (customer) {
        customer.loyalty_points = Math.max(
          0,
          customer.loyalty_points - totals.pointsRedeemed
        );
        if (input.pay_now) {
          customer.loyalty_points += totals.pointsEarned;
          customer.total_spent = Math.round((customer.total_spent + totals.totalAmount) * 100) / 100;
          customer.visit_count += 1;
        }
      }

      if (input.table_id && !input.pay_now) {
        const tbl = store.tables.find((t) => t.id === input.table_id);
        if (tbl) tbl.status = "occupied";
      }

      return NextResponse.json({ order: { ...order, items: savedItems } }, { status: 201 });
    }

    const supabase = await createServerSupabaseClient();
    const productIds = input.items.map((i) => i.product_id);
    const [{ data: dbProds }, { data: existingOrders }] = await Promise.all([
      supabase
        .from("cafe_products")
        .select("*")
        .eq("clinic_id", cafe.id)
        .in("id", productIds),
      supabase.from("cafe_orders").select("order_number").eq("clinic_id", cafe.id),
    ]);

    const prodMap = new Map((dbProds ?? []).map((p) => [p.id, p as CafeProductRow]));
    let subtotal = 0;
    const preparedItems: Array<{
      product_id: string;
      product_name: string;
      unit_price: number;
      quantity: number;
      line_total: number;
      new_stock: number;
    }> = [];

    for (const ri of input.items) {
      const prod = prodMap.get(ri.product_id);
      if (!prod) return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
      const unitPrice = Number(prod.price_inr);
      const lineTotal = Math.round(unitPrice * ri.quantity * 100) / 100;
      subtotal += lineTotal;
      preparedItems.push({
        product_id: prod.id,
        product_name: prod.name,
        unit_price: unitPrice,
        quantity: ri.quantity,
        line_total: lineTotal,
        new_stock: Math.max(0, prod.stock_qty - ri.quantity),
      });
    }

    let customer: CafeCustomerRow | null = null;
    if (input.customer_phone) {
      const { data: cRow } = await supabase
        .from("cafe_customers")
        .upsert(
          {
            clinic_id: cafe.id,
            phone: input.customer_phone,
            name: input.customer_name?.trim() || "Guest",
          },
          { onConflict: "clinic_id,phone" }
        )
        .select("*")
        .single();
      customer = (cRow as CafeCustomerRow) ?? null;
    }

    const totals = calculateCafeOrderTotals({
      subtotal,
      discountAmount: input.discount_amount,
      requestedRedeemPoints: input.redeem_points,
      availablePoints: customer?.loyalty_points ?? 0,
      hasCustomer: Boolean(customer),
      gstRate: input.gst_rate,
    });

    const seq = parseCafeMaxSeq((existingOrders ?? []).map((o) => o.order_number)) + 1;
    let cashPaid = 0;
    let upiPaid = 0;
    let cardPaid = 0;
    let amountTendered = 0;
    let changeDue = 0;

    if (input.pay_now) {
      const method = input.payment_method ?? "upi";
      if (method === "cash") {
        amountTendered = Math.max(totals.totalAmount, input.amount_tendered ?? totals.totalAmount);
        changeDue = Math.round((amountTendered - totals.totalAmount) * 100) / 100;
        cashPaid = totals.totalAmount;
      } else if (method === "upi") {
        upiPaid = totals.totalAmount;
        amountTendered = totals.totalAmount;
      } else if (method === "card") {
        cardPaid = totals.totalAmount;
        amountTendered = totals.totalAmount;
      } else {
        cashPaid = input.cash_paid ?? 0;
        upiPaid = input.upi_paid ?? 0;
        cardPaid = input.card_paid ?? 0;
        amountTendered = Math.round((cashPaid + upiPaid + cardPaid) * 100) / 100;
      }
    }

    const { data: order, error: orderErr } = await supabase
      .from("cafe_orders")
      .insert({
        clinic_id: cafe.id,
        order_number: `${prefix}-${String(seq).padStart(4, "0")}`,
        table_id: input.table_id || null,
        table_label: input.order_type === "takeaway" ? "Takeaway" : input.table_label || null,
        order_type: input.order_type,
        customer_id: customer?.id ?? null,
        customer_name: customer?.name ?? (input.customer_name || null),
        customer_phone: customer?.phone ?? null,
        kitchen_status: "pending",
        payment_status: input.pay_now ? "paid" : "unpaid",
        payment_method: input.pay_now ? input.payment_method ?? "upi" : null,
        subtotal: totals.subtotal,
        discount_amount: totals.discountAmount,
        points_redeemed: totals.pointsRedeemed,
        points_earned: totals.pointsEarned,
        gst_rate: totals.gstRate,
        cgst_amount: totals.cgstAmount,
        sgst_amount: totals.sgstAmount,
        total_amount: totals.totalAmount,
        amount_tendered: amountTendered,
        change_due: changeDue,
        cash_paid: cashPaid,
        upi_paid: upiPaid,
        card_paid: cardPaid,
        notes: input.notes || null,
        paid_at: input.pay_now ? now : null,
      })
      .select("*")
      .single();

    if (orderErr || !order) {
      return NextResponse.json(
        { error: orderErr?.message ?? "Failed to create order" },
        { status: 500 }
      );
    }

    await supabase.from("cafe_order_items").insert(
      preparedItems.map((pi) => ({
        clinic_id: cafe.id,
        order_id: order.id,
        product_id: pi.product_id,
        product_name: pi.product_name,
        unit_price: pi.unit_price,
        quantity: pi.quantity,
        line_total: pi.line_total,
      }))
    );

    await Promise.all(
      preparedItems.map((pi) =>
        supabase
          .from("cafe_products")
          .update({ stock_qty: pi.new_stock })
          .eq("id", pi.product_id)
      )
    );

    if (customer) {
      const nextPts = Math.max(
        0,
        customer.loyalty_points -
          totals.pointsRedeemed +
          (input.pay_now ? totals.pointsEarned : 0)
      );
      await supabase
        .from("cafe_customers")
        .update({
          loyalty_points: nextPts,
          ...(input.pay_now
            ? {
                total_spent: Number(customer.total_spent) + totals.totalAmount,
                visit_count: customer.visit_count + 1,
              }
            : {}),
        })
        .eq("id", customer.id);
    }

    if (input.table_id && !input.pay_now) {
      await supabase
        .from("cafe_tables")
        .update({ status: "occupied" })
        .eq("id", input.table_id)
        .eq("clinic_id", cafe.id);
    }

    return NextResponse.json({ order: { ...order, items: preparedItems } }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const parsed = cafeOrderPatchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid order action" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const { cafe } = await requireCafeContext(
      input.action === "kitchen" ? "pos" : "cashier"
    );
    const now = new Date().toISOString();

    if (usePreviewClientStore()) {
      const store = getCafePosPreviewStore();
      const order = store.orders.find((o) => o.id === input.orderId);
      if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

      if (input.action === "kitchen") {
        order.kitchen_status = input.kitchen_status;
        if (input.kitchen_status === "cancelled" && order.payment_status === "unpaid") {
          if (order.customer_id && order.points_redeemed > 0) {
            const cust = store.customers.find((c) => c.id === order.customer_id);
            if (cust) cust.loyalty_points += order.points_redeemed;
          }
          if (order.table_id) {
            const tbl = store.tables.find((t) => t.id === order.table_id);
            if (tbl) tbl.status = "available";
          }
        }
        return NextResponse.json({ ok: true, order });
      }

      if (input.action === "pay") {
        if (order.payment_status === "paid") {
          return NextResponse.json({ error: "Order already paid" }, { status: 409 });
        }
        const total = Number(order.total_amount);
        let cashPaid = 0;
        let upiPaid = 0;
        let cardPaid = 0;
        let tendered = total;
        let change = 0;

        if (input.payment_method === "cash") {
          tendered = input.amount_tendered > 0 ? input.amount_tendered : total;
          if (tendered + 0.01 < total) {
            return NextResponse.json(
              { error: "Amount tendered is less than bill total" },
              { status: 400 }
            );
          }
          cashPaid = total;
          change = Math.round((tendered - total) * 100) / 100;
        } else if (input.payment_method === "upi") {
          upiPaid = total;
        } else if (input.payment_method === "card") {
          cardPaid = total;
        } else {
          cashPaid = input.cash_paid;
          upiPaid = input.upi_paid;
          cardPaid = input.card_paid;
          tendered = Math.round((cashPaid + upiPaid + cardPaid) * 100) / 100;
          if (tendered + 0.01 < total) {
            return NextResponse.json(
              { error: "Split amounts must cover the total bill" },
              { status: 400 }
            );
          }
        }

        order.payment_status = "paid";
        order.payment_method = input.payment_method;
        order.cash_paid = cashPaid;
        order.upi_paid = upiPaid;
        order.card_paid = cardPaid;
        order.amount_tendered = tendered;
        order.change_due = change;
        order.paid_at = now;

        if (order.customer_id) {
          const cust = store.customers.find((c) => c.id === order.customer_id);
          if (cust) {
            cust.loyalty_points += order.points_earned;
            cust.total_spent = Math.round((cust.total_spent + total) * 100) / 100;
            cust.visit_count += 1;
          }
        }
        if (order.table_id) {
          const tbl = store.tables.find((t) => t.id === order.table_id);
          if (tbl) tbl.status = "available";
        }
        return NextResponse.json({ ok: true, order });
      }

      // refund (double-refund guard)
      if (order.payment_status === "refunded") {
        return NextResponse.json({ error: "Order already refunded" }, { status: 409 });
      }
      if (order.payment_status !== "paid") {
        return NextResponse.json({ error: "Only paid orders can be refunded" }, { status: 400 });
      }
      order.payment_status = "refunded";
      order.kitchen_status = "cancelled";
      order.refunded_at = now;
      if (order.customer_id) {
        const cust = store.customers.find((c) => c.id === order.customer_id);
        if (cust) {
          cust.loyalty_points = Math.max(
            0,
            cust.loyalty_points - order.points_earned + order.points_redeemed
          );
        }
      }
      const orderItems = store.orderItems.filter((i) => i.order_id === order.id);
      for (const oi of orderItems) {
        if (!oi.product_id) continue;
        const prod = store.products.find((p) => p.id === oi.product_id);
        if (prod) prod.stock_qty += oi.quantity;
      }
      if (order.table_id) {
        const tbl = store.tables.find((t) => t.id === order.table_id);
        if (tbl) tbl.status = "available";
      }
      return NextResponse.json({ ok: true, order });
    }

    const supabase = await createServerSupabaseClient();
    const { data: order } = await supabase
      .from("cafe_orders")
      .select("*")
      .eq("id", input.orderId)
      .eq("clinic_id", cafe.id)
      .maybeSingle();
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    if (input.action === "kitchen") {
      await supabase
        .from("cafe_orders")
        .update({ kitchen_status: input.kitchen_status })
        .eq("id", order.id);
      return NextResponse.json({ ok: true });
    }

    if (input.action === "pay") {
      if (order.payment_status === "paid") {
        return NextResponse.json({ error: "Order already paid" }, { status: 409 });
      }
      const total = Number(order.total_amount);
      let cashPaid = 0;
      let upiPaid = 0;
      let cardPaid = 0;
      let tendered = total;
      let change = 0;

      if (input.payment_method === "cash") {
        tendered = input.amount_tendered > 0 ? input.amount_tendered : total;
        cashPaid = total;
        change = Math.round(Math.max(0, tendered - total) * 100) / 100;
      } else if (input.payment_method === "upi") {
        upiPaid = total;
      } else if (input.payment_method === "card") {
        cardPaid = total;
      } else {
        cashPaid = input.cash_paid;
        upiPaid = input.upi_paid;
        cardPaid = input.card_paid;
        tendered = cashPaid + upiPaid + cardPaid;
      }

      await supabase
        .from("cafe_orders")
        .update({
          payment_status: "paid",
          payment_method: input.payment_method,
          cash_paid: cashPaid,
          upi_paid: upiPaid,
          card_paid: cardPaid,
          amount_tendered: tendered,
          change_due: change,
          paid_at: now,
        })
        .eq("id", order.id);

      if (order.table_id) {
        await supabase
          .from("cafe_tables")
          .update({ status: "available" })
          .eq("id", order.table_id);
      }
      return NextResponse.json({ ok: true });
    }

    // refund
    if (order.payment_status === "refunded") {
      return NextResponse.json({ error: "Order already refunded" }, { status: 409 });
    }
    await supabase
      .from("cafe_orders")
      .update({
        payment_status: "refunded",
        kitchen_status: "cancelled",
        refunded_at: now,
      })
      .eq("id", order.id);
    if (order.table_id) {
      await supabase
        .from("cafe_tables")
        .update({ status: "available" })
        .eq("id", order.table_id);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
