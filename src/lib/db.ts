import Database from "better-sqlite3";
import path from "path";

const DB_PATH = path.join(process.cwd(), "data", "app.db");

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    initializeDb(db);
  }
  return db;
}

function initializeDb(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      client TEXT,
      total_budget REAL DEFAULT 0,
      start_date TEXT,
      end_date TEXT,
      status TEXT DEFAULT 'active',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS budget_categories (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      budgeted_amount REAL DEFAULT 0,
      sort_order INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS expense_accounts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      code TEXT,
      description TEXT,
      qb_account_name TEXT
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      vendor_name TEXT,
      invoice_number TEXT,
      invoice_date TEXT,
      due_date TEXT,
      total_amount REAL DEFAULT 0,
      description TEXT,
      status TEXT DEFAULT 'pending',
      pdf_path TEXT,
      raw_extracted_text TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS invoice_line_items (
      id TEXT PRIMARY KEY,
      invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      description TEXT,
      amount REAL DEFAULT 0,
      project_id TEXT REFERENCES projects(id),
      expense_account_id TEXT REFERENCES expense_accounts(id),
      budget_category_id TEXT REFERENCES budget_categories(id)
    );

    CREATE TABLE IF NOT EXISTS draw_requests (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      draw_number INTEGER NOT NULL,
      title TEXT,
      period_start TEXT,
      period_end TEXT,
      status TEXT DEFAULT 'draft',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS draw_request_items (
      id TEXT PRIMARY KEY,
      draw_request_id TEXT NOT NULL REFERENCES draw_requests(id) ON DELETE CASCADE,
      budget_category_id TEXT REFERENCES budget_categories(id),
      description TEXT,
      scheduled_value REAL DEFAULT 0,
      previous_applications REAL DEFAULT 0,
      current_application REAL DEFAULT 0,
      materials_stored REAL DEFAULT 0,
      retainage_percent REAL DEFAULT 10
    );

    CREATE TABLE IF NOT EXISTS cashflow_entries (
      id TEXT PRIMARY KEY,
      description TEXT NOT NULL,
      amount REAL NOT NULL,
      entry_type TEXT NOT NULL CHECK(entry_type IN ('income','expense')),
      frequency TEXT NOT NULL DEFAULT 'one-time' CHECK(frequency IN ('one-time','weekly','bi-weekly','monthly','quarterly','annually')),
      start_date TEXT NOT NULL,
      end_date TEXT,
      project_id TEXT REFERENCES projects(id),
      category TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- Seed default expense accounts if empty
    INSERT OR IGNORE INTO expense_accounts (id, name, code, qb_account_name) VALUES
      ('ea-labor', 'Labor', '5100', 'Labor Costs'),
      ('ea-materials', 'Materials', '5200', 'Materials & Supplies'),
      ('ea-subcontractor', 'Subcontractor', '5300', 'Subcontractor Expense'),
      ('ea-equipment', 'Equipment Rental', '5400', 'Equipment Rental'),
      ('ea-permits', 'Permits & Fees', '5500', 'Permits & Fees'),
      ('ea-insurance', 'Insurance', '5600', 'Insurance Expense'),
      ('ea-overhead', 'Overhead', '5700', 'Overhead'),
      ('ea-utilities', 'Utilities', '5800', 'Utilities'),
      ('ea-professional', 'Professional Services', '5900', 'Professional Fees'),
      ('ea-other', 'Other', '6000', 'Other Expense');
  `);
}
