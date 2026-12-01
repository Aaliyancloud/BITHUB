import crypto from 'crypto';
import express from 'express';
import rateLimit from 'express-rate-limit';
import QRCode from 'qrcode';
import { recordAudit, safeSecretEquals } from '../auth.ts';
import { getDb } from '../db.ts';
import { formatPktDate, isCafeOpenNow } from '../time.ts';

export const publicRouter = express.Router();

const orderLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many order requests. Please wait a moment and try again.' },
});

const verifyLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many QR verification attempts. Please wait a moment.' },
});

const trackerLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 90,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many order lookup requests. Please wait a moment.' },
});

const TX_REF_REGEX = /^[A-Za-z0-9._\- ]{4,64}$/;

function buildMenuPayload() {
  const db = getDb();
  const categories = db
    .prepare('SELECT id, slug, name, description, sort_order FROM categories WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all() as Array<{ id: number; slug: string; name: string; description: string | null; sort_order: number }>;

  const products = db
    .prepare(`
      SELECT id, category_id, name, description, image_url, image_status, base_price,
             is_available, needs_clarification, clarification_note, allow_instructions, sort_order
      FROM products
      ORDER BY sort_order ASC, id ASC
    `)
    .all() as Array<Record<string, unknown>>;

  const variants = db
    .prepare('SELECT id, product_id, name, price, is_available, sort_order FROM product_variants ORDER BY sort_order ASC, id ASC')
    .all() as Array<{ id: number; product_id: number; name: string; price: number; is_available: number; sort_order: number }>;

  const addons = db
    .prepare('SELECT id, product_id, category_id, name, price, is_available, sort_order FROM product_addons WHERE is_available = 1 ORDER BY sort_order ASC, id ASC')
    .all() as Array<{ id: number; product_id: number | null; category_id: number | null; name: string; price: number; is_available: number; sort_order: number }>;

  const variantsByProduct = new Map<number, typeof variants>();
  for (const v of variants) {
    if (!v.is_available) continue;
    const list = variantsByProduct.get(v.product_id) ?? [];
    list.push(v);
    variantsByProduct.set(v.product_id, list);
  }

  const enrichedProducts = products.map((p) => {
    const pid = Number(p.id);
    const cid = Number(p.category_id);
    const itemVariants = variantsByProduct.get(pid) ?? [];
    const itemAddons = addons.filter((a) => a.product_id === pid || (a.product_id === null && a.category_id === cid));
    return {
      ...p,
      is_available: Boolean(p.is_available),
      needs_clarification: Boolean(p.needs_clarification),
      allow_instructions: Boolean(p.allow_instructions),
      variants: itemVariants.map((v) => ({ ...v, is_available: Boolean(v.is_available) })),
      addons: itemAddons.map((a) => ({ ...a, is_available: Boolean(a.is_available) })),
    };
  });

  return { categories, products: enrichedProducts };
}

publicRouter.get('/bootstrap', (_req, res) => {
  const db = getDb();
  const settings = db.prepare('SELECT * FROM business_settings WHERE id = 1').get() as Record<string, unknown> | undefined;
  const tables = db
    .prepare('SELECT id, table_number, label, capacity, is_active FROM dining_tables WHERE is_active = 1 ORDER BY table_number ASC')
    .all() as Array<{ id: number; table_number: number; label: string; capacity: number; is_active: number }>;

  const activeOrderCounts = db
    .prepare(`
      SELECT table_number, COUNT(*) as active_count
      FROM orders
      WHERE status IN ('New', 'Accepted', 'Preparing', 'Ready', 'Served')
      GROUP BY table_number
    `)
    .all() as Array<{ table_number: number; active_count: number }>;

  const countMap = new Map(activeOrderCounts.map((r) => [r.table_number, r.active_count]));
  const menu = buildMenuPayload();

  const statusInfo = settings
    ? isCafeOpenNow(String(settings.opening_time), String(settings.closing_time), String(settings.weekly_off))
    : { isOpen: true, currentPktTime: '', note: 'Open' };

  res.json({
    settings: settings
      ? {
          ...settings,
          closing_time_provisional: Boolean(settings.closing_time_provisional),
          tax_enabled: Boolean(settings.tax_enabled),
          service_charge_enabled: Boolean(settings.service_charge_enabled),
          easypaisa_enabled: Boolean(settings.easypaisa_enabled),
          jazzcash_enabled: Boolean(settings.jazzcash_enabled),
          cash_enabled: Boolean(settings.cash_enabled),
        }
      : null,
    cafeStatus: statusInfo,
    tables: tables.map((t) => ({
      ...t,
      is_active: Boolean(t.is_active),
      active_order_count: countMap.get(t.table_number) ?? 0,
    })),
    ...menu,
  });
});

publicRouter.get('/tables/verify', verifyLimiter, (req, res) => {
  const tableNum = Number(req.query.table);
  const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';

  if (!Number.isInteger(tableNum) || tableNum <= 0 || !token) {
    res.status(400).json({ valid: false, error: 'Missing or invalid table QR parameters.' });
    return;
  }

  const db = getDb();
  const table = db
    .prepare('SELECT id, table_number, label, capacity, qr_token, is_active FROM dining_tables WHERE table_number = ?')
    .get(tableNum) as { id: number; table_number: number; label: string; capacity: number; qr_token: string; is_active: number } | undefined;

  if (!table || !table.is_active) {
    res.status(404).json({ valid: false, error: 'Table not found or inactive.' });
    return;
  }

  if (!safeSecretEquals(table.qr_token, token)) {
    res.status(403).json({ valid: false, error: 'Invalid or expired table QR code.' });
    return;
  }

  const activeOrders = db
    .prepare("SELECT COUNT(*) as c FROM orders WHERE table_id = ? AND status IN ('New', 'Accepted', 'Preparing', 'Ready', 'Served')")
    .get(table.id) as { c: number };

  res.json({
    valid: true,
    table: {
      id: table.id,
      table_number: table.table_number,
      label: table.label,
      capacity: table.capacity,
      active_order_count: activeOrders.c,
    },
  });
});

interface CartItemInput {
  productId: number;
  variantId?: number | null;
  addonIds?: number[];
  quantity: number;
  specialInstructions?: string;
}

function computeAuthoritativeOrderItems(items: CartItemInput[]) {
  const db = getDb();
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    throw new Error('Order must include between 1 and 50 items.');
  }

  const getProduct = db.prepare('SELECT * FROM products WHERE id = ?');
  const getVariant = db.prepare('SELECT * FROM product_variants WHERE id = ? AND product_id = ?');
  const getAddon = db.prepare('SELECT * FROM product_addons WHERE id = ?');

  let subtotal = 0;
  const resolvedItems: Array<{
    product_id: number;
    product_name: string;
    variant_id: number | null;
    variant_name: string | null;
    unit_price: number;
    unit_cost: number | null;
    quantity: number;
    addons: Array<{ id: number; name: string; price: number }>;
    addons_total: number;
    line_total: number;
    special_instructions: string | null;
  }> = [];

  for (const item of items) {
    if (!item || typeof item !== 'object') {
      throw new Error('Invalid order item entry.');
    }
    const productId = Number(item.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      throw new Error('Invalid product ID.');
    }

    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
      throw new Error('Invalid item quantity (must be between 1 and 50).');
    }

    const product = getProduct.get(productId) as Record<string, unknown> | undefined;
    if (!product || !product.is_available) {
      throw new Error('One or more selected menu items are currently unavailable.');
    }

    let unitPrice = product.base_price !== null ? Number(product.base_price) : 0;
    let unitCost = product.cost_price !== null ? Number(product.cost_price) : null;
    let variantId: number | null = null;
    let variantName: string | null = null;

    const productVariants = db
      .prepare('SELECT id FROM product_variants WHERE product_id = ? AND is_available = 1')
      .all(Number(product.id)) as Array<{ id: number }>;

    if (productVariants.length > 0) {
      const requestedVariantId = Number(item.variantId);
      if (!Number.isInteger(requestedVariantId) || requestedVariantId <= 0) {
        throw new Error(`Please select a size/variant for ${String(product.name)}.`);
      }
      const variant = getVariant.get(requestedVariantId, Number(product.id)) as Record<string, unknown> | undefined;
      if (!variant || !variant.is_available) {
        throw new Error(`Selected variant for ${String(product.name)} is unavailable.`);
      }
      variantId = Number(variant.id);
      variantName = String(variant.name);
      unitPrice = Number(variant.price);
      if (variant.cost_price !== null && variant.cost_price !== undefined) {
        unitCost = Number(variant.cost_price);
      }
    } else if (product.base_price === null) {
      throw new Error(`Price not configured for ${String(product.name)}.`);
    }

    const resolvedAddons: Array<{ id: number; name: string; price: number }> = [];
    let addonsTotal = 0;
    if (Array.isArray(item.addonIds) && item.addonIds.length > 0) {
      if (item.addonIds.length > 20) {
        throw new Error('Too many add-ons selected on a single item.');
      }
      const uniqueIds = Array.from(new Set(item.addonIds.map(Number)));
      for (const aid of uniqueIds) {
        if (!Number.isInteger(aid) || aid <= 0) {
          throw new Error('Invalid add-on ID.');
        }
        const addon = getAddon.get(aid) as Record<string, unknown> | undefined;
        if (
          !addon ||
          !addon.is_available ||
          (addon.product_id !== null && Number(addon.product_id) !== Number(product.id)) ||
          (addon.product_id === null && addon.category_id !== null && Number(addon.category_id) !== Number(product.category_id))
        ) {
          throw new Error('Selected add-on is invalid or unavailable.');
        }
        const aPrice = Number(addon.price);
        resolvedAddons.push({ id: Number(addon.id), name: String(addon.name), price: aPrice });
        addonsTotal += aPrice;
      }
    }

    const lineTotal = Math.round((unitPrice + addonsTotal) * qty * 100) / 100;
    subtotal += lineTotal;

    const cleanNote =
      typeof item.specialInstructions === 'string' && product.allow_instructions
        ? item.specialInstructions.trim().slice(0, 250) || null
        : null;

    resolvedItems.push({
      product_id: Number(product.id),
      product_name: String(product.name),
      variant_id: variantId,
      variant_name: variantName,
      unit_price: unitPrice,
      unit_cost: unitCost,
      quantity: qty,
      addons: resolvedAddons,
      addons_total: addonsTotal,
      line_total: lineTotal,
      special_instructions: cleanNote,
    });
  }

  const settings = db.prepare('SELECT * FROM business_settings WHERE id = 1').get() as Record<string, unknown>;
  const taxRate = settings?.tax_enabled ? Number(settings.tax_rate || 0) : 0;
  const serviceRate = settings?.service_charge_enabled ? Number(settings.service_charge_rate || 0) : 0;

  const taxAmount = Math.round(subtotal * (taxRate / 100) * 100) / 100;
  const serviceChargeAmount = Math.round(subtotal * (serviceRate / 100) * 100) / 100;
  const totalAmount = Math.round((subtotal + taxAmount + serviceChargeAmount) * 100) / 100;

  return { resolvedItems, subtotal, taxAmount, serviceChargeAmount, totalAmount };
}

