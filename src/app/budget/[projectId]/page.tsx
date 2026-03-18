"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

interface BudgetData {
  project: { id: string; name: string; client: string; total_budget: number; start_date: string; end_date: string };
  categories: { id: string; name: string; budgeted_amount: number; spent: number; remaining: number }[];
  summary: {
    total_budget: number;
    total_spent: number;
    total_remaining: number;
    percent_spent: number;
    weekly_burn_rate: number;
    weeks_remaining: number;
    projected_over_under: number;
  };
}

export default function ProjectBudgetPage() {
  const { projectId } = useParams();
  const [data, setData] = useState<BudgetData | null>(null);

  const load = useCallback(() => {
    fetch(`/api/budget/${projectId}`).then((r) => r.json()).then(setData);
  }, [projectId]);

  useEffect(() => { load(); }, [load]);

  const fmt = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
  const pct = (n: number) => `${Math.round(n)}%`;

  if (!data) return <div className="p-8">Loading...</div>;

  const { project, categories, summary } = data;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold">{project.name} - Budget</h2>
          {project.client && <p className="text-gray-500">{project.client}</p>}
        </div>
        <Link href="/budget" className="btn btn-secondary">Back</Link>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="card bg-blue-50">
          <p className="text-sm text-gray-600">Total Budget</p>
          <p className="text-2xl font-bold text-blue-600">{fmt(summary.total_budget)}</p>
        </div>
        <div className="card bg-amber-50">
          <p className="text-sm text-gray-600">Spent</p>
          <p className="text-2xl font-bold text-amber-600">{fmt(summary.total_spent)}</p>
          <p className="text-xs text-gray-500">{pct(summary.percent_spent)} of budget</p>
        </div>
        <div className={`card ${summary.total_remaining >= 0 ? "bg-green-50" : "bg-red-50"}`}>
          <p className="text-sm text-gray-600">Remaining</p>
          <p className={`text-2xl font-bold ${summary.total_remaining >= 0 ? "text-green-600" : "text-red-600"}`}>{fmt(summary.total_remaining)}</p>
        </div>
        <div className={`card ${summary.projected_over_under >= 0 ? "bg-green-50" : "bg-red-50"}`}>
          <p className="text-sm text-gray-600">Projected Variance</p>
          <p className={`text-2xl font-bold ${summary.projected_over_under >= 0 ? "text-green-600" : "text-red-600"}`}>
            {summary.projected_over_under >= 0 ? "Under: " : "Over: "}{fmt(Math.abs(summary.projected_over_under))}
          </p>
          {summary.weekly_burn_rate > 0 && <p className="text-xs text-gray-500">Burn rate: {fmt(summary.weekly_burn_rate)}/week</p>}
        </div>
      </div>

      {/* Budget Progress Bar */}
      <div className="card mb-6">
        <h3 className="font-semibold mb-3">Overall Progress</h3>
        <div className="w-full bg-gray-200 rounded-full h-6 relative">
          <div
            className={`h-6 rounded-full ${summary.percent_spent > 100 ? "bg-red-500" : summary.percent_spent > 80 ? "bg-amber-500" : "bg-green-500"}`}
            style={{ width: `${Math.min(100, summary.percent_spent)}%` }}
          />
          <span className="absolute inset-0 flex items-center justify-center text-xs font-medium">{pct(summary.percent_spent)}</span>
        </div>
      </div>

      {/* Category Breakdown */}
      <div className="card">
        <h3 className="font-semibold mb-4">Budget Categories</h3>
        {categories.length === 0 ? (
          <p className="text-gray-500 text-sm">No budget categories. <Link href="/projects" className="text-blue-600">Edit project</Link> to add them.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Category</th>
                <th>Budgeted</th>
                <th>Spent</th>
                <th>Remaining</th>
                <th>% Used</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((cat) => {
                const catPct = cat.budgeted_amount > 0 ? (cat.spent / cat.budgeted_amount) * 100 : 0;
                return (
                  <tr key={cat.id}>
                    <td className="font-medium">{cat.name}</td>
                    <td>{fmt(cat.budgeted_amount)}</td>
                    <td>{fmt(cat.spent)}</td>
                    <td className={cat.remaining < 0 ? "text-red-600 font-medium" : ""}>{fmt(cat.remaining)}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="w-20 bg-gray-200 rounded-full h-2">
                          <div className={`h-2 rounded-full ${catPct > 100 ? "bg-red-500" : catPct > 80 ? "bg-amber-500" : "bg-green-500"}`} style={{ width: `${Math.min(100, catPct)}%` }} />
                        </div>
                        <span className="text-xs">{pct(catPct)}</span>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${catPct > 100 ? "badge-danger" : catPct > 80 ? "badge-warning" : "badge-success"}`}>
                        {catPct > 100 ? "Over" : catPct > 80 ? "At Risk" : "On Track"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
