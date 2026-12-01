import crypto from 'crypto';
import express from 'express';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import path from 'path';
import QRCode from 'qrcode';
import {
  type AuthenticatedRequest,
  createSessionForOwner,
  getEnvOwnerPassword,
  getOwnerSetupSecret,
  hashPassword,
  hashSessionToken,
  isOwnerConfigured,
  recordAudit,
  requireOwner,
  safeSecretEquals,
  validateStrongPassword,
  verifyPassword,
} from '../auth.ts';
import { getDb, getUploadsDir } from '../db.ts';
import { formatPktDate, getOperationalDayBoundsPkt } from '../time.ts';

export const ownerRouter = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again later.' },
});

const VALID_TRANSITIONS: Record<string, string[]> = {
  New: ['Accepted', 'Rejected', 'Cancelled'],
  Accepted: ['Preparing', 'Cancelled'],
  Preparing: ['Ready', 'Cancelled'],
  Ready: ['Served', 'Cancelled'],
  Served: ['Completed'],
  Completed: [],
  Rejected: [],
  Cancelled: [],
};

function parsePositiveId(raw: unknown): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function sanitizeImageUrl(raw: unknown): string | null | 'INVALID' {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'string') return 'INVALID';
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.includes('..') || /[\r\n]/.test(trimmed)) return 'INVALID';
  if (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/src/assets/')
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // invalid URL
  }
  return 'INVALID';
}

