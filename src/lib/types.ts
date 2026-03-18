export interface Project {
  id: string;
  name: string;
  description?: string;
  client?: string;
  total_budget: number;
  start_date?: string;
  end_date?: string;
  status: string;
  created_at: string;
}

export interface BudgetCategory {
  id: string;
  project_id: string;
  name: string;
  budgeted_amount: number;
  sort_order: number;
  spent?: number;
}

export interface ExpenseAccount {
  id: string;
  name: string;
  code?: string;
  description?: string;
  qb_account_name?: string;
}

export interface Invoice {
  id: string;
  vendor_name?: string;
  invoice_number?: string;
  invoice_date?: string;
  due_date?: string;
  total_amount: number;
  description?: string;
  status: string;
  pdf_path?: string;
  raw_extracted_text?: string;
  created_at: string;
  line_items?: InvoiceLineItem[];
}

export interface InvoiceLineItem {
  id: string;
  invoice_id: string;
  description?: string;
  amount: number;
  project_id?: string;
  expense_account_id?: string;
  budget_category_id?: string;
  project_name?: string;
  expense_account_name?: string;
  budget_category_name?: string;
}

export interface DrawRequest {
  id: string;
  project_id: string;
  draw_number: number;
  title?: string;
  period_start?: string;
  period_end?: string;
  status: string;
  created_at: string;
  project_name?: string;
  items?: DrawRequestItem[];
}

export interface DrawRequestItem {
  id: string;
  draw_request_id: string;
  budget_category_id?: string;
  description?: string;
  scheduled_value: number;
  previous_applications: number;
  current_application: number;
  materials_stored: number;
  retainage_percent: number;
  category_name?: string;
}

export interface CashflowEntry {
  id: string;
  description: string;
  amount: number;
  entry_type: "income" | "expense";
  frequency: string;
  start_date: string;
  end_date?: string;
  project_id?: string;
  category?: string;
  created_at: string;
  project_name?: string;
}

export interface CashflowProjection {
  date: string;
  inflows: number;
  outflows: number;
  net: number;
  running_balance: number;
  details: { description: string; amount: number; type: string }[];
}
