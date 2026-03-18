import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuid } from "uuid";
import fs from "fs";
import path from "path";

// Ensure draw_templates table exists
function ensureTable(db: ReturnType<typeof getDb>) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS draw_templates (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      lender_name TEXT,
      description TEXT,
      file_type TEXT NOT NULL DEFAULT 'xlsx',
      source_file_path TEXT,
      field_mappings TEXT DEFAULT '{}',
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);
}

export async function GET() {
  const db = getDb();
  ensureTable(db);
  const templates = db.prepare("SELECT * FROM draw_templates ORDER BY created_at DESC").all();
  const parsed = (templates as Record<string, unknown>[]).map((t) => ({
    ...t,
    field_mappings: JSON.parse((t.field_mappings as string) || "{}"),
  }));
  return NextResponse.json(parsed);
}

export async function POST(req: NextRequest) {
  const db = getDb();
  ensureTable(db);

  const contentType = req.headers.get("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData();
    const file = formData.get("file") as File;
    const name = formData.get("name") as string;
    const lenderName = formData.get("lender_name") as string;
    const description = formData.get("description") as string;

    if (!file || !name) return NextResponse.json({ error: "File and name required" }, { status: 400 });

    const uploadsDir = path.join(process.cwd(), "uploads", "templates");
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

    const id = uuid();
    const ext = file.name.split(".").pop() || "xlsx";
    const fileName = `${id}.${ext}`;
    const filePath = path.join(uploadsDir, fileName);
    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(filePath, buffer);

    db.prepare(`
      INSERT INTO draw_templates (id, name, lender_name, description, file_type, source_file_path)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, name, lenderName, description, ext, fileName);

    return NextResponse.json({ id });
  }

  // JSON body - update mappings
  const body = await req.json();
  if (body.id) {
    db.prepare("UPDATE draw_templates SET field_mappings=?, name=?, lender_name=?, description=? WHERE id=?")
      .run(JSON.stringify(body.field_mappings || {}), body.name, body.lender_name, body.description, body.id);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Invalid request" }, { status: 400 });
}