function escapeCsvCell(val: string | number): string {
  const s = String(val);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

// ---------------- AUTHENTICATION ----------------

ownerRouter.get('/auth/status', (_req, res) => {
  res.json(isOwnerConfigured());
});

ownerRouter.post('/auth/setup', authLimiter, (req, res) => {
  const status = isOwnerConfigured();
  if (status.configured) {
    res.status(409).json({ error: 'Owner account is already configured.' });
    return;
  }

  const configuredSecret = getOwnerSetupSecret();
  if (!configuredSecret) {
    recordAudit('anonymous', 'owner_setup_blocked_no_secret', 'owner', null);
    res.status(403).json({
      error: 'Owner initialization is locked. Set OWNER_SETUP_SECRET (min 12 chars) or OWNER_PASSWORD in server environment variables.',
    });
    return;
  }

  const { email, name, password, setupSecret } = req.body ?? {};
  if (typeof setupSecret !== 'string' || !setupSecret.trim() || !safeSecretEquals(configuredSecret, setupSecret.trim())) {
    recordAudit('anonymous', 'owner_setup_invalid_secret', 'owner', null);
    res.status(403).json({ error: 'Invalid deployment setup secret.' });
    return;
  }

  const cleanEmail =
    typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      ? email.trim().toLowerCase().slice(0, 120)
      : 'owner@bitehub.pk';
  const cleanName = typeof name === 'string' && name.trim() ? name.trim().slice(0, 80) : 'BITE HUB Owner';

  const passwordErr = validateStrongPassword(password);
  if (passwordErr) {
    res.status(400).json({ error: passwordErr });
    return;
  }

  const db = getDb();
  const now = new Date().toISOString();
  const passHash = hashPassword(password);

  try {
    const created = db.transaction(() => {
      const existingCount = (db.prepare('SELECT COUNT(*) as c FROM owners').get() as { c: number }).c;
      if (existingCount > 0 || getEnvOwnerPassword()) {
        return null;
      }
      const info = db
        .prepare('INSERT INTO owners (email, name, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
        .run(cleanEmail, cleanName, passHash, now, now);
      const ownerId = Number(info.lastInsertRowid);
      const session = createSessionForOwner(ownerId);
      recordAudit(cleanEmail, 'owner_setup_completed', 'owner', ownerId);
      return { ownerId, session };
    }).immediate();

    if (!created) {
      res.status(409).json({ error: 'Owner account is already configured.' });
      return;
    }

    res.status(201).json({
      token: created.session.token,
      expiresAt: created.session.expiresAt,
      owner: { id: created.ownerId, email: cleanEmail, name: cleanName },
    });
  } catch {
    res.status(409).json({ error: 'Owner account could not be initialized (already exists).' });
  }
});

ownerRouter.post('/auth/login', authLimiter, (req, res) => {
  const { password } = req.body ?? {};
  if (typeof password !== 'string' || !password) {
    res.status(400).json({ error: 'Password is required.' });
    return;
  }

  const db = getDb();
  const envPass = getEnvOwnerPassword();
  let owner = db.prepare('SELECT * FROM owners LIMIT 1').get() as
    | { id: number; email: string; name: string; password_hash: string }
    | undefined;

  if (envPass) {
    if (!safeSecretEquals(envPass, password)) {
      recordAudit('anonymous', 'owner_login_failed', 'owner', null);
      res.status(401).json({ error: 'Invalid Owner password.' });
      return;
    }
    if (!owner) {
      const now = new Date().toISOString();
      const resInsert = db
        .prepare('INSERT INTO owners (email, name, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
        .run('owner@bitehub.pk', 'BITE HUB Owner', hashPassword(envPass), now, now);
      owner = { id: Number(resInsert.lastInsertRowid), email: 'owner@bitehub.pk', name: 'BITE HUB Owner', password_hash: '' };
    }
  } else {
    if (!owner) {
      res.status(400).json({ error: 'Owner account has not been initialized yet.' });
      return;
    }
    if (!verifyPassword(password, owner.password_hash)) {
      recordAudit(owner.email, 'owner_login_failed', 'owner', owner.id);
      res.status(401).json({ error: 'Invalid Owner password.' });
      return;
    }
  }

  const session = createSessionForOwner(owner.id);
  recordAudit(owner.email, 'owner_login', 'owner', owner.id);
  res.json({
    token: session.token,
    expiresAt: session.expiresAt,
    owner: { id: owner.id, email: owner.email, name: owner.name },
  });
});

ownerRouter.post('/auth/logout', requireOwner, (req: AuthenticatedRequest, res) => {
  const rawToken = req.headers.authorization?.slice('Bearer '.length).trim();
  if (rawToken) {
    const db = getDb();
    db.prepare('DELETE FROM owner_sessions WHERE token_hash = ?').run(hashSessionToken(rawToken));
  }
  recordAudit(req.owner?.email ?? 'owner', 'owner_logout', 'owner', req.owner?.id ?? null);
  res.json({ ok: true });
});

ownerRouter.get('/auth/me', requireOwner, (req: AuthenticatedRequest, res) => {
  res.json({ owner: req.owner, envControlled: Boolean(getEnvOwnerPassword()) });
});

ownerRouter.post('/auth/change-password', requireOwner, (req: AuthenticatedRequest, res) => {
  if (getEnvOwnerPassword()) {
    res.status(400).json({ error: 'Password is managed via the OWNER_PASSWORD server environment variable.' });
    return;
  }
  const { currentPassword, newPassword } = req.body ?? {};
  if (typeof currentPassword !== 'string') {
    res.status(400).json({ error: 'Current password is required.' });
    return;
  }
  const passwordErr = validateStrongPassword(newPassword);
  if (passwordErr) {
    res.status(400).json({ error: passwordErr });
    return;
  }

  const db = getDb();
  const owner = db.prepare('SELECT * FROM owners WHERE id = ?').get(req.owner!.id) as { id: number; password_hash: string } | undefined;
  if (!owner || !verifyPassword(currentPassword, owner.password_hash)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }

  const newHash = hashPassword(newPassword);
  const currentRawToken = req.headers.authorization?.slice('Bearer '.length).trim() ?? '';
  const currentTokenHash = currentRawToken ? hashSessionToken(currentRawToken) : '';

  db.transaction(() => {
    db.prepare('UPDATE owners SET password_hash = ?, updated_at = ? WHERE id = ?').run(newHash, new Date().toISOString(), owner.id);
    if (currentTokenHash) {
      db.prepare('DELETE FROM owner_sessions WHERE owner_id = ? AND token_hash != ?').run(owner.id, currentTokenHash);
    }
    recordAudit(req.owner!.email, 'owner_password_changed', 'owner', owner.id);
  })();
  res.json({ ok: true });
});

// All routes below require authenticated Owner
ownerRouter.use(requireOwner);

// ---------------- DASHBOARD OVERVIEW ----------------

ownerRouter.get('/dashboard', (_req, res) => {
  const db = getDb();
  const { startIso, endIso, labelDate } = getOperationalDayBoundsPkt();

  const todayStats = db
    .prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN o.status NOT IN ('Rejected', 'Cancelled') THEN 1 ELSE 0 END), 0) as today_orders,
        COALESCE(SUM(CASE WHEN o.status NOT IN ('Rejected', 'Cancelled') THEN MAX(0, o.total_amount - COALESCE(p.refund_total, 0)) ELSE 0 END), 0) as today_sales
      FROM orders o
      LEFT JOIN (
        SELECT order_id, COALESCE(SUM(refund_amount), 0) as refund_total
        FROM payments
        GROUP BY order_id
      ) p ON p.order_id = o.id
      WHERE o.created_at >= ? AND o.created_at <= ?
    `)
    .get(startIso, endIso) as { today_orders: number; today_sales: number };

  const totalRevRow = db
    .prepare(`
      SELECT COALESCE(SUM(MAX(0, o.total_amount - COALESCE(p.refund_total, 0))), 0) as total_revenue
      FROM orders o
      LEFT JOIN (
        SELECT order_id, COALESCE(SUM(refund_amount), 0) as refund_total
        FROM payments
        GROUP BY order_id
      ) p ON p.order_id = o.id
      WHERE o.status NOT IN ('Rejected', 'Cancelled')
    `)
    .get() as { total_revenue: number };

  const statusCountsRows = db
    .prepare('SELECT status, COUNT(*) as count FROM orders GROUP BY status')
    .all() as Array<{ status: string; count: number }>;

  const statusMap = new Map(statusCountsRows.map((r) => [r.status, r.count]));
  const pendingOrders = (statusMap.get('New') ?? 0) + (statusMap.get('Accepted') ?? 0);
  const preparingOrders = statusMap.get('Preparing') ?? 0;
  const readyOrders = statusMap.get('Ready') ?? 0;
  const servedOrders = statusMap.get('Served') ?? 0;
  const completedOrders = statusMap.get('Completed') ?? 0;

  const activeTablesRow = db
    .prepare(`
      SELECT COUNT(DISTINCT table_number) as active_tables
      FROM orders
      WHERE status IN ('New', 'Accepted', 'Preparing', 'Ready', 'Served')
    `)
    .get() as { active_tables: number };

  const totalTablesRow = db.prepare('SELECT COUNT(*) as c FROM dining_tables WHERE is_active = 1').get() as { c: number };

  const recentOrders = db
    .prepare('SELECT id, order_number, table_number, status, total_amount, payment_method, payment_status, created_at FROM orders ORDER BY id DESC LIMIT 8')
    .all();

  const recentPayments = db
    .prepare('SELECT id, order_number, method, amount, transaction_reference, status, created_at FROM payments ORDER BY id DESC LIMIT 8')
    .all();

  const bestSelling = db
    .prepare(`
      SELECT oi.product_name, SUM(oi.quantity) as total_qty, SUM(oi.line_total) as total_sales
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE o.status NOT IN ('Rejected', 'Cancelled')
      GROUP BY oi.product_name
      ORDER BY total_qty DESC, total_sales DESC
      LIMIT 6
    `)
    .all();

  // Last 7 PKT days sales series from real orders (excluding rejected/cancelled and net of refunds)
  const salesChart: Array<{ date: string; sales: number; orders: number }> = [];
  const baseDate = new Date(`${labelDate}T12:00:00+05:00`);
  for (let i = 6; i >= 0; i--) {
    const d = new Date(baseDate.getTime() - i * 86400 * 1000);
    const dStr = formatPktDate(d);
    const bounds = getOperationalDayBoundsPkt(dStr);
    const row = db
      .prepare(`
        SELECT
          COALESCE(SUM(CASE WHEN o.status NOT IN ('Rejected', 'Cancelled') THEN 1 ELSE 0 END), 0) as orders,
          COALESCE(SUM(CASE WHEN o.status NOT IN ('Rejected', 'Cancelled') THEN MAX(0, o.total_amount - COALESCE(p.refund_total, 0)) ELSE 0 END), 0) as sales
        FROM orders o
        LEFT JOIN (
          SELECT order_id, COALESCE(SUM(refund_amount), 0) as refund_total
          FROM payments
          GROUP BY order_id
        ) p ON p.order_id = o.id
        WHERE o.created_at >= ? AND o.created_at <= ?
      `)
      .get(bounds.startIso, bounds.endIso) as { orders: number; sales: number };
    salesChart.push({ date: dStr, sales: row.sales, orders: row.orders });
  }

  const unreadNotifications = (
    db.prepare("SELECT COUNT(*) as c FROM notifications WHERE recipient_role = 'owner' AND is_read = 0").get() as { c: number }
  ).c;

  res.json({
    pktDate: labelDate,
    metrics: {
      todaySales: todayStats.today_sales,
      todayOrders: todayStats.today_orders,
      totalRevenue: totalRevRow.total_revenue,
      pendingOrders,
      preparingOrders,
      readyOrders,
      servedOrders,
      completedOrders,
      activeTables: activeTablesRow.active_tables,
      totalTables: totalTablesRow.c,
      unreadNotifications,
    },
    recentOrders,
    recentPayments,
    bestSelling,
    salesChart,
  });
});

// ---------------- NOTIFICATIONS ----------------

ownerRouter.get('/notifications', (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM notifications WHERE recipient_role = 'owner' ORDER BY id DESC LIMIT 40")
    .all();
  res.json({ notifications: rows });
});

ownerRouter.post('/notifications/read', (req, res) => {
  const db = getDb();
  const { id } = req.body ?? {};
  if (id) {
    db.prepare("UPDATE notifications SET is_read = 1 WHERE id = ? AND recipient_role = 'owner'").run(Number(id));
  } else {
    db.prepare("UPDATE notifications SET is_read = 1 WHERE recipient_role = 'owner'").run();
  }
  res.json({ ok: true });
});

// ---------------- ORDER MANAGEMENT ----------------

ownerRouter.get('/orders', (req, res) => {
  const db = getDb();
  const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const date = typeof req.query.date === 'string' ? req.query.date.trim() : '';

  const clauses: string[] = [];
  const params: unknown[] = [];

  if (status && status !== 'All') {
    clauses.push('o.status = ?');
    params.push(status);
  }
  if (search) {
    clauses.push('(o.order_number LIKE ? OR CAST(o.table_number AS TEXT) = ?)');
    params.push(`%${search}%`, search);
  }
  if (date) {
    const bounds = getOperationalDayBoundsPkt(date);
    clauses.push('o.created_at >= ? AND o.created_at <= ?');
    params.push(bounds.startIso, bounds.endIso);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const orders = db
    .prepare(`SELECT o.* FROM orders o ${whereSql} ORDER BY o.id DESC LIMIT 150`)
    .all(...params) as Array<Record<string, unknown>>;

  const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
  const getHistory = db.prepare('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY id ASC');
  const getPayment = db.prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1');

  const fullOrders = orders.map((o) => {
    const oid = Number(o.id);
    const items = (getItems.all(oid) as Array<Record<string, unknown>>).map((i) => ({
      ...i,
      addons: JSON.parse(String(i.addons_json || '[]')),
    }));
    const history = getHistory.all(oid);
    const payment = getPayment.get(oid);
    const { order_access_token: _omit, ...safeOrder } = o;
    return { ...safeOrder, items, history, payment };
  });

  res.json({ orders: fullOrders });
});

ownerRouter.post('/orders/:id/transition', (req: AuthenticatedRequest, res) => {
  const orderId = parsePositiveId(req.params.id);
  if (!orderId) {
    res.status(400).json({ error: 'Invalid order ID.' });
    return;
  }

  const { targetStatus, reason, note } = req.body ?? {};
  const nextStatus = typeof targetStatus === 'string' ? targetStatus.trim() : '';

  const cleanReason = typeof reason === 'string' ? reason.trim().slice(0, 300) : '';
  if ((nextStatus === 'Rejected' || nextStatus === 'Cancelled') && !cleanReason) {
    res.status(400).json({ error: `A reason is required when marking an order as ${nextStatus}.` });
    return;
  }

  const db = getDb();
  const now = new Date().toISOString();
  const cleanNote = typeof note === 'string' ? note.trim().slice(0, 300) : '';

  const txResult = db.transaction(() => {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<string, unknown> | undefined;
    if (!order) {
      return { status: 404, body: { error: 'Order not found.' } };
    }

    const currentStatus = String(order.status);
    const allowed = VALID_TRANSITIONS[currentStatus] ?? [];
    if (!allowed.includes(nextStatus)) {
      return { status: 400, body: { error: `Cannot transition order from ${currentStatus} to ${nextStatus}.` } };
    }

    db.prepare(`
      UPDATE orders
      SET status = ?,
          rejection_reason = CASE WHEN ? = 'Rejected' THEN ? ELSE rejection_reason END,
          cancellation_reason = CASE WHEN ? = 'Cancelled' THEN ? ELSE cancellation_reason END,
          updated_at = ?
      WHERE id = ?
    `).run(nextStatus, nextStatus, cleanReason || null, nextStatus, cleanReason || null, now, orderId);

    db.prepare(`
      INSERT INTO order_status_history (order_id, from_status, to_status, note, changed_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(orderId, currentStatus, nextStatus, cleanReason || cleanNote || null, req.owner?.email ?? 'owner', now);

    const statusMsgMap: Record<string, string> = {
      Accepted: 'Your order has been accepted by BITE HUB.',
      Preparing: 'Your food is now being freshly prepared.',
      Ready: 'Your order is ready and coming to your table.',
      Served: 'Your order has been served. Enjoy your meal!',
      Completed: 'Your order is completed. Thank you for dining at BITE HUB.',
      Rejected: `Order rejected: ${cleanReason}`,
      Cancelled: `Order cancelled: ${cleanReason}`,
    };

    db.prepare(`
      INSERT INTO notifications (recipient_role, order_id, order_number, type, title, message, is_read, created_at)
      VALUES ('customer', ?, ?, ?, ?, ?, 0, ?)
    `).run(
      orderId,
      String(order.order_number),
      'order_status',
      `Order ${nextStatus}`,
      statusMsgMap[nextStatus] ?? `Order updated to ${nextStatus}`,
      now
    );

    if (nextStatus === 'Cancelled') {
      db.prepare(`
        INSERT INTO notifications (recipient_role, order_id, order_number, type, title, message, is_read, created_at)
        VALUES ('owner', ?, ?, 'order_cancelled', ?, ?, 0, ?)
      `).run(
        orderId,
        String(order.order_number),
        `Order ${String(order.order_number)} Cancelled`,
        `Table ${order.table_number} order cancelled: ${cleanReason}`,
        now
      );
    }

    recordAudit(req.owner?.email ?? 'owner', `order_status_${nextStatus.toLowerCase()}`, 'order', orderId, {
      orderNumber: order.order_number,
      from: currentStatus,
      to: nextStatus,
      reason: cleanReason || undefined,
    });

    return { status: 200, body: { ok: true, status: nextStatus } };
  }).immediate();

  res.status(txResult.status).json(txResult.body);
});

