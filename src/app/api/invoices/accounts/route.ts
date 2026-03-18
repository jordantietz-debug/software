import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuid } from "uuid";

export async function GET() {
  const db = getDb();
  const accounts = db.prepare("SELECT * FROM expense_accounts ORDER BY code").all();
  return NextResponse.json(accounts);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = getDb();
  const id = uuid();
  db.prepare("INSERT INTO expense_accounts (id, name, code, description, qb_account_name) VALUES (?, ?, ?, ?, ?)")
    .run(id, body.name, body.code, body.description, body.qb_account_name);
  return NextResponse.json({ id });
}
