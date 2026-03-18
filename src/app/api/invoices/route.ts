import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuid } from "uuid";
import fs from "fs";
import path from "path";

export async function GET() {
  const db = getDb();
  const invoices = db.prepare(`
    SELECT i.*,
      (SELECT json_group_array(json_object(
        'id', li.id, 'invoice_id', li.invoice_id, 'description', li.description,
        'amount', li.amount, 'project_id', li.project_id,
        'expense_account_id', li.expense_account_id, 'budget_category_id', li.budget_category_id,
        'project_name', p.name, 'expense_account_name', ea.name, 'budget_category_name', bc.name
      )) FROM invoice_line_items li
        LEFT JOIN projects p ON p.id = li.project_id
        LEFT JOIN expense_accounts ea ON ea.id = li.expense_account_id
        LEFT JOIN budget_categories bc ON bc.id = li.budget_category_id
      WHERE li.invoice_id = i.id) as line_items
    FROM invoices i ORDER BY i.created_at DESC
  `).all();

  const parsed = (invoices as Record<string, unknown>[]).map((inv) => ({
    ...inv,
    line_items: inv.line_items ? JSON.parse(inv.line_items as string).filter((li: Record<string, unknown>) => li.id !== null) : [],
  }));

  return NextResponse.json(parsed);
}

export async function POST(req: NextRequest) {
  const contentType = req.headers.get("content-type") || "";
  const db = getDb();

  if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData();
    const file = formData.get("file") as File;
    if (!file) return NextResponse.json({ error: "No file" }, { status: 400 });

    const uploadsDir = path.join(process.cwd(), "uploads");
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

    const id = uuid();
    const fileName = `${id}-${file.name}`;
    const filePath = path.join(uploadsDir, fileName);
    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(filePath, buffer);

    // Extract text from PDF
    let extractedText = "";
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const pdfParse = require("pdf-parse");
      const pdfData = await pdfParse(buffer);
      extractedText = pdfData.text;
    } catch {
      extractedText = "Could not extract text from PDF";
    }

    db.prepare(`
      INSERT INTO invoices (id, pdf_path, raw_extracted_text, status) VALUES (?, ?, ?, 'pending')
    `).run(id, fileName, extractedText);

    return NextResponse.json({ id, extracted_text: extractedText });
  }

  // JSON body for manual creation or AI-parsed update
  const body = await req.json();
  const id = body.id || uuid();

  if (body.id) {
    // Update existing invoice with parsed data
    db.prepare(`
      UPDATE invoices SET vendor_name=?, invoice_number=?, invoice_date=?, due_date=?,
        total_amount=?, description=?, status=? WHERE id=?
    `).run(
      body.vendor_name, body.invoice_number, body.invoice_date, body.due_date,
      body.total_amount, body.description, body.status || "categorized", id
    );

    // Replace line items
    db.prepare("DELETE FROM invoice_line_items WHERE invoice_id=?").run(id);
    if (body.line_items?.length) {
      const insert = db.prepare(`
        INSERT INTO invoice_line_items (id, invoice_id, description, amount, project_id, expense_account_id, budget_category_id)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      for (const item of body.line_items) {
        insert.run(item.id || uuid(), id, item.description, item.amount, item.project_id || null, item.expense_account_id || null, item.budget_category_id || null);
      }
    }
  } else {
    db.prepare(`
      INSERT INTO invoices (id, vendor_name, invoice_number, invoice_date, due_date, total_amount, description, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, body.vendor_name, body.invoice_number, body.invoice_date, body.due_date, body.total_amount, body.description, body.status || "pending");

    if (body.line_items?.length) {
      const insert = db.prepare(`
        INSERT INTO invoice_line_items (id, invoice_id, description, amount, project_id, expense_account_id, budget_category_id)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      for (const item of body.line_items) {
        insert.run(item.id || uuid(), id, item.description, item.amount, item.project_id || null, item.expense_account_id || null, item.budget_category_id || null);
      }
    }
  }

  return NextResponse.json({ id });
}