// ---------------- MENU MANAGEMENT ----------------

ownerRouter.get('/menu', (_req, res) => {
  const db = getDb();
  const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all();
  const products = db.prepare('SELECT * FROM products ORDER BY sort_order ASC, id ASC').all() as Array<Record<string, unknown>>;
  const variants = db.prepare('SELECT * FROM product_variants ORDER BY sort_order ASC, id ASC').all() as Array<Record<string, unknown>>;
  const addons = db.prepare('SELECT * FROM product_addons ORDER BY sort_order ASC, id ASC').all() as Array<Record<string, unknown>>;

  const enrichedProducts = products.map((p) => {
    const pid = Number(p.id);
    const cid = Number(p.category_id);
    return {
      ...p,
      is_available: Boolean(p.is_available),
      needs_clarification: Boolean(p.needs_clarification),
      allow_instructions: Boolean(p.allow_instructions),
      variants: variants.filter((v) => Number(v.product_id) === pid).map((v) => ({ ...v, is_available: Boolean(v.is_available) })),
      addons: addons.filter((a) => Number(a.product_id) === pid || (a.product_id === null && Number(a.category_id) === cid)),
    };
  });

  res.json({ categories, products: enrichedProducts, addons });
});

ownerRouter.post('/categories', (req: AuthenticatedRequest, res) => {
  const { name, description, sortOrder } = req.body ?? {};
  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  const cleanName = name.trim().slice(0, 80);
  const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `cat-${Date.now()}`;
  const db = getDb();
  const info = db
    .prepare('INSERT INTO categories (slug, name, description, sort_order, is_active) VALUES (?, ?, ?, ?, 1)')
    .run(`${slug}-${crypto.randomBytes(2).toString('hex')}`, cleanName, typeof description === 'string' ? description.trim() || null : null, Number(sortOrder) || 99);
  recordAudit(req.owner!.email, 'category_created', 'category', Number(info.lastInsertRowid), { name: cleanName });
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

ownerRouter.put('/categories/:id', (req: AuthenticatedRequest, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid category ID.' });
    return;
  }
  const { name, description, sortOrder, isActive } = req.body ?? {};
  const db = getDb();
  db.prepare(`
    UPDATE categories
    SET name = COALESCE(?, name),
        description = ?,
        sort_order = COALESCE(?, sort_order),
        is_active = COALESCE(?, is_active)
    WHERE id = ?
  `).run(
    typeof name === 'string' && name.trim() ? name.trim().slice(0, 80) : null,
    typeof description === 'string' ? description.trim().slice(0, 400) || null : null,
    sortOrder !== undefined && Number.isFinite(Number(sortOrder)) ? Number(sortOrder) : null,
    isActive !== undefined ? (isActive ? 1 : 0) : null,
    id
  );
  recordAudit(req.owner!.email, 'category_updated', 'category', id);
  res.json({ ok: true });
});

ownerRouter.post('/products', (req: AuthenticatedRequest, res) => {
  const {
    categoryId,
    name,
    description,
    imageUrl,
    basePrice,
    costPrice,
    isAvailable,
    allowInstructions,
    variants,
  } = req.body ?? {};

  const catId = parsePositiveId(categoryId);
  if (!catId || typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'Valid category and product name are required.' });
    return;
  }

  const sanitizedImg = sanitizeImageUrl(imageUrl);
  if (sanitizedImg === 'INVALID') {
    res.status(400).json({ error: 'Invalid image URL. Only uploaded local images or HTTPS image URLs are allowed.' });
    return;
  }

  const parsedBase = basePrice !== null && basePrice !== undefined && basePrice !== '' ? Number(basePrice) : null;
  const parsedCost = costPrice !== null && costPrice !== undefined && costPrice !== '' ? Number(costPrice) : null;
  if ((parsedBase !== null && (!Number.isFinite(parsedBase) || parsedBase < 0)) || (parsedCost !== null && (!Number.isFinite(parsedCost) || parsedCost < 0))) {
    res.status(400).json({ error: 'Prices must be non-negative numbers.' });
    return;
  }

  const db = getDb();
  const catExists = db.prepare('SELECT id FROM categories WHERE id = ?').get(catId);
  if (!catExists) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }

  const now = new Date().toISOString();

  const productId = db.transaction(() => {
    const info = db
      .prepare(`
        INSERT INTO products (
          category_id, name, description, image_url, image_status, base_price, cost_price,
          is_available, needs_clarification, clarification_note, allow_instructions,
          sort_order, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, 99, ?, ?)
      `)
      .run(
        catId,
        name.trim().slice(0, 120),
        typeof description === 'string' ? description.trim().slice(0, 500) || null : null,
        sanitizedImg,
        sanitizedImg ? 'supplied' : 'awaiting_owner',
        parsedBase,
        parsedCost,
        isAvailable === false ? 0 : 1,
        allowInstructions === false ? 0 : 1,
        now,
        now
      );
    const pid = Number(info.lastInsertRowid);

    if (Array.isArray(variants)) {
      const insVar = db.prepare(
        'INSERT INTO product_variants (product_id, name, price, cost_price, is_available, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
      );
      variants.forEach((v: Record<string, unknown>, idx: number) => {
        if (typeof v.name === 'string' && v.name.trim() && Number.isFinite(Number(v.price)) && Number(v.price) >= 0) {
          insVar.run(
            pid,
            v.name.trim().slice(0, 60),
            Number(v.price),
            v.cost_price !== null && v.cost_price !== undefined && v.cost_price !== '' && Number.isFinite(Number(v.cost_price)) && Number(v.cost_price) >= 0
              ? Number(v.cost_price)
              : null,
            v.is_available === false ? 0 : 1,
            idx + 1
          );
        }
      });
    }
    return pid;
  })();

  recordAudit(req.owner!.email, 'product_created', 'product', productId, { name });
  res.status(201).json({ id: productId });
});

