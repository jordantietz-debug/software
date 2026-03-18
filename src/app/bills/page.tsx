"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import type { Invoice } from "@/lib/types";

export default function BillsPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [filter, setFilter] = useState<"all" | "overdue" | "thisWeek" | "thisMonth">("all");

  const load = useCallback(() => {
    fetch("/api/invoices").then((r) => r.json()).then((data: Invoice[]) => {
      setInvoices(data.filter((i) => i.status !== "paid"));
    });
  }, []);

  useEffect(() => { load(); }, [load]);

  const now = new Date();
  const endOfWeek = new Date(now); endOfWeek.setDate(endOfWeek.getDate() + (7 - endOfWeek.getDay()));
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

  const filtered = invoices.filter((inv) => {
    if (!inv.due_date) return filter === "all";
    const d = new Date(inv.due_date);
    switch (filter) {
      case "overdue": return d < now;
      case "thisWeek": return d <= endOfWeek;
      case "thisMonth": return d <= endOfMonth;
      default: return true;
    }
  }).sort((a, b) => {
    if (!a.due_date) return 1;
    if (!b.due_date) return -1;
    return new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
  });

  const totalDue = filtered.reduce((s, i) => s + i.total_amount, 0);
  const fmt = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Bills Due</h2>
        <a href="/api/export/quickbooks" className="btn btn-secondary">Export to QuickBooks</a>
      </div>

      <div className="flex gap-2 mb-4">
        {(["all", "overdue", "thisWeek", "thisMonth"] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`btn ${filter === f ? "btn-primary" : "btn-secondary"} text-sm`}>
            {f === "all" ? "All" : f === "overdue" ? "Overdue" : f === "thisWeek" ? "This Week" : "This Month"}
          </button>
        ))}
      </div>

      <div className="card mb-4">
        <div className="flex gap-6">
          <div><span className="text-sm text-gray-500">Bills shown:</span> <strong>{filtered.length}</strong></div>
          <div><span className="text-sm text-gray-500">Total due:</span> <strong className="text-red-600">{fmt(totalDue)}</strong></div>
        </div>
      </div>

      <div className="card">
        {filtered.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No bills match this filter.</p>
        ) : (
          <table>
            <thead>
              <tr><th>Vendor</th><th>Invoice #</th><th>Due Date</th><th>Amount</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {filtered.map((inv) => {
                const isOverdue = inv.due_date && new Date(inv.due_date) < now;
                return (
                  <tr key={inv.id}>
                    <td className="font-medium">{inv.vendor_name || "—"}</td>
                    <td>{inv.invoice_number || "—"}</td>
                    <td className={isOverdue ? "text-red-600 font-medium" : ""}>{inv.due_date || "—"}{isOverdue ? " (OVERDUE)" : ""}</td>
                    <td className="font-medium">{fmt(inv.total_amount)}</td>
                    <td><span className={`badge badge-${inv.status === "categorized" ? "primary" : "warning"}`}>{inv.status}</span></td>
                    <td><Link href={`/invoices/${inv.id}`} className="btn btn-secondary text-xs py-1 px-2">View</Link></td>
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
