import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const invoice = db.prepare("SELECT * FROM invoices WHERE id=?").get(id) as Record<string, unknown> | undefined;
  if (!invoice) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { apiKey } = await req.json();
  if (!apiKey) return NextResponse.json({ error: "API key required" }, { status: 400 });

  const extractedText = invoice.raw_extracted_text as string || "";

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 2000,
        messages: [{
          role: "user",
          content: `Extract invoice information from this text. Return a JSON object with these fields:
- vendor_name: string
- invoice_number: string
- invoice_date: string (YYYY-MM-DD format)
- due_date: string (YYYY-MM-DD format, estimate net-30 from invoice date if not found)
- total_amount: number
- description: string (brief description of what the invoice is for)
- line_items: array of { description: string, amount: number }

Return ONLY valid JSON, no markdown or explanation.

Invoice text:
${extractedText}`
        }]
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json({ error: `AI API error: ${errText}` }, { status: 500 });
    }

    const aiResult = await response.json();
    const content = aiResult.content?.[0]?.text || "";

    // Parse JSON from AI response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json({ error: "Could not parse AI response" }, { status: 500 });
    }

    const parsed = JSON.parse(jsonMatch[0]);
    return NextResponse.json({ extracted: parsed });
  } catch (err) {
    return NextResponse.json({ error: `Extraction failed: ${err}` }, { status: 500 });
  }
}
