import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import fs from "fs";
import path from "path";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const invoice = db.prepare("SELECT * FROM invoices WHERE id=?").get(id) as Record<string, unknown> | undefined;
  if (!invoice) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const lineItems = db.prepare(`
    SELECT li.*, p.name as project_name, ea.name as expense_account_name, bc.name as budget_category_name
    FROM invoice_line_items li
    LEFT JOIN projects p ON p.id = li.project_id
    LEFT JOIN expense_accounts ea ON ea.id = li.expense_account_id
    LEFT JOIN budget_categories bc ON bc.id = li.budget_category_id
    WHERE li.invoice_id=?
  `).all(id);

  return NextResponse.json({ ...invoice, line_items: lineItems });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const invoice = db.prepare("SELECT pdf_path FROM invoices WHERE id=?").get(id) as { pdf_path?: string } | undefined;
  if (invoice?.pdf_path) {
    const filePath = path.join(process.cwd(), "uploads", invoice.pdf_path);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  db.prepare("DELETE FROM invoices WHERE id=?").run(id);
  return NextResponse.json({ ok: true });
}