publicRouter.post('/orders/validate-cart', (req, res) => {
  try {
    const totals = computeAuthoritativeOrderItems(req.body?.items);
    res.json({
      subtotal: totals.subtotal,
      taxAmount: totals.taxAmount,
      serviceChargeAmount: totals.serviceChargeAmount,
      totalAmount: totals.totalAmount,
      items: totals.resolvedItems,
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Cart validation failed.' });
  }
});

publicRouter.post('/orders', orderLimiter, (req, res) => {
  const db = getDb();
  const {
    tableNumber,
    qrToken,
    idempotencyKey,
    items,
    paymentMethod,
    transactionReference,
    specialInstructions,
  } = req.body ?? {};

  const cleanKey = typeof idempotencyKey === 'string' ? idempotencyKey.trim().slice(0, 100) : '';
  if (cleanKey.length < 8) {
    res.status(400).json({ error: 'Valid idempotency key is required to submit an order.' });
    return;
  }

  // Mandatory server-side QR authentication: never blindly trust client-supplied tableNumber
  const rawQrToken = typeof qrToken === 'string' ? qrToken.trim() : '';
  if (!rawQrToken) {
    res.status(401).json({ error: 'Valid table QR scan is required to place a dine-in order.' });
    return;
  }

  const allTables = db
    .prepare('SELECT id, table_number, label, qr_token, is_active FROM dining_tables')
    .all() as Array<{ id: number; table_number: number; label: string; qr_token: string; is_active: number }>;

  let matchedTable: { id: number; table_number: number; label: string; qr_token: string; is_active: number } | undefined;
  for (const t of allTables) {
    if (safeSecretEquals(t.qr_token, rawQrToken)) {
      matchedTable = t;
      break;
    }
  }

  if (!matchedTable) {
    res.status(403).json({ error: 'Table QR session is invalid or expired. Please rescan the table QR code.' });
    return;
  }

  if (!matchedTable.is_active) {
    res.status(403).json({ error: 'This dining table is currently inactive.' });
    return;
  }

  if (tableNumber !== undefined && tableNumber !== null && Number(tableNumber) !== matchedTable.table_number) {
    res.status(403).json({ error: 'Table mismatch detected. Orders can only be placed for the scanned QR table.' });
    return;
  }

  const settings = db.prepare('SELECT * FROM business_settings WHERE id = 1').get() as Record<string, unknown>;
  const allowedMethods: string[] = [];
  if (settings?.easypaisa_enabled) allowedMethods.push('Easypaisa');
  if (settings?.jazzcash_enabled) allowedMethods.push('JazzCash');
  if (settings?.cash_enabled) allowedMethods.push('Cash on Table');

  const methodStr = typeof paymentMethod === 'string' ? paymentMethod.trim() : '';
  if (!allowedMethods.includes(methodStr)) {
    res.status(400).json({ error: `Unsupported or disabled payment method. Allowed: ${allowedMethods.join(', ')}` });
    return;
  }

  const isDigitalWallet = methodStr === 'Easypaisa' || methodStr === 'JazzCash';
  const rawRef = isDigitalWallet && typeof transactionReference === 'string' ? transactionReference.trim() : '';
  if (rawRef && !TX_REF_REGEX.test(rawRef)) {
    res.status(400).json({ error: 'Transaction reference must be 4–64 alphanumeric, space, dot, underscore, or hyphen characters.' });
    return;
  }

  let calc;
  try {
    calc = computeAuthoritativeOrderItems(items);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid order items.' });
    return;
  }

  const now = new Date().toISOString();
  const pktDateCompact = formatPktDate(new Date()).replace(/-/g, '').slice(2); // YYMMDD
  const orderAccessToken = crypto.randomBytes(16).toString('hex');
  const cleanRef = rawRef.slice(0, 64);
  // Submitting a transaction reference sets 'Submitted' (pending Owner verification), NEVER 'Verified'
  const initialPaymentStatus = cleanRef ? 'Submitted' : 'Pending';
  const cleanOrderNote = typeof specialInstructions === 'string' ? specialInstructions.trim().slice(0, 400) || null : null;

  const createTx = db.transaction(() => {
    // 1. Atomic idempotency check inside immediate write transaction
    const existingByKey = db
      .prepare('SELECT order_number, order_access_token, table_id FROM orders WHERE idempotency_key = ?')
      .get(cleanKey) as { order_number: string; order_access_token: string; table_id: number } | undefined;

    if (existingByKey) {
      if (existingByKey.table_id !== matchedTable.id) {
        return { kind: 'conflict' as const, status: 403, error: 'Idempotency key does not match this table session.' };
      }
      return {
        kind: 'duplicate' as const,
        orderNumber: existingByKey.order_number,
        orderAccessToken: existingByKey.order_access_token,
      };
    }

    // 2. Prevent conflicting active unaccepted ('New') orders on the same table
    const pendingNewOrder = db
      .prepare("SELECT order_number FROM orders WHERE table_id = ? AND status = 'New' LIMIT 1")
      .get(matchedTable.id) as { order_number: string } | undefined;

    if (pendingNewOrder) {
      return {
        kind: 'conflict' as const,
        status: 409,
        error: `Table ${matchedTable.table_number} already has a pending order (${pendingNewOrder.order_number}) awaiting kitchen confirmation.`,
      };
    }

    // 3. Prevent duplicate TID reuse across active/verified orders
    if (cleanRef) {
      const existingTid = db
        .prepare("SELECT order_number FROM payments WHERE LOWER(transaction_reference) = LOWER(?) AND status IN ('Submitted', 'Verified') LIMIT 1")
        .get(cleanRef) as { order_number: string } | undefined;
      if (existingTid) {
        return {
          kind: 'conflict' as const,
          status: 409,
          error: `Transaction reference ${cleanRef} has already been submitted for order ${existingTid.order_number}.`,
        };
      }
    }

    const todayPrefix = `BH-${pktDateCompact}-`;
    const seqRow = db
      .prepare('SELECT COUNT(*) as c FROM orders WHERE order_number LIKE ?')
      .get(`${todayPrefix}%`) as { c: number };
    const seq = String(seqRow.c + 1).padStart(4, '0');
    const orderNumber = `${todayPrefix}${seq}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const orderRes = db
      .prepare(`
        INSERT INTO orders (
          order_number, order_access_token, table_id, table_number, idempotency_key,
          status, special_instructions, subtotal, tax_amount, service_charge_amount,
          total_amount, payment_method, payment_status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 'New', ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        orderNumber,
        orderAccessToken,
        matchedTable.id,
        matchedTable.table_number,
        cleanKey,
        cleanOrderNote,
        calc.subtotal,
        calc.taxAmount,
        calc.serviceChargeAmount,
        calc.totalAmount,
        methodStr,
        initialPaymentStatus,
        now,
        now
      );

    const orderId = Number(orderRes.lastInsertRowid);

    const insertItem = db.prepare(`
      INSERT INTO order_items (
        order_id, product_id, product_name, variant_id, variant_name,
        unit_price, unit_cost, quantity, addons_json, addons_total,
        line_total, special_instructions
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of calc.resolvedItems) {
      insertItem.run(
        orderId,
        item.product_id,
        item.product_name,
        item.variant_id,
        item.variant_name,
        item.unit_price,
        item.unit_cost,
        item.quantity,
        JSON.stringify(item.addons),
        item.addons_total,
        item.line_total,
        item.special_instructions
      );
    }

    db.prepare(`
      INSERT INTO order_status_history (order_id, from_status, to_status, note, changed_by, created_at)
      VALUES (?, NULL, 'New', 'Order placed by customer via verified table QR', 'customer', ?)
    `).run(orderId, now);

    db.prepare(`
      INSERT INTO payments (
        order_id, order_number, method, amount, transaction_reference,
        status, gateway_provider, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'manual_qr', ?, ?)
    `).run(orderId, orderNumber, methodStr, calc.totalAmount, cleanRef || null, initialPaymentStatus, now, now);

    db.prepare(`
      INSERT INTO notifications (recipient_role, order_id, order_number, type, title, message, is_read, created_at)
      VALUES ('owner', ?, ?, 'new_order', ?, ?, 0, ?)
    `).run(
      orderId,
      orderNumber,
      `New Order ${orderNumber}`,
      `Table ${matchedTable.table_number} placed an order for PKR ${calc.totalAmount.toLocaleString()} (${methodStr}).`,
      now
    );

    if (cleanRef) {
      db.prepare(`
        INSERT INTO notifications (recipient_role, order_id, order_number, type, title, message, is_read, created_at)
        VALUES ('owner', ?, ?, 'payment_submitted', ?, ?, 0, ?)
      `).run(
        orderId,
        orderNumber,
        `Payment Ref Submitted (${orderNumber})`,
        `Table ${matchedTable.table_number} submitted ${methodStr} reference: ${cleanRef}`,
        now
      );
    }

    recordAudit(`table:${matchedTable.table_number}`, 'order_created', 'order', orderId, {
      orderNumber,
      totalAmount: calc.totalAmount,
      paymentMethod: methodStr,
      paymentStatus: initialPaymentStatus,
    });

    return { kind: 'created' as const, orderId, orderNumber };
  });

  try {
    const result = createTx.immediate();
    if (result.kind === 'duplicate') {
      res.status(200).json({
        duplicate: true,
        orderNumber: result.orderNumber,
        orderAccessToken: result.orderAccessToken,
      });
      return;
    }
    if (result.kind === 'conflict') {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({
      orderNumber: result.orderNumber,
      orderAccessToken,
      orderId: result.orderId,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to submit order.' });
  }
});

publicRouter.get('/orders/:orderNumber', trackerLimiter, async (req, res) => {
  const orderNumber = req.params.orderNumber.trim();
  const accessToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';

  if (!orderNumber || !accessToken) {
    res.status(401).json({ error: 'Order number and access token are required.' });
    return;
  }

  const db = getDb();
  const order = db.prepare('SELECT * FROM orders WHERE order_number = ?').get(orderNumber) as Record<string, unknown> | undefined;
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  if (!safeSecretEquals(String(order.order_access_token), accessToken)) {
    res.status(403).json({ error: 'Unauthorized order access.' });
    return;
  }

  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(Number(order.id)) as Array<Record<string, unknown>>;
  const history = db.prepare('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY id ASC').all(Number(order.id));
  const payment = db.prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1').get(Number(order.id)) as Record<string, unknown> | undefined;
  const settings = db.prepare('SELECT * FROM business_settings WHERE id = 1').get() as Record<string, unknown>;
  const customerNotifications = db
    .prepare("SELECT * FROM notifications WHERE recipient_role = 'customer' AND order_id = ? ORDER BY id DESC LIMIT 10")
    .all(Number(order.id));

  let paymentQrDataUrl: string | null = null;
  if (order.payment_method === 'Easypaisa' || order.payment_method === 'JazzCash') {
    const acct =
      order.payment_method === 'Easypaisa'
        ? String(settings.easypaisa_account_number || settings.contact_number)
        : String(settings.jazzcash_account_number || settings.contact_number);
    const title =
      order.payment_method === 'Easypaisa'
        ? String(settings.easypaisa_account_title || 'BITE HUB')
        : String(settings.jazzcash_account_title || 'BITE HUB');
    const qrPayload = `${order.payment_method}|${title}|${acct}|PKR ${order.total_amount}|${order.order_number}`;
    paymentQrDataUrl = await QRCode.toDataURL(qrPayload, {
      margin: 1,
      width: 220,
      color: { dark: '#111111', light: '#F7F4EC' },
    });
  }

  const { order_access_token: _omit, ...safeOrder } = order;
  res.json({
    order: safeOrder,
    items: items.map((i) => ({
      ...i,
      addons: JSON.parse(String(i.addons_json || '[]')),
    })),
    history,
    payment,
    paymentQrDataUrl,
    notifications: customerNotifications,
  });
});

publicRouter.post('/orders/:orderNumber/payment-reference', orderLimiter, (req, res) => {
  const orderNumber = req.params.orderNumber.trim();
  const { orderAccessToken, transactionReference } = req.body ?? {};

  if (!orderAccessToken || typeof orderAccessToken !== 'string' || typeof transactionReference !== 'string') {
    res.status(400).json({ error: 'Valid transaction reference and access token are required.' });
    return;
  }

  const cleanRef = transactionReference.trim();
  if (!TX_REF_REGEX.test(cleanRef)) {
    res.status(400).json({ error: 'Transaction reference must be 4–64 alphanumeric, space, dot, underscore, or hyphen characters.' });
    return;
  }

  const db = getDb();
  const order = db.prepare('SELECT * FROM orders WHERE order_number = ?').get(orderNumber) as Record<string, unknown> | undefined;
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  if (!safeSecretEquals(String(order.order_access_token), orderAccessToken.trim())) {
    res.status(403).json({ error: 'Unauthorized order access.' });
    return;
  }

  if (order.payment_method !== 'Easypaisa' && order.payment_method !== 'JazzCash') {
    res.status(400).json({ error: 'Transaction references only apply to Easypaisa or JazzCash orders.' });
    return;
  }

  if (order.status === 'Rejected' || order.status === 'Cancelled') {
    res.status(409).json({ error: `Cannot submit payment reference for a ${String(order.status)} order.` });
    return;
  }

  if (order.payment_status === 'Verified' || order.payment_status === 'Refunded') {
    res.status(409).json({ error: `Payment is already ${String(order.payment_status)}.` });
    return;
  }

  const now = new Date().toISOString();

  const submitTx = db.transaction(() => {
    const duplicateTid = db
      .prepare("SELECT order_number FROM payments WHERE LOWER(transaction_reference) = LOWER(?) AND order_id != ? AND status IN ('Submitted', 'Verified') LIMIT 1")
      .get(cleanRef, Number(order.id)) as { order_number: string } | undefined;

    if (duplicateTid) {
      return { conflict: `Transaction reference ${cleanRef} has already been used on order ${duplicateTid.order_number}.` };
    }

    db.prepare(`
      UPDATE payments
      SET transaction_reference = ?, status = 'Submitted', updated_at = ?
      WHERE order_id = ? AND status IN ('Pending', 'Submitted', 'Failed')
    `).run(cleanRef, now, Number(order.id));

    db.prepare(`
      UPDATE orders SET payment_status = 'Submitted', updated_at = ? WHERE id = ?
    `).run(now, Number(order.id));

    db.prepare(`
      INSERT INTO notifications (recipient_role, order_id, order_number, type, title, message, is_read, created_at)
      VALUES ('owner', ?, ?, 'payment_submitted', ?, ?, 0, ?)
    `).run(
      Number(order.id),
      orderNumber,
      `Payment Reference Submitted (${orderNumber})`,
      `Table ${order.table_number} submitted ${order.payment_method} reference: ${cleanRef}. Please verify manually.`,
      now
    );

    recordAudit(`table:${String(order.table_number)}`, 'payment_reference_submitted', 'payment', Number(order.id), {
      orderNumber,
      method: order.payment_method,
      transactionReference: cleanRef,
    });

    return { conflict: null };
  });

  const outcome = submitTx.immediate();
  if (outcome.conflict) {
    res.status(409).json({ error: outcome.conflict });
    return;
  }

  res.json({ ok: true, status: 'Submitted', transactionReference: cleanRef });
});

// Gateway Webhook Integration Interface (Pending Merchant Credentials)
publicRouter.post('/payments/webhook/:provider', (req, res) => {
  const provider = req.params.provider.toLowerCase();
  if (provider !== 'easypaisa' && provider !== 'jazzcash') {
    res.status(404).json({ error: 'Unknown payment provider.' });
    return;
  }

  const secretKey =
    provider === 'easypaisa'
      ? (process.env.EASYPAISA_MERCHANT_ID && process.env.EASYPAISA_HASH_KEY ? process.env.EASYPAISA_HASH_KEY : '')
      : (process.env.JAZZCASH_MERCHANT_ID && process.env.JAZZCASH_INTEGRITY_SALT ? process.env.JAZZCASH_INTEGRITY_SALT : '');

  if (!secretKey) {
    res.status(501).json({
      error: `${provider} automatic gateway webhook is not configured yet. Merchant credentials required in environment variables.`,
      mode: 'manual_qr_verification',
      automaticVerificationActive: false,
    });
    return;
  }

  const sigHeader = req.get('x-webhook-signature') || (typeof req.body?.signature === 'string' ? req.body.signature : '');
  const { eventId, orderNumber, transactionReference, amount, status } = req.body ?? {};
  if (!sigHeader || typeof eventId !== 'string' || typeof orderNumber !== 'string' || typeof status !== 'string') {
    res.status(400).json({ error: 'Missing required webhook signature or payload fields.' });
    return;
  }

  const canonicalPayload = JSON.stringify({
    provider,
    eventId,
    orderNumber,
    transactionReference: transactionReference ?? '',
    amount: Number(amount),
    status,
  });
  const expectedSig = crypto.createHmac('sha256', secretKey).update(canonicalPayload).digest('hex');
  if (!safeSecretEquals(expectedSig, sigHeader.trim().toLowerCase())) {
    res.status(403).json({ error: 'Invalid webhook signature.' });
    return;
  }

  const db = getDb();
  const now = new Date().toISOString();

  const txResult = db.transaction(() => {
    const existingEvent = db
      .prepare('SELECT id FROM payment_webhook_events WHERE provider = ? AND event_id = ?')
      .get(provider, eventId);
    if (existingEvent) {
      return { status: 200, body: { ok: true, duplicate: true } };
    }

    const order = db.prepare('SELECT * FROM orders WHERE order_number = ?').get(orderNumber) as Record<string, unknown> | undefined;
    if (!order) {
      return { status: 404, body: { error: 'Order not found.' } };
    }

    const payment = db.prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1').get(Number(order.id)) as
      | Record<string, unknown>
      | undefined;
    if (!payment || String(payment.method).toLowerCase() !== provider) {
      return { status: 400, body: { error: 'Payment record mismatch for provider.' } };
    }

    if (Number(amount) !== Number(payment.amount)) {
      return { status: 400, body: { error: 'Webhook amount mismatch.' } };
    }

    if (payment.status === 'Verified' || payment.status === 'Refunded') {
      return { status: 409, body: { error: `Payment already ${String(payment.status)}.` } };
    }

    const nextPayStatus = status === 'Verified' ? 'Verified' : status === 'Failed' ? 'Failed' : null;
    if (!nextPayStatus) {
      return { status: 400, body: { error: 'Unsupported webhook payment status.' } };
    }

    db.prepare(`
      INSERT INTO payment_webhook_events (provider, event_id, order_number, payload_json, processed_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(provider, eventId, orderNumber, canonicalPayload, now);

    db.prepare(`
      UPDATE payments
      SET status = ?,
          transaction_reference = COALESCE(?, transaction_reference),
          gateway_provider = ?,
          gateway_payload = ?,
          verified_by = CASE WHEN ? = 'Verified' THEN ? ELSE verified_by END,
          verified_at = CASE WHEN ? = 'Verified' THEN ? ELSE verified_at END,
          updated_at = ?
      WHERE id = ?
    `).run(
      nextPayStatus,
      typeof transactionReference === 'string' && transactionReference.trim() ? transactionReference.trim().slice(0, 64) : null,
      `${provider}_webhook`,
      canonicalPayload,
      nextPayStatus,
      `${provider}_webhook`,
      nextPayStatus,
      now,
      now,
      Number(payment.id)
    );

    db.prepare('UPDATE orders SET payment_status = ?, updated_at = ? WHERE id = ?').run(nextPayStatus, now, Number(order.id));
    recordAudit(`${provider}_webhook`, `payment_webhook_${nextPayStatus.toLowerCase()}`, 'payment', Number(payment.id), {
      eventId,
      orderNumber,
      amount,
    });

    return { status: 200, body: { ok: true, status: nextPayStatus } };
  }).immediate();

  res.status(txResult.status).json(txResult.body);
});