ownerRouter.put('/products/:id', (req: AuthenticatedRequest, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }

  const {
    categoryId,
    name,
    description,
    imageUrl,
    basePrice,
    costPrice,
    isAvailable,
    needsClarification,
    allowInstructions,
    variants,
  } = req.body ?? {};

  const sanitizedImg = sanitizeImageUrl(imageUrl);
  if (sanitizedImg === 'INVALID') {
    res.status(400).json({ error: 'Invalid image URL. Only uploaded local images or HTTPS image URLs are allowed.' });
    return;
  }

  const parsedBase = basePrice !== null && basePrice !== undefined && basePrice !== '' ? Number(basePrice) : null;
  const parsedCost = costPrice !== null && costPrice !== undefined && costPrice !== '' ? Number(costPrice) : null;
  if ((parsedBase !== null && (!Number.isFinite(parsedBase) || parsedBase < 0)) || (parsedCost !== null && (!Number.isFinite(parsedCost) || parsedCost < 0))) {
    res.status(400).json({ error: 'Prices must be non-negative numbers.' });
    return;
  }

  const db = getDb();
  const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const catId = categoryId !== undefined && categoryId !== null ? parsePositiveId(categoryId) : null;
  if (categoryId !== undefined && categoryId !== null && !catId) {
    res.status(400).json({ error: 'Invalid category ID.' });
    return;
  }

  const now = new Date().toISOString();

  db.transaction(() => {
    db.prepare(`
      UPDATE products
      SET category_id = COALESCE(?, category_id),
          name = COALESCE(?, name),
          description = ?,
          image_url = ?,
          image_status = ?,
          base_price = ?,
          cost_price = ?,
          is_available = ?,
          needs_clarification = ?,
          clarification_note = CASE WHEN ? = 0 THEN NULL ELSE clarification_note END,
          allow_instructions = ?,
          updated_at = ?
      WHERE id = ?
    `).run(
      catId,
      typeof name === 'string' && name.trim() ? name.trim().slice(0, 120) : null,
      typeof description === 'string' ? description.trim().slice(0, 500) || null : null,
      sanitizedImg,
      sanitizedImg ? 'supplied' : 'awaiting_owner',
      parsedBase,
      parsedCost,
      isAvailable === false ? 0 : 1,
      needsClarification ? 1 : 0,
      needsClarification ? 1 : 0,
      allowInstructions === false ? 0 : 1,
      now,
      id
    );

    if (Array.isArray(variants)) {
      db.prepare('DELETE FROM product_variants WHERE product_id = ?').run(id);
      const insVar = db.prepare(
        'INSERT INTO product_variants (product_id, name, price, cost_price, is_available, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
      );
      variants.forEach((v: Record<string, unknown>, idx: number) => {
        if (typeof v.name === 'string' && v.name.trim() && Number.isFinite(Number(v.price)) && Number(v.price) >= 0) {
          insVar.run(
            id,
            v.name.trim().slice(0, 60),
            Number(v.price),
            v.cost_price !== null && v.cost_price !== undefined && v.cost_price !== '' && Number.isFinite(Number(v.cost_price)) && Number(v.cost_price) >= 0
              ? Number(v.cost_price)
              : null,
            v.is_available === false ? 0 : 1,
            idx + 1
          );
        }
      });
    }
  })();

  recordAudit(req.owner!.email, 'product_updated', 'product', id, { name });
  res.json({ ok: true });
});

ownerRouter.patch('/products/:id/availability', (req: AuthenticatedRequest, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }
  const { isAvailable } = req.body ?? {};
  const db = getDb();
  db.prepare('UPDATE products SET is_available = ?, updated_at = ? WHERE id = ?').run(isAvailable ? 1 : 0, new Date().toISOString(), id);
  recordAudit(req.owner!.email, 'product_availability_toggled', 'product', id, { isAvailable: Boolean(isAvailable) });
  res.json({ ok: true });
});

ownerRouter.delete('/products/:id', (req: AuthenticatedRequest, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }
  const db = getDb();
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  recordAudit(req.owner!.email, 'product_deleted', 'product', id);
  res.json({ ok: true });
});

