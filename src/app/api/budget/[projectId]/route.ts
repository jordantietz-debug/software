import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const db = getDb();

  const project = db.prepare("SELECT * FROM projects WHERE id=?").get(projectId) as Record<string, unknown> | undefined;
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const categories = db.prepare(`
    SELECT bc.*,
      COALESCE(SUM(li.amount), 0) as spent,
      bc.budgeted_amount - COALESCE(SUM(li.amount), 0) as remaining
    FROM budget_categories bc
    LEFT JOIN invoice_line_items li ON li.budget_category_id = bc.id
    WHERE bc.project_id = ?
    GROUP BY bc.id
    ORDER BY bc.sort_order
  `).all(projectId) as Record<string, unknown>[];

  const totalBudget = (project.total_budget as number) || 0;
  const totalSpent = categories.reduce((sum, c) => sum + (c.spent as number), 0);
  const totalRemaining = totalBudget - totalSpent;

  // Forecast: calculate burn rate (avg spend per week) and projected completion
  const invoiceDates = db.prepare(`
    SELECT i.invoice_date, SUM(li.amount) as amount
    FROM invoice_line_items li
    JOIN invoices i ON i.id = li.invoice_id
    WHERE li.project_id = ?
    GROUP BY i.invoice_date
    ORDER BY i.invoice_date
  `).all(projectId) as { invoice_date: string; amount: number }[];

  let weeklyBurnRate = 0;
  let projectedOverUnder = 0;
  let weeksRemaining = 0;

  if (invoiceDates.length >= 2) {
    const first = new Date(invoiceDates[0].invoice_date);
    const last = new Date(invoiceDates[invoiceDates.length - 1].invoice_date);
    const weeks = Math.max(1, (last.getTime() - first.getTime()) / (7 * 24 * 60 * 60 * 1000));
    weeklyBurnRate = totalSpent / weeks;

    if (project.end_date) {
      const endDate = new Date(project.end_date as string);
      weeksRemaining = Math.max(0, (endDate.getTime() - Date.now()) / (7 * 24 * 60 * 60 * 1000));
      const projectedTotalSpend = totalSpent + weeklyBurnRate * weeksRemaining;
      projectedOverUnder = totalBudget - projectedTotalSpend;
    }
  }

  return NextResponse.json({
    project,
    categories,
    summary: {
      total_budget: totalBudget,
      total_spent: totalSpent,
      total_remaining: totalRemaining,
      percent_spent: totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0,
      weekly_burn_rate: weeklyBurnRate,
      weeks_remaining: weeksRemaining,
      projected_over_under: projectedOverUnder,
    },
  });
}
