import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import fs from "fs";
import path from "path";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const template = db.prepare("SELECT * FROM draw_templates WHERE id=?").get(id) as Record<string, unknown> | undefined;
  if (!template) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({
    ...template,
    field_mappings: JSON.parse((template.field_mappings as string) || "{}"),
  });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const template = db.prepare("SELECT source_file_path FROM draw_templates WHERE id=?").get(id) as { source_file_path?: string } | undefined;
  if (template?.source_file_path) {
    const filePath = path.join(process.cwd(), "uploads", "templates", template.source_file_path);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  db.prepare("DELETE FROM draw_templates WHERE id=?").run(id);
  return NextResponse.json({ ok: true });
}
