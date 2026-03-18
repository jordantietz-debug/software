import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuid } from "uuid";

export async function GET() {
  const db = getDb();
  const entries = db.prepare(`
    SELECT cf.*, p.name as project_name FROM cashflow_entries cf
    LEFT JOIN projects p ON p.id = cf.project_id
    ORDER BY cf.start_date
  `).all();
  return NextResponse.json(entries);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = getDb();
  const id = uuid();
  db.prepare(`
    INSERT INTO cashflow_entries (id, description, amount, entry_type, frequency, start_date, end_date, project_id, category)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, body.description, body.amount, body.entry_type, body.frequency || "one-time", body.start_date, body.end_date || null, body.project_id || null, body.category || null);
  return NextResponse.json({ id });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const db = getDb();
  db.prepare("DELETE FROM cashflow_entries WHERE id=?").run(id);
  return NextResponse.json({ ok: true });
}
