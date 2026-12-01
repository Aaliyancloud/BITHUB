import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const DEFAULT_DB_PATH = path.resolve(process.cwd(), 'data', 'bitehub.db');

let dbInstance: Database.Database | null = null;

export function getDbPath(): string {
  const configured = process.env.DB_PATH?.trim();
  if (!configured) {
    if (process.env.VERCEL) {
      return path.resolve('/tmp', 'bitehub.db');
    }
    return DEFAULT_DB_PATH;
  }
  return path.isAbsolute(configured) ? configured : path.resolve(process.cwd(), configured);
}

export function getUploadsDir(): string {
  const configured = process.env.UPLOADS_DIR?.trim();
  if (!configured) {
    if (process.env.VERCEL) {
      return path.resolve('/tmp', 'uploads');
    }
    return path.resolve(process.cwd(), 'public', 'uploads');
  }
  return path.isAbsolute(configured) ? configured : path.resolve(process.cwd(), configured);
}

export function getDb(): Database.Database {
  if (dbInstance) return dbInstance;
  const dbPath = getDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  runMigrations(db);
  dbInstance = db;
  return db;
}

export function closeDb(): void {
  if (!dbInstance) return;
  try {
    dbInstance.pragma('wal_checkpoint(TRUNCATE)');
  } catch {
    // ignore checkpoint errors on shutdown
  }
  dbInstance.close();
  dbInstance = null;
}

