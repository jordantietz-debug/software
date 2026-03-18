import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuid } from "uuid";

export async function GET(req: NextRequest) {
  const db = getDb();
  const projectId = req.nextUrl.searchParams.get("project_id");
  let query = `SELECT dr.*, p.name as project_name FROM draw_requests dr JOIN projects p ON p.id = dr.project_id`;
  const params: string[] = [];
  if (projectId) {
    query += " WHERE dr.project_id = ?";
    params.push(projectId);
  }
  query += " ORDER BY dr.created_at DESC";
  const draws = db.prepare(query).all(...params);
  return NextResponse.json(draws);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = getDb();
  const id = uuid();

  // Get next draw number for project
  const last = db.prepare("SELECT MAX(draw_number) as max FROM draw_requests WHERE project_id=?")
    .get(body.project_id) as { max: number | null };
  const drawNumber = (last?.max || 0) + 1;

  db.prepare(`
    INSERT INTO draw_requests (id, project_id, draw_number, title, period_start, period_end, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, body.project_id, drawNumber, body.title, body.period_start, body.period_end, body.status || "draft");

  // Auto-populate from budget categories
  if (body.auto_populate) {
    const categories = db.prepare("SELECT * FROM budget_categories WHERE project_id=? ORDER BY sort_order")
      .all(body.project_id) as { id: string; name: string; budgeted_amount: number }[];

    const insertItem = db.prepare(`
      INSERT INTO draw_request_items (id, draw_request_id, budget_category_id, description, scheduled_value, previous_applications, current_application, materials_stored, retainage_percent)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const cat of categories) {
      // Calculate previous applications from prior draw requests
      const prevApps = db.prepare(`
        SELECT COALESCE(SUM(dri.current_application), 0) as total
        FROM draw_request_items dri
        JOIN draw_requests dr ON dr.id = dri.draw_request_id
        WHERE dr.project_id = ? AND dri.budget_category_id = ? AND dr.draw_number < ?
      `).get(body.project_id, cat.id, drawNumber) as { total: number };

      insertItem.run(uuid(), id, cat.id, cat.name, cat.budgeted_amount, prevApps.total, 0, 0, body.retainage_percent || 10);
    }
  }

  return NextResponse.json({ id, draw_number: drawNumber });
}