ownerRouter.post('/addons', (req: AuthenticatedRequest, res) => {
  const { productId, categoryId, name, price } = req.body ?? {};
  if (typeof name !== 'string' || !name.trim() || !Number.isFinite(Number(price)) || Number(price) < 0) {
    res.status(400).json({ error: 'Add-on name and non-negative price are required.' });
    return;
  }
  const db = getDb();
  const info = db
    .prepare('INSERT INTO product_addons (product_id, category_id, name, price, is_available, sort_order) VALUES (?, ?, ?, ?, 1, 1)')
    .run(productId ? parsePositiveId(productId) : null, categoryId ? parsePositiveId(categoryId) : null, name.trim().slice(0, 80), Number(price));
  recordAudit(req.owner!.email, 'addon_created', 'addon', Number(info.lastInsertRowid), { name, price });
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

ownerRouter.delete('/addons/:id', (req: AuthenticatedRequest, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid add-on ID.' });
    return;
  }
  const db = getDb();
  db.prepare('DELETE FROM product_addons WHERE id = ?').run(id);
  recordAudit(req.owner!.email, 'addon_deleted', 'addon', id);
  res.json({ ok: true });
});

ownerRouter.post('/upload-image', (req: AuthenticatedRequest, res) => {
  const { dataUrl, filename } = req.body ?? {};
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    res.status(400).json({ error: 'Valid image data URL is required.' });
    return;
  }

  const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    res.status(400).json({ error: 'Only JPEG, PNG, and WEBP images are supported.' });
    return;
  }

  const declaredSubtype = match[1].toLowerCase();
  const base64Body = match[2];
  if (base64Body.length > 3_600_000) {
    res.status(400).json({ error: 'Image file size must be under 2.5 MB.' });
    return;
  }

  const buffer = Buffer.from(base64Body, 'base64');
  if (buffer.length < 12 || buffer.length > 2.5 * 1024 * 1024) {
    res.status(400).json({ error: 'Image file size must be between 12 bytes and 2.5 MB.' });
    return;
  }

  // Strictly verify magic bytes AND ensure content matches declared MIME subtype
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  const mimeMatches =
    ((declaredSubtype === 'jpeg' || declaredSubtype === 'jpg') && isJpeg) ||
    (declaredSubtype === 'png' && isPng) ||
    (declaredSubtype === 'webp' && isWebp);

  if (!mimeMatches) {
    res.status(400).json({ error: 'File contents do not match the declared JPEG, PNG, or WEBP image format.' });
    return;
  }

  const ext = isPng ? 'png' : isWebp ? 'webp' : 'jpg';
  const cleanedBase = (typeof filename === 'string' ? filename : 'menu_item')
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 40) || 'menu_item';
  const outName = `${cleanedBase}_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
  const uploadsDir = getUploadsDir();
  fs.mkdirSync(uploadsDir, { recursive: true });
  const resolvedOut = path.resolve(uploadsDir, outName);

  if (!resolvedOut.startsWith(uploadsDir + path.sep)) {
    res.status(400).json({ error: 'Invalid upload path.' });
    return;
  }

  fs.writeFileSync(resolvedOut, buffer);
  recordAudit(req.owner!.email, 'menu_image_uploaded', 'upload', outName, { bytes: buffer.length, ext });
  res.json({ url: `/uploads/${outName}` });
});

// ---------------- TABLE & QR MANAGEMENT ----------------

ownerRouter.get('/tables', async (req, res) => {
  const db = getDb();
  const tables = db.prepare('SELECT * FROM dining_tables ORDER BY table_number ASC').all() as Array<{
    id: number;
    table_number: number;
    label: string;
    qr_token: string;
    capacity: number;
    is_active: number;
  }>;

  const activeOrders = db
    .prepare(`
      SELECT id, order_number, table_number, status, total_amount, payment_status, created_at
      FROM orders
      WHERE status IN ('New', 'Accepted', 'Preparing', 'Ready', 'Served')
      ORDER BY id DESC
    `)
    .all() as Array<Record<string, unknown>>;

  const baseUrl =
    process.env.APP_URL?.trim() && process.env.APP_URL !== 'MY_APP_URL'
      ? process.env.APP_URL.replace(/\/$/, '')
      : `${req.protocol}://${req.get('host')}`;

  const result = await Promise.all(
    tables.map(async (t) => {
      const tableUrl = `${baseUrl}/?table=${t.table_number}&token=${encodeURIComponent(t.qr_token)}`;
      const qrDataUrl = await QRCode.toDataURL(tableUrl, {
        width: 360,
        margin: 2,
        color: { dark: '#111111', light: '#F7F4EC' },
      });
      const qrSvg = await QRCode.toString(tableUrl, {
        type: 'svg',
        margin: 2,
        color: { dark: '#111111', light: '#F7F4EC' },
      });
      const tableOrders = activeOrders.filter((o) => Number(o.table_number) === t.table_number);
      return {
        ...t,
        is_active: Boolean(t.is_active),
        qrUrl: tableUrl,
        qrDataUrl,
        qrSvg,
        occupied: tableOrders.length > 0,
        activeOrders: tableOrders,
      };
    })
  );

  res.json({ tables: result });
});

ownerRouter.post('/tables', (req: AuthenticatedRequest, res) => {
  const { tableNumber, label, capacity } = req.body ?? {};
  const num = Number(tableNumber);
  if (!Number.isInteger(num) || num <= 0) {
    res.status(400).json({ error: 'Valid positive table number is required.' });
    return;
  }

  const db = getDb();
  const now = new Date().toISOString();
  const token = `BH-T${num}-${crypto.randomBytes(12).toString('hex').toUpperCase()}`;
  try {
    const info = db
      .prepare('INSERT INTO dining_tables (table_number, label, qr_token, capacity, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)')
      .run(num, typeof label === 'string' && label.trim() ? label.trim().slice(0, 40) : `Table ${num}`, token, Number(capacity) || 4, now, now);
    recordAudit(req.owner!.email, 'table_created', 'table', Number(info.lastInsertRowid), { tableNumber: num });
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch {
    res.status(409).json({ error: `Table ${num} already exists.` });
  }
});

ownerRouter.put('/tables/:id', (req: AuthenticatedRequest, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid table ID.' });
    return;
  }
  const { label, capacity, isActive } = req.body ?? {};
  const db = getDb();
  db.prepare(`
    UPDATE dining_tables
    SET label = COALESCE(?, label),
        capacity = COALESCE(?, capacity),
        is_active = COALESCE(?, is_active),
        updated_at = ?
    WHERE id = ?
  `).run(
    typeof label === 'string' && label.trim() ? label.trim().slice(0, 40) : null,
    capacity !== undefined && Number.isInteger(Number(capacity)) && Number(capacity) > 0 ? Number(capacity) : null,
    isActive !== undefined ? (isActive ? 1 : 0) : null,
    new Date().toISOString(),
    id
  );
  recordAudit(req.owner!.email, 'table_updated', 'table', id);
  res.json({ ok: true });
});

ownerRouter.post('/tables/:id/regenerate-qr', (req: AuthenticatedRequest, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid table ID.' });
    return;
  }
  const db = getDb();
  const table = db.prepare('SELECT table_number FROM dining_tables WHERE id = ?').get(id) as { table_number: number } | undefined;
  if (!table) {
    res.status(404).json({ error: 'Table not found.' });
    return;
  }
  const newToken = `BH-T${table.table_number}-${crypto.randomBytes(12).toString('hex').toUpperCase()}`;
  db.prepare('UPDATE dining_tables SET qr_token = ?, updated_at = ? WHERE id = ?').run(newToken, new Date().toISOString(), id);
  recordAudit(req.owner!.email, 'table_qr_regenerated', 'table', id, { tableNumber: table.table_number });
  res.json({ ok: true, qr_token: newToken });
});

