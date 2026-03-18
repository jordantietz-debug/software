"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Stats {
  invoicesPending: number;
  totalDue: number;
  projectCount: number;
  upcomingBills: number;
}

export default function Dashboard() {
  const [stats, setStats] = useState<Stats>({ invoicesPending: 0, totalDue: 0, projectCount: 0, upcomingBills: 0 });
  const [recentInvoices, setRecentInvoices] = useState<Record<string, unknown>[]>([]);

  useEffect(() => {
    Promise.all([
      fetch("/api/invoices").then((r) => r.json()),
      fetch("/api/projects").then((r) => r.json()),
    ]).then(([invoices, projects]) => {
      const pending = invoices.filter((i: Record<string, unknown>) => i.status === "pending" || i.status === "categorized");
      const totalDue = pending.reduce((s: number, i: Record<string, unknown>) => s + ((i.total_amount as number) || 0), 0);
      const now = new Date();
      const weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      const upcoming = pending.filter((i: Record<string, unknown>) => {
        if (!i.due_date) return false;
        const d = new Date(i.due_date as string);
        return d <= weekFromNow;
      });
      setStats({
        invoicesPending: pending.length,
        totalDue,
        projectCount: projects.filter((p: Record<string, unknown>) => p.status === "active").length,
        upcomingBills: upcoming.length,
      });
      setRecentInvoices(invoices.slice(0, 5));
    });
  }, []);

  const fmt = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Dashboard</h2>

      <div className="grid grid-cols-4 gap-4 mb-8">
        {[
          { label: "Pending Invoices", value: stats.invoicesPending, color: "text-blue-600", bg: "bg-blue-50" },
          { label: "Total Amount Due", value: fmt(stats.totalDue), color: "text-red-600", bg: "bg-red-50" },
          { label: "Active Projects", value: stats.projectCount, color: "text-green-600", bg: "bg-green-50" },
          { label: "Bills Due This Week", value: stats.upcomingBills, color: "text-amber-600", bg: "bg-amber-50" },
        ].map((card) => (
          <div key={card.label} className={`card ${card.bg}`}>
            <p className="text-sm text-gray-600 mb-1">{card.label}</p>
            <p className={`text-2xl font-bold ${card.color}`}>{card.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">Recent Invoices</h3>
            <Link href="/invoices" className="text-sm text-blue-600 hover:underline">View all</Link>
          </div>
          {recentInvoices.length === 0 ? (
            <p className="text-gray-500 text-sm">No invoices yet. <Link href="/invoices" className="text-blue-600 hover:underline">Upload one</Link></p>
          ) : (
            <table>
              <thead>
                <tr><th>Vendor</th><th>Amount</th><th>Status</th></tr>
              </thead>
              <tbody>
                {recentInvoices.map((inv) => (
                  <tr key={inv.id as string}>
                    <td>{(inv.vendor_name as string) || "—"}</td>
                    <td>{fmt((inv.total_amount as number) || 0)}</td>
                    <td><span className={`badge badge-${inv.status === "paid" ? "success" : inv.status === "categorized" ? "primary" : "warning"}`}>{inv.status as string}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">Quick Actions</h3>
          </div>
          <div className="space-y-3">
            <Link href="/invoices?upload=true" className="btn btn-primary w-full justify-center">Upload Invoice</Link>
            <Link href="/projects" className="btn btn-secondary w-full justify-center">Manage Projects</Link>
            <Link href="/draw-requests" className="btn btn-secondary w-full justify-center">Create Draw Request</Link>
            <Link href="/cashflow" className="btn btn-secondary w-full justify-center">Cash Flow Projection</Link>
            <a href="/api/export/quickbooks" className="btn btn-secondary w-full justify-center">Export to QuickBooks</a>
          </div>
        </div>
      </div>
    </div>
  );
}
