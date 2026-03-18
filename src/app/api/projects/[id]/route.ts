import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuid } from "uuid";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const project = db.prepare("SELECT * FROM projects WHERE id=?").get(id);
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const categories = db.prepare(`
    SELECT bc.*, COALESCE(SUM(li.amount), 0) as spent
    FROM budget_categories bc
    LEFT JOIN invoice_line_items li ON li.budget_category_id = bc.id
    WHERE bc.project_id = ?
    GROUP BY bc.id
    ORDER BY bc.sort_order
  `).all(id);

  const totalSpent = db.prepare(`
    SELECT COALESCE(SUM(li.amount), 0) as total
    FROM invoice_line_items li WHERE li.project_id = ?
  `).get(id) as { total: number };

  return NextResponse.json({ ...project, budget_categories: categories, total_spent: totalSpent.total });
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const db = getDb();

  db.prepare(`
    UPDATE projects SET name=?, description=?, client=?, total_budget=?, start_date=?, end_date=?, status=?
    WHERE id=?
  `).run(body.name, body.description, body.client, body.total_budget, body.start_date, body.end_date, body.status, id);

  // Update budget categories
  if (body.budget_categories) {
    const existing = db.prepare("SELECT id FROM budget_categories WHERE project_id=?").all(id) as { id: string }[];
    const existingIds = new Set(existing.map((e) => e.id));
    const newIds = new Set(body.budget_categories.filter((c: { id?: string }) => c.id).map((c: { id: string }) => c.id));

    // Delete removed
    for (const eid of existingIds) {
      if (!newIds.has(eid)) {
        db.prepare("DELETE FROM budget_categories WHERE id=?").run(eid);
      }
    }

    // Upsert
    for (let i = 0; i < body.budget_categories.length; i++) {
      const cat = body.budget_categories[i];
      if (cat.id && existingIds.has(cat.id)) {
        db.prepare("UPDATE budget_categories SET name=?, budgeted_amount=?, sort_order=? WHERE id=?")
          .run(cat.name, cat.budgeted_amount || 0, i, cat.id);
      } else {
        db.prepare("INSERT INTO budget_categories (id, project_id, name, budgeted_amount, sort_order) VALUES (?, ?, ?, ?, ?)")
          .run(cat.id || uuid(), id, cat.name, cat.budgeted_amount || 0, i);
      }
    }
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  db.prepare("DELETE FROM projects WHERE id=?").run(id);
  return NextResponse.json({ ok: true });
}