// ---------------- PAYMENT MANAGEMENT ----------------

ownerRouter.get('/payments', (req, res) => {
  const db = getDb();
  const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const where = status && status !== 'All' ? 'WHERE p.status = ?' : '';
  const params = status && status !== 'All' ? [status] : [];
  const payments = db
    .prepare(`
      SELECT p.*, o.table_number, o.status as order_status
      FROM payments p
      JOIN orders o ON o.id = p.order_id
      ${where}
      ORDER BY p.id DESC
      LIMIT 150
    `)
    .all(...params);
  res.json({ payments });
});

ownerRouter.post('/payments/:id/verify', (req: AuthenticatedRequest, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid payment ID.' });
    return;
  }
  const { transactionReference } = req.body ?? {};
  const db = getDb();
  const now = new Date().toISOString();

  const txResult = db.transaction(() => {
    const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!payment) {
      return { status: 404, body: { error: 'Payment record not found.' } };
    }

    if (payment.status === 'Verified' || payment.status === 'Refunded') {
      return { status: 409, body: { error: `Payment is already ${String(payment.status)}.` } };
    }

    const order = db.prepare('SELECT id, status FROM orders WHERE id = ?').get(Number(payment.order_id)) as
      | { id: number; status: string }
      | undefined;
    if (!order || order.status === 'Rejected' || order.status === 'Cancelled') {
      return { status: 409, body: { error: `Cannot verify payment for a ${order?.status ?? 'missing'} order.` } };
    }

    const cleanRef =
      typeof transactionReference === 'string' && transactionReference.trim()
        ? transactionReference.trim().slice(0, 64)
        : (payment.transaction_reference as string | null);

    if (cleanRef && (payment.method === 'Easypaisa' || payment.method === 'JazzCash')) {
      const dupVerified = db
        .prepare("SELECT order_number FROM payments WHERE LOWER(transaction_reference) = LOWER(?) AND id != ? AND status = 'Verified' LIMIT 1")
        .get(cleanRef, id) as { order_number: string } | undefined;
      if (dupVerified) {
        return {
          status: 409,
          body: { error: `Transaction reference ${cleanRef} is already verified on order ${dupVerified.order_number}.` },
        };
      }
    }

    db.prepare(`
      UPDATE payments
      SET status = 'Verified', transaction_reference = ?, verified_by = ?, verified_at = ?, updated_at = ?
      WHERE id = ?
    `).run(cleanRef || null, req.owner!.email, now, now, id);

    db.prepare("UPDATE orders SET payment_status = 'Verified', updated_at = ? WHERE id = ?").run(now, Number(payment.order_id));

    db.prepare(`
      INSERT INTO notifications (recipient_role, order_id, order_number, type, title, message, is_read, created_at)
      VALUES ('owner', ?, ?, 'payment_confirmed', ?, ?, 1, ?)
    `).run(
      Number(payment.order_id),
      String(payment.order_number),
      `Payment Verified (${String(payment.order_number)})`,
      `PKR ${Number(payment.amount).toLocaleString()} via ${String(payment.method)} confirmed.`,
      now
    );

    recordAudit(req.owner!.email, 'payment_verified', 'payment', id, {
      orderNumber: payment.order_number,
      previousStatus: payment.status,
      amount: payment.amount,
      transactionReference: cleanRef || null,
    });

    return { status: 200, body: { ok: true } };
  }).immediate();

  res.status(txResult.status).json(txResult.body);
});

ownerRouter.post('/payments/:id/fail', (req: AuthenticatedRequest, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid payment ID.' });
    return;
  }
  const db = getDb();
  const now = new Date().toISOString();

  const txResult = db.transaction(() => {
    const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!payment) {
      return { status: 404, body: { error: 'Payment record not found.' } };
    }
    if (payment.status !== 'Pending' && payment.status !== 'Submitted') {
      return { status: 409, body: { error: `Only Pending or Submitted payments can be marked Failed (current: ${String(payment.status)}).` } };
    }

    db.prepare("UPDATE payments SET status = 'Failed', updated_at = ? WHERE id = ?").run(now, id);
    db.prepare("UPDATE orders SET payment_status = 'Failed', updated_at = ? WHERE id = ?").run(now, Number(payment.order_id));
    recordAudit(req.owner!.email, 'payment_marked_failed', 'payment', id, {
      orderNumber: payment.order_number,
      previousStatus: payment.status,
    });
    return { status: 200, body: { ok: true } };
  }).immediate();

  res.status(txResult.status).json(txResult.body);
});

ownerRouter.post('/payments/:id/refund', (req: AuthenticatedRequest, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid payment ID.' });
    return;
  }
  const { refundAmount, reason } = req.body ?? {};
  const db = getDb();
  const now = new Date().toISOString();

  const txResult = db.transaction(() => {
    const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!payment) {
      return { status: 404, body: { error: 'Payment record not found.' } };
    }
    if (payment.status !== 'Verified') {
      return { status: 409, body: { error: `Only Verified payments can be refunded (current: ${String(payment.status)}).` } };
    }

    const amount = refundAmount !== undefined ? Number(refundAmount) : Number(payment.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > Number(payment.amount)) {
      return { status: 400, body: { error: 'Invalid refund amount.' } };
    }
    const cleanReason = typeof reason === 'string' && reason.trim() ? reason.trim().slice(0, 250) : 'Owner refund recorded';

    db.prepare(`
      UPDATE payments
      SET status = 'Refunded', refund_amount = ?, refund_reason = ?, refunded_at = ?, updated_at = ?
      WHERE id = ?
    `).run(amount, cleanReason, now, now, id);
    db.prepare("UPDATE orders SET payment_status = 'Refunded', updated_at = ? WHERE id = ?").run(now, Number(payment.order_id));
    recordAudit(req.owner!.email, 'payment_refunded', 'payment', id, {
      orderNumber: payment.order_number,
      amount,
      reason: cleanReason,
    });
    return { status: 200, body: { ok: true } };
  }).immediate();

  res.status(txResult.status).json(txResult.body);
});

// ---------------- EXPENSE MANAGEMENT ----------------

ownerRouter.get('/expenses', (req, res) => {
  const db = getDb();
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const fromDate = typeof req.query.from === 'string' ? req.query.from.trim() : '';
  const toDate = typeof req.query.to === 'string' ? req.query.to.trim() : '';

  const clauses: string[] = [];
  const params: unknown[] = [];
  if (category && category !== 'All') {
    clauses.push('category = ?');
    params.push(category);
  }
  if (fromDate) {
    clauses.push('expense_date >= ?');
    params.push(fromDate);
  }
  if (toDate) {
    clauses.push('expense_date <= ?');
    params.push(toDate);
  }
  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const expenses = db.prepare(`SELECT * FROM expenses ${where} ORDER BY expense_date DESC, id DESC`).all(...params);
  res.json({ expenses });
});

