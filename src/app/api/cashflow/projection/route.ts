import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { addDays, addWeeks, addMonths, addQuarters, addYears, format, parseISO, isBefore, isAfter, isEqual } from "date-fns";

interface CfEntry {
  id: string;
  description: string;
  amount: number;
  entry_type: "income" | "expense";
  frequency: string;
  start_date: string;
  end_date: string | null;
  project_id: string | null;
  category: string | null;
}

function getNextDate(current: Date, frequency: string): Date {
  switch (frequency) {
    case "weekly": return addWeeks(current, 1);
    case "bi-weekly": return addWeeks(current, 2);
    case "monthly": return addMonths(current, 1);
    case "quarterly": return addQuarters(current, 1);
    case "annually": return addYears(current, 1);
    default: return addDays(current, 999999); // one-time, won't repeat
  }
}

export async function GET(req: NextRequest) {
  const db = getDb();
  const months = parseInt(req.nextUrl.searchParams.get("months") || "6");
  const startBalance = parseFloat(req.nextUrl.searchParams.get("start_balance") || "0");

  const entries = db.prepare("SELECT * FROM cashflow_entries").all() as CfEntry[];

  // Also include pending invoices as expenses
  const invoices = db.prepare(`
    SELECT id, vendor_name as description, total_amount as amount, due_date as start_date
    FROM invoices WHERE status IN ('pending', 'categorized') AND due_date IS NOT NULL
  `).all() as { id: string; description: string; amount: number; start_date: string }[];

  const startDate = new Date();
  const endDate = addMonths(startDate, months);

  // Generate daily buckets (grouped by week for display)
  const weeklyBuckets: Map<string, {
    inflows: number;
    outflows: number;
    details: { description: string; amount: number; type: string }[];
  }> = new Map();

  // Process recurring and one-time entries
  for (const entry of entries) {
    let current = parseISO(entry.start_date);
    const entryEnd = entry.end_date ? parseISO(entry.end_date) : endDate;

    while ((isBefore(current, endDate) || isEqual(current, endDate)) &&
           (isBefore(current, entryEnd) || isEqual(current, entryEnd))) {
      if (isAfter(current, startDate) || isEqual(current, startDate)) {
        // Get week start (Monday)
        const weekStart = new Date(current);
        weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1);
        const key = format(weekStart, "yyyy-MM-dd");

        if (!weeklyBuckets.has(key)) {
          weeklyBuckets.set(key, { inflows: 0, outflows: 0, details: [] });
        }
        const bucket = weeklyBuckets.get(key)!;

        if (entry.entry_type === "income") {
          bucket.inflows += entry.amount;
        } else {
          bucket.outflows += entry.amount;
        }
        bucket.details.push({ description: entry.description, amount: entry.amount, type: entry.entry_type });
      }

      if (entry.frequency === "one-time") break;
      current = getNextDate(current, entry.frequency);
    }
  }

  // Process invoice due dates
  for (const inv of invoices) {
    const dueDate = parseISO(inv.start_date);
    if ((isAfter(dueDate, startDate) || isEqual(dueDate, startDate)) && isBefore(dueDate, endDate)) {
      const weekStart = new Date(dueDate);
      weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1);
      const key = format(weekStart, "yyyy-MM-dd");

      if (!weeklyBuckets.has(key)) {
        weeklyBuckets.set(key, { inflows: 0, outflows: 0, details: [] });
      }
      const bucket = weeklyBuckets.get(key)!;
      bucket.outflows += inv.amount;
      bucket.details.push({ description: `Invoice: ${inv.description || "Unknown vendor"}`, amount: inv.amount, type: "expense" });
    }
  }

  // Sort and build projection
  const sortedKeys = Array.from(weeklyBuckets.keys()).sort();
  let runningBalance = startBalance;
  const projection = sortedKeys.map((key) => {
    const bucket = weeklyBuckets.get(key)!;
    const net = bucket.inflows - bucket.outflows;
    runningBalance += net;
    return {
      date: key,
      inflows: bucket.inflows,
      outflows: bucket.outflows,
      net,
      running_balance: runningBalance,
      details: bucket.details,
    };
  });

  return NextResponse.json({ projection, start_balance: startBalance });
}
