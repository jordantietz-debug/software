import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuid } from "uuid";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const draw = db.prepare(`
    SELECT dr.*, p.name as project_name FROM draw_requests dr
    JOIN projects p ON p.id = dr.project_id WHERE dr.id = ?
  `).get(id) as Record<string, unknown> | undefined;
  if (!draw) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const items = db.prepare(`
    SELECT dri.*, bc.name as category_name FROM draw_request_items dri
    LEFT JOIN budget_categories bc ON bc.id = dri.budget_category_id
    WHERE dri.draw_request_id = ? ORDER BY bc.sort_order
  `).all(id);

  return NextResponse.json({ ...draw, items });
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const db = getDb();

  db.prepare("UPDATE draw_requests SET title=?, period_start=?, period_end=?, status=? WHERE id=?")
    .run(body.title, body.period_start, body.period_end, body.status, id);

  if (body.items) {
    db.prepare("DELETE FROM draw_request_items WHERE draw_request_id=?").run(id);
    const insert = db.prepare(`
      INSERT INTO draw_request_items (id, draw_request_id, budget_category_id, description, scheduled_value, previous_applications, current_application, materials_stored, retainage_percent)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const item of body.items) {
      insert.run(item.id || uuid(), id, item.budget_category_id, item.description, item.scheduled_value, item.previous_applications, item.current_application, item.materials_stored, item.retainage_percent);
    }
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  db.prepare("DELETE FROM draw_requests WHERE id=?").run(id);
  return NextResponse.json({ ok: true });
}