interface Migration {
  version: number;
  name: string;
  up: (db: Database.Database) => void;
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_bitehub_schema',
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS owners (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          email TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS owner_sessions (
          token_hash TEXT PRIMARY KEY,
          owner_id INTEGER NOT NULL,
          expires_at TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_owner_sessions_expires ON owner_sessions(expires_at);

        CREATE TABLE IF NOT EXISTS business_settings (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          business_name TEXT NOT NULL,
          tagline TEXT NOT NULL,
          location_short TEXT NOT NULL,
          full_address TEXT NOT NULL,
          contact_number TEXT NOT NULL,
          whatsapp_number TEXT NOT NULL,
          opening_time TEXT NOT NULL,
          closing_time TEXT NOT NULL,
          closing_time_provisional INTEGER NOT NULL DEFAULT 1,
          weekly_off TEXT NOT NULL DEFAULT 'None',
          currency TEXT NOT NULL DEFAULT 'PKR',
          ordering_model TEXT NOT NULL DEFAULT 'Dine-in only',
          tax_enabled INTEGER NOT NULL DEFAULT 0,
          tax_rate REAL NOT NULL DEFAULT 0,
          service_charge_enabled INTEGER NOT NULL DEFAULT 0,
          service_charge_rate REAL NOT NULL DEFAULT 0,
          easypaisa_enabled INTEGER NOT NULL DEFAULT 1,
          easypaisa_account_title TEXT NOT NULL DEFAULT 'BITE HUB',
          easypaisa_account_number TEXT NOT NULL DEFAULT '03205500511',
          jazzcash_enabled INTEGER NOT NULL DEFAULT 1,
          jazzcash_account_title TEXT NOT NULL DEFAULT 'BITE HUB',
          jazzcash_account_number TEXT NOT NULL DEFAULT '03205500511',
          cash_enabled INTEGER NOT NULL DEFAULT 1,
          payment_integration_status TEXT NOT NULL DEFAULT 'Pending merchant credentials — manual QR & reference verification active',
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS dining_tables (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          table_number INTEGER UNIQUE NOT NULL,
          label TEXT NOT NULL,
          qr_token TEXT UNIQUE NOT NULL,
          capacity INTEGER NOT NULL DEFAULT 4,
          is_active INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_dining_tables_number ON dining_tables(table_number);

        CREATE TABLE IF NOT EXISTS categories (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          slug TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          description TEXT,
          sort_order INTEGER NOT NULL DEFAULT 0,
          is_active INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS products (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          category_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          description TEXT,
          image_url TEXT,
          image_status TEXT NOT NULL DEFAULT 'awaiting_owner',
          base_price REAL,
          cost_price REAL,
          is_available INTEGER NOT NULL DEFAULT 1,
          needs_clarification INTEGER NOT NULL DEFAULT 0,
          clarification_note TEXT,
          allow_instructions INTEGER NOT NULL DEFAULT 1,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);

        CREATE TABLE IF NOT EXISTS product_variants (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          product_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          price REAL NOT NULL,
          cost_price REAL,
          is_available INTEGER NOT NULL DEFAULT 1,
          sort_order INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_variants_product ON product_variants(product_id);

        CREATE TABLE IF NOT EXISTS product_addons (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          product_id INTEGER,
          category_id INTEGER,
          name TEXT NOT NULL,
          price REAL NOT NULL,
          is_available INTEGER NOT NULL DEFAULT 1,
          sort_order INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
          FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_addons_product ON product_addons(product_id);
        CREATE INDEX IF NOT EXISTS idx_addons_category ON product_addons(category_id);

        CREATE TABLE IF NOT EXISTS orders (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          order_number TEXT UNIQUE NOT NULL,
          order_access_token TEXT NOT NULL,
          table_id INTEGER NOT NULL,
          table_number INTEGER NOT NULL,
          idempotency_key TEXT UNIQUE,
          status TEXT NOT NULL DEFAULT 'New',
          rejection_reason TEXT,
          cancellation_reason TEXT,
          special_instructions TEXT,
          subtotal REAL NOT NULL,
          tax_amount REAL NOT NULL DEFAULT 0,
          service_charge_amount REAL NOT NULL DEFAULT 0,
          total_amount REAL NOT NULL,
          payment_method TEXT NOT NULL,
          payment_status TEXT NOT NULL DEFAULT 'Pending',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (table_id) REFERENCES dining_tables(id)
        );
        CREATE INDEX IF NOT EXISTS idx_orders_number ON orders(order_number);
        CREATE INDEX IF NOT EXISTS idx_orders_table ON orders(table_id, status);
        CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);

        CREATE TABLE IF NOT EXISTS order_items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          order_id INTEGER NOT NULL,
          product_id INTEGER,
          product_name TEXT NOT NULL,
          variant_id INTEGER,
          variant_name TEXT,
          unit_price REAL NOT NULL,
          unit_cost REAL,
          quantity INTEGER NOT NULL,
          addons_json TEXT NOT NULL DEFAULT '[]',
          addons_total REAL NOT NULL DEFAULT 0,
          line_total REAL NOT NULL,
          special_instructions TEXT,
          FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

        CREATE TABLE IF NOT EXISTS order_status_history (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          order_id INTEGER NOT NULL,
          from_status TEXT,
          to_status TEXT NOT NULL,
          note TEXT,
          changed_by TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_status_history_order ON order_status_history(order_id);

        CREATE TABLE IF NOT EXISTS payments (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          order_id INTEGER NOT NULL,
          order_number TEXT NOT NULL,
          method TEXT NOT NULL,
          amount REAL NOT NULL,
          transaction_reference TEXT,
          status TEXT NOT NULL DEFAULT 'Pending',
          gateway_provider TEXT NOT NULL DEFAULT 'manual_qr',
          gateway_payload TEXT,
          verified_by TEXT,
          verified_at TEXT,
          refund_amount REAL NOT NULL DEFAULT 0,
          refund_reason TEXT,
          refunded_at TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);
        CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);

        CREATE TABLE IF NOT EXISTS expenses (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          category TEXT NOT NULL,
          amount REAL NOT NULL,
          expense_date TEXT NOT NULL,
          description TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date DESC);

        CREATE TABLE IF NOT EXISTS notifications (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          recipient_role TEXT NOT NULL,
          order_id INTEGER,
          order_number TEXT,
          type TEXT NOT NULL,
          title TEXT NOT NULL,
          message TEXT NOT NULL,
          is_read INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_notifications_role ON notifications(recipient_role, is_read, created_at DESC);

        CREATE TABLE IF NOT EXISTS audit_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          actor TEXT NOT NULL,
          action TEXT NOT NULL,
          entity_type TEXT NOT NULL,
          entity_id TEXT,
          details_json TEXT,
          created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
      `);
    },
  },
  {
    version: 2,
    name: 'webhook_replay_protection_and_indexes',
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS payment_webhook_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          provider TEXT NOT NULL,
          event_id TEXT NOT NULL,
          order_number TEXT,
          payload_json TEXT NOT NULL,
          processed_at TEXT NOT NULL,
          UNIQUE(provider, event_id)
        );
        CREATE INDEX IF NOT EXISTS idx_webhook_events_lookup ON payment_webhook_events(provider, event_id);
        CREATE INDEX IF NOT EXISTS idx_payments_tx_ref ON payments(transaction_reference) WHERE transaction_reference IS NOT NULL;
        CREATE INDEX IF NOT EXISTS idx_orders_status_created ON orders(status, created_at);
        CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type, entity_id);
      `);
    },
  },
];

function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = db.prepare('SELECT version FROM schema_migrations').all() as Array<{ version: number }>;
  const applied = new Set(appliedRows.map((r) => r.version));

  const insertMigration = db.prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)');

  for (const m of MIGRATIONS) {
    if (!applied.has(m.version)) {
      const tx = db.transaction(() => {
        m.up(db);
        insertMigration.run(m.version, m.name, new Date().toISOString());
      });
      tx();
    }
  }
}
