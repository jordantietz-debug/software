import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuid } from "uuid";

export async function GET() {
  const db = getDb();
  const projects = db.prepare("SELECT * FROM projects ORDER BY created_at DESC").all();
  return NextResponse.json(projects);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = getDb();
  const id = uuid();

  db.prepare(`
    INSERT INTO projects (id, name, description, client, total_budget, start_date, end_date, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, body.name, body.description, body.client, body.total_budget || 0, body.start_date, body.end_date, body.status || "active");

  // Create budget categories if provided
  if (body.budget_categories?.length) {
    const insert = db.prepare(`
      INSERT INTO budget_categories (id, project_id, name, budgeted_amount, sort_order)
      VALUES (?, ?, ?, ?, ?)
    `);
    body.budget_categories.forEach((cat: { name: string; budgeted_amount?: number }, i: number) => {
      insert.run(uuid(), id, cat.name, cat.budgeted_amount || 0, i);
    });
  }

  return NextResponse.json({ id });
}
