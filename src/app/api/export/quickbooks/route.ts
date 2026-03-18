import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import Papa from "papaparse";

export async function GET(req: NextRequest) {
  const db = getDb();
  const status = req.nextUrl.searchParams.get("status") || "categorized";

  const invoices = db.prepare(`
    SELECT i.*, li.description as line_desc, li.amount as line_amount,
      p.name as project_name, ea.qb_account_name, ea.name as account_name
    FROM invoices i
    JOIN invoice_line_items li ON li.invoice_id = i.id
    LEFT JOIN projects p ON p.id = li.project_id
    LEFT JOIN expense_accounts ea ON ea.id = li.expense_account_id
    WHERE i.status = ?
    ORDER BY i.due_date
  `).all(status) as Record<string, unknown>[];

  // Format for QBO import (Bill format)
  const rows = invoices.map((row) => ({
    "BillNo": row.invoice_number || "",
    "Vendor": row.vendor_name || "",
    "BillDate": row.invoice_date || "",
    "DueDate": row.due_date || "",
    "Terms": "",
    "Location": "",
    "Memo": row.line_desc || row.description || "",
    "Account": row.qb_account_name || row.account_name || "",
    "LineDescription": row.line_desc || "",
    "LineAmount": row.line_amount || 0,
    "Customer": row.project_name || "",
    "Class": row.project_name || "",
  }));

  const csv = Papa.unparse(rows);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="qbo-bills-export-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