ownerRouter.post('/expenses', (req: AuthenticatedRequest, res) => {
  const { category, amount, expenseDate, description } = req.body ?? {};
  if (typeof category !== 'string' || !category.trim() || Number(amount) <= 0 || typeof description !== 'string' || !description.trim()) {
    res.status(400).json({ error: 'Category, positive amount, and description are required.' });
    return;
  }
  const dateStr = typeof expenseDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(expenseDate) ? expenseDate : formatPktDate();
  const now = new Date().toISOString();
  const db = getDb();
  const info = db
    .prepare('INSERT INTO expenses (category, amount, expense_date, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(category.trim(), Number(amount), dateStr, description.trim().slice(0, 300), now, now);
  recordAudit(req.owner!.email, 'expense_created', 'expense', Number(info.lastInsertRowid), { category, amount });
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

ownerRouter.put('/expenses/:id', (req: AuthenticatedRequest, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid expense ID.' });
    return;
  }
  const { category, amount, expenseDate, description } = req.body ?? {};
  const db = getDb();
  db.prepare(`
    UPDATE expenses
    SET category = COALESCE(?, category),
        amount = COALESCE(?, amount),
        expense_date = COALESCE(?, expense_date),
        description = COALESCE(?, description),
        updated_at = ?
    WHERE id = ?
  `).run(
    typeof category === 'string' && category.trim() ? category.trim().slice(0, 60) : null,
    amount !== undefined && Number.isFinite(Number(amount)) && Number(amount) > 0 ? Number(amount) : null,
    typeof expenseDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(expenseDate) ? expenseDate : null,
    typeof description === 'string' && description.trim() ? description.trim().slice(0, 300) : null,
    new Date().toISOString(),
    id
  );
  recordAudit(req.owner!.email, 'expense_updated', 'expense', id);
  res.json({ ok: true });
});

ownerRouter.delete('/expenses/:id', (req: AuthenticatedRequest, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid expense ID.' });
    return;
  }
  const db = getDb();
  db.prepare('DELETE FROM expenses WHERE id = ?').run(id);
  recordAudit(req.owner!.email, 'expense_deleted', 'expense', id);
  res.json({ ok: true });
});

// ---------------- REPORTS & ANALYTICS ----------------

function buildReportsData(period: string) {
  const db = getDb();
  const todayPkt = formatPktDate(new Date());
  const nowPkt = new Date(`${todayPkt}T23:59:59+05:00`);
  let daysBack = 30;
  if (period === 'daily') daysBack = 1;
  else if (period === 'weekly') daysBack = 7;
  else if (period === 'monthly') daysBack = 30;
  else if (period === 'all') daysBack = 3650;

  const startDateObj = new Date(nowPkt.getTime() - (daysBack - 1) * 86400 * 1000);
  const startDateStr = formatPktDate(startDateObj);
  const startIso = period === 'all' ? '1970-01-01T00:00:00.000Z' : getOperationalDayBoundsPkt(startDateStr).startIso;
  const endIso = getOperationalDayBoundsPkt(todayPkt).endIso;

  const revSummary = db
    .prepare(`
      SELECT
        COUNT(*) as order_count,
        COALESCE(SUM(MAX(0, o.total_amount - COALESCE(p.refund_total, 0))), 0) as total_revenue,
        COALESCE(AVG(MAX(0, o.total_amount - COALESCE(p.refund_total, 0))), 0) as avg_order_value
      FROM orders o
      LEFT JOIN (
        SELECT order_id, COALESCE(SUM(refund_amount), 0) as refund_total
        FROM payments
        GROUP BY order_id
      ) p ON p.order_id = o.id
      WHERE o.status NOT IN ('Rejected', 'Cancelled')
        AND o.created_at >= ? AND o.created_at <= ?
    `)
    .get(startIso, endIso) as { order_count: number; total_revenue: number; avg_order_value: number };

  const expenseSummary = db
    .prepare(`
      SELECT COALESCE(SUM(amount), 0) as total_expenses
      FROM expenses
      WHERE expense_date >= ? AND expense_date <= ?
    `)
    .get(period === 'all' ? '1970-01-01' : startDateStr, todayPkt) as { total_expenses: number };

  // Check product food cost completeness
  const itemCosts = db
    .prepare(`
      SELECT
        COUNT(*) as total_lines,
        SUM(CASE WHEN oi.unit_cost IS NOT NULL THEN 1 ELSE 0 END) as costed_lines,
        COALESCE(SUM(CASE WHEN oi.unit_cost IS NOT NULL THEN oi.unit_cost * oi.quantity ELSE 0 END), 0) as known_cogs
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE o.status NOT IN ('Rejected', 'Cancelled')
        AND o.created_at >= ? AND o.created_at <= ?
    `)
    .get(startIso, endIso) as { total_lines: number; costed_lines: number; known_cogs: number };

  const hasAllFoodCosts = itemCosts.total_lines > 0 && itemCosts.costed_lines === itemCosts.total_lines;
  const hasAnyFoodCosts = itemCosts.costed_lines > 0;
  const estimatedNetBeforeCogs = revSummary.total_revenue - expenseSummary.total_expenses;
  const estimatedProfit = estimatedNetBeforeCogs - itemCosts.known_cogs;

  const bestSelling = db
    .prepare(`
      SELECT oi.product_name, SUM(oi.quantity) as quantity_sold, SUM(oi.line_total) as revenue
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE o.status NOT IN ('Rejected', 'Cancelled')
        AND o.created_at >= ? AND o.created_at <= ?
      GROUP BY oi.product_name
      ORDER BY quantity_sold DESC, revenue DESC
      LIMIT 12
    `)
    .all(startIso, endIso);

  const categoryPerformance = db
    .prepare(`
      SELECT COALESCE(c.name, 'Uncategorized') as category_name,
             SUM(oi.quantity) as items_sold,
             SUM(oi.line_total) as revenue
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      LEFT JOIN products p ON p.id = oi.product_id
      LEFT JOIN categories c ON c.id = p.category_id
      WHERE o.status NOT IN ('Rejected', 'Cancelled')
        AND o.created_at >= ? AND o.created_at <= ?
      GROUP BY c.name
      ORDER BY revenue DESC
    `)
    .all(startIso, endIso);

  const paymentBreakdown = db
    .prepare(`
      SELECT p.method, p.status, COUNT(*) as count, COALESCE(SUM(p.amount), 0) as total
      FROM payments p
      JOIN orders o ON o.id = p.order_id
      WHERE o.status NOT IN ('Rejected', 'Cancelled')
        AND p.created_at >= ? AND p.created_at <= ?
      GROUP BY p.method, p.status
      ORDER BY total DESC
    `)
    .all(startIso, endIso);

  return {
    period,
    dateRange: { from: period === 'all' ? 'All Time' : startDateStr, to: todayPkt },
    summary: {
      orderCount: revSummary.order_count,
      totalRevenue: revSummary.total_revenue,
      avgOrderValue: Math.round(revSummary.avg_order_value * 100) / 100,
      totalExpenses: expenseSummary.total_expenses,
      knownFoodCogs: itemCosts.known_cogs,
      estimatedProfit,
      profitExact: hasAllFoodCosts,
      foodCostCoverage: {
        costedLines: itemCosts.costed_lines,
        totalLines: itemCosts.total_lines,
        hasAnyFoodCosts,
      },
    },
    bestSelling,
    categoryPerformance,
    paymentBreakdown,
  };
}

ownerRouter.get('/reports', (req, res) => {
  const period = typeof req.query.period === 'string' && ['daily', 'weekly', 'monthly', 'all'].includes(req.query.period) ? req.query.period : 'monthly';
  res.json(buildReportsData(period));
});

ownerRouter.get('/reports/export-csv', (req, res) => {
  const period = typeof req.query.period === 'string' && ['daily', 'weekly', 'monthly', 'all'].includes(req.query.period) ? req.query.period : 'monthly';
  const data = buildReportsData(period);
  const lines = [
    ['BITE HUB Financial Report', `Period: ${period}`, `Range: ${data.dateRange.from} to ${data.dateRange.to}`].join(','),
    '',
    'Metric,Value',
    `Total Orders,${data.summary.orderCount}`,
    `Total Revenue (PKR),${data.summary.totalRevenue}`,
    `Average Order Value (PKR),${data.summary.avgOrderValue}`,
    `Total Recorded Expenses (PKR),${data.summary.totalExpenses}`,
    `Recorded Food Costs (PKR),${data.summary.knownFoodCogs}`,
    `Estimated Profit (${data.summary.profitExact ? 'All item costs entered' : 'Partial - missing some product costs'}),${data.summary.estimatedProfit}`,
    '',
    'Best Selling Products,Quantity Sold,Revenue (PKR)',
    ...(data.bestSelling as Array<{ product_name: string; quantity_sold: number; revenue: number }>).map(
      (b) => `${escapeCsvCell(b.product_name)},${b.quantity_sold},${b.revenue}`
    ),
    '',
    'Category Performance,Items Sold,Revenue (PKR)',
    ...(data.categoryPerformance as Array<{ category_name: string; items_sold: number; revenue: number }>).map(
      (c) => `${escapeCsvCell(c.category_name)},${c.items_sold},${c.revenue}`
    ),
  ];

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="bitehub-report-${period}-${formatPktDate()}.csv"`);
  res.send(lines.join('\n'));
});

// ---------------- BUSINESS SETTINGS & BACKUP ----------------

ownerRouter.get('/settings', (_req, res) => {
  const db = getDb();
  const settings = db.prepare('SELECT * FROM business_settings WHERE id = 1').get();
  const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 30').all();
  res.json({ settings, auditLogs });
});

ownerRouter.put('/settings', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const b = req.body ?? {};
  const now = new Date().toISOString();

  if (b.tax_rate !== undefined && (!Number.isFinite(Number(b.tax_rate)) || Number(b.tax_rate) < 0 || Number(b.tax_rate) > 100)) {
    res.status(400).json({ error: 'Tax rate must be between 0 and 100.' });
    return;
  }
  if (
    b.service_charge_rate !== undefined &&
    (!Number.isFinite(Number(b.service_charge_rate)) || Number(b.service_charge_rate) < 0 || Number(b.service_charge_rate) > 100)
  ) {
    res.status(400).json({ error: 'Service charge rate must be between 0 and 100.' });
    return;
  }
  if (b.opening_time !== undefined && (typeof b.opening_time !== 'string' || !/^\d{2}:\d{2}$/.test(b.opening_time))) {
    res.status(400).json({ error: 'Opening time must be in 24-hour HH:MM format.' });
    return;
  }
  if (b.closing_time !== undefined && (typeof b.closing_time !== 'string' || !/^\d{2}:\d{2}$/.test(b.closing_time))) {
    res.status(400).json({ error: 'Closing time must be in 24-hour HH:MM format.' });
    return;
  }

  db.prepare(`
    UPDATE business_settings
    SET business_name = COALESCE(?, business_name),
        tagline = COALESCE(?, tagline),
        location_short = COALESCE(?, location_short),
        full_address = COALESCE(?, full_address),
        contact_number = COALESCE(?, contact_number),
        whatsapp_number = COALESCE(?, whatsapp_number),
        opening_time = COALESCE(?, opening_time),
        closing_time = COALESCE(?, closing_time),
        closing_time_provisional = COALESCE(?, closing_time_provisional),
        weekly_off = COALESCE(?, weekly_off),
        currency = COALESCE(?, currency),
        tax_enabled = COALESCE(?, tax_enabled),
        tax_rate = COALESCE(?, tax_rate),
        service_charge_enabled = COALESCE(?, service_charge_enabled),
        service_charge_rate = COALESCE(?, service_charge_rate),
        easypaisa_enabled = COALESCE(?, easypaisa_enabled),
        easypaisa_account_title = COALESCE(?, easypaisa_account_title),
        easypaisa_account_number = COALESCE(?, easypaisa_account_number),
        jazzcash_enabled = COALESCE(?, jazzcash_enabled),
        jazzcash_account_title = COALESCE(?, jazzcash_account_title),
        jazzcash_account_number = COALESCE(?, jazzcash_account_number),
        cash_enabled = COALESCE(?, cash_enabled),
        updated_at = ?
    WHERE id = 1
  `).run(
    b.business_name ?? null,
    b.tagline ?? null,
    b.location_short ?? null,
    b.full_address ?? null,
    b.contact_number ?? null,
    b.whatsapp_number ?? null,
    b.opening_time ?? null,
    b.closing_time ?? null,
    b.closing_time_provisional !== undefined ? (b.closing_time_provisional ? 1 : 0) : null,
    b.weekly_off ?? null,
    b.currency ?? null,
    b.tax_enabled !== undefined ? (b.tax_enabled ? 1 : 0) : null,
    b.tax_rate !== undefined ? Number(b.tax_rate) : null,
    b.service_charge_enabled !== undefined ? (b.service_charge_enabled ? 1 : 0) : null,
    b.service_charge_rate !== undefined ? Number(b.service_charge_rate) : null,
    b.easypaisa_enabled !== undefined ? (b.easypaisa_enabled ? 1 : 0) : null,
    b.easypaisa_account_title ?? null,
    b.easypaisa_account_number ?? null,
    b.jazzcash_enabled !== undefined ? (b.jazzcash_enabled ? 1 : 0) : null,
    b.jazzcash_account_title ?? null,
    b.jazzcash_account_number ?? null,
    b.cash_enabled !== undefined ? (b.cash_enabled ? 1 : 0) : null,
    now
  );

  recordAudit(req.owner!.email, 'business_settings_updated', 'settings', 1);
  res.json({ ok: true });
});

ownerRouter.get('/backup', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const snapshot = {
    exportedAt: new Date().toISOString(),
    schemaMigrations: db.prepare('SELECT version, name, applied_at FROM schema_migrations ORDER BY version ASC').all(),
    businessSettings: db.prepare('SELECT * FROM business_settings').all(),
    tables: db.prepare('SELECT id, table_number, label, capacity, is_active, created_at FROM dining_tables').all(),
    categories: db.prepare('SELECT * FROM categories').all(),
    products: db.prepare('SELECT * FROM products').all(),
    productVariants: db.prepare('SELECT * FROM product_variants').all(),
    productAddons: db.prepare('SELECT * FROM product_addons').all(),
    orders: db.prepare('SELECT id, order_number, table_number, status, rejection_reason, cancellation_reason, special_instructions, subtotal, tax_amount, service_charge_amount, total_amount, payment_method, payment_status, created_at, updated_at FROM orders').all(),
    orderItems: db.prepare('SELECT * FROM order_items').all(),
    orderStatusHistory: db.prepare('SELECT * FROM order_status_history').all(),
    payments: db.prepare('SELECT * FROM payments').all(),
    expenses: db.prepare('SELECT * FROM expenses').all(),
    auditLogs: db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 500').all(),
  };

  recordAudit(req.owner!.email, 'database_backup_exported', 'system', null);
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="bitehub-backup-${formatPktDate()}.json"`);
  res.send(JSON.stringify(snapshot, null, 2));
});
