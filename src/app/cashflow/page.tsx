"use client";

import { useEffect, useState, useCallback } from "react";
import type { CashflowEntry, CashflowProjection, Project } from "@/lib/types";

export default function CashFlowPage() {
  const [entries, setEntries] = useState<CashflowEntry[]>([]);
  const [projection, setProjection] = useState<CashflowProjection[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [startBalance, setStartBalance] = useState(0);
  const [months, setMonths] = useState(6);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    description: "", amount: 0, entry_type: "expense" as "income" | "expense",
    frequency: "one-time", start_date: "", end_date: "", project_id: "", category: "",
  });

  const loadEntries = useCallback(() => {
    fetch("/api/cashflow").then((r) => r.json()).then(setEntries);
    fetch("/api/projects").then((r) => r.json()).then(setProjects);
  }, []);

  const loadProjection = useCallback(() => {
    fetch(`/api/cashflow/projection?months=${months}&start_balance=${startBalance}`)
      .then((r) => r.json())
      .then((data) => setProjection(data.projection || []));
  }, [months, startBalance]);

  useEffect(() => { loadEntries(); }, [loadEntries]);
  useEffect(() => { loadProjection(); }, [loadProjection]);

  async function addEntry(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/cashflow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setShowForm(false);
    setForm({ description: "", amount: 0, entry_type: "expense", frequency: "one-time", start_date: "", end_date: "", project_id: "", category: "" });
    loadEntries();
    loadProjection();
  }

  async function deleteEntry(id: string) {
    await fetch(`/api/cashflow?id=${id}`, { method: "DELETE" });
    loadEntries();
    loadProjection();
  }

  const fmt = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);

  // Find min balance for warning
  const minBalance = projection.length > 0 ? Math.min(...projection.map((p) => p.running_balance)) : 0;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Cash Flow Projection</h2>
        <button onClick={() => setShowForm(!showForm)} className="btn btn-primary">
          {showForm ? "Cancel" : "+ Add Entry"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={addEntry} className="card mb-6">
          <h3 className="font-semibold mb-4">New Cash Flow Entry</h3>
          <div className="grid grid-cols-4 gap-4 mb-4">
            <div className="col-span-2">
              <label className="text-sm text-gray-600">Description *</label>
              <input className="input" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div>
              <label className="text-sm text-gray-600">Amount *</label>
              <input type="number" step="0.01" className="input" required value={form.amount || ""} onChange={(e) => setForm({ ...form, amount: parseFloat(e.target.value) || 0 })} />
            </div>
            <div>
              <label className="text-sm text-gray-600">Type *</label>
              <select className="input" value={form.entry_type} onChange={(e) => setForm({ ...form, entry_type: e.target.value as "income" | "expense" })}>
                <option value="income">Income</option>
                <option value="expense">Expense</option>
              </select>
            </div>
            <div>
              <label className="text-sm text-gray-600">Frequency</label>
              <select className="input" value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value })}>
                <option value="one-time">One-time</option>
                <option value="weekly">Weekly</option>
                <option value="bi-weekly">Bi-weekly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="annually">Annually</option>
              </select>
            </div>
            <div>
              <label className="text-sm text-gray-600">Start Date *</label>
              <input type="date" className="input" required value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
            </div>
            <div>
              <label className="text-sm text-gray-600">End Date (for recurring)</label>
              <input type="date" className="input" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
            </div>
            <div>
              <label className="text-sm text-gray-600">Project (optional)</label>
              <select className="input" value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })}>
                <option value="">— None —</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm text-gray-600">Category</label>
              <input className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="e.g. Payroll, Rent" />
            </div>
          </div>
          <button type="submit" className="btn btn-primary">Add Entry</button>
        </form>
      )}

      {/* Controls */}
      <div className="card mb-6">
        <div className="flex gap-6 items-end">
          <div>
            <label className="text-sm text-gray-600">Starting Cash Balance</label>
            <input type="number" step="0.01" className="input w-40" value={startBalance || ""} onChange={(e) => setStartBalance(parseFloat(e.target.value) || 0)} />
          </div>
          <div>
            <label className="text-sm text-gray-600">Projection Period</label>
            <select className="input w-40" value={months} onChange={(e) => setMonths(parseInt(e.target.value))}>
              <option value={3}>3 months</option>
              <option value={6}>6 months</option>
              <option value={12}>12 months</option>
              <option value={24}>24 months</option>
            </select>
          </div>
          <button onClick={loadProjection} className="btn btn-secondary">Refresh</button>
        </div>
      </div>

      {minBalance < 0 && (
        <div className="card mb-4 bg-red-50 border-red-200">
          <p className="text-red-700 font-medium">Warning: Cash balance projected to go negative ({fmt(minBalance)}). Review your cash flow entries.</p>
        </div>
      )}

      {/* Projection Chart (simple bar representation) */}
      <div className="card mb-6">
        <h3 className="font-semibold mb-4">Weekly Projection</h3>
        {projection.length === 0 ? (
          <p className="text-gray-500 text-sm text-center py-4">No data. Add cash flow entries or invoices with due dates.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="text-sm">
              <thead>
                <tr><th>Week Of</th><th>Inflows</th><th>Outflows</th><th>Net</th><th>Balance</th><th>Visual</th></tr>
              </thead>
              <tbody>
                {projection.map((week) => {
                  const maxBal = Math.max(...projection.map((p) => Math.abs(p.running_balance)), 1);
                  const barWidth = Math.abs(week.running_balance) / maxBal * 100;
                  return (
                    <tr key={week.date}>
                      <td className="font-medium">{week.date}</td>
                      <td className="text-green-600">{week.inflows > 0 ? fmt(week.inflows) : "—"}</td>
                      <td className="text-red-600">{week.outflows > 0 ? fmt(week.outflows) : "—"}</td>
                      <td className={week.net >= 0 ? "text-green-600" : "text-red-600"}>{fmt(week.net)}</td>
                      <td className={`font-medium ${week.running_balance < 0 ? "text-red-600" : ""}`}>{fmt(week.running_balance)}</td>
                      <td className="w-40">
                        <div className="w-full bg-gray-100 rounded h-4 relative">
                          <div
                            className={`h-4 rounded ${week.running_balance >= 0 ? "bg-green-400" : "bg-red-400"}`}
                            style={{ width: `${Math.min(100, barWidth)}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Entries List */}
      <div className="card">
        <h3 className="font-semibold mb-4">Cash Flow Entries</h3>
        <p className="text-xs text-gray-500 mb-3">Pending invoices with due dates are automatically included as outflows.</p>
        {entries.length === 0 ? (
          <p className="text-gray-500 text-sm text-center py-4">No entries yet.</p>
        ) : (
          <table>
            <thead>
              <tr><th>Description</th><th>Type</th><th>Amount</th><th>Frequency</th><th>Start</th><th>End</th><th>Project</th><th></th></tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td className="font-medium">{entry.description}</td>
                  <td><span className={`badge ${entry.entry_type === "income" ? "badge-success" : "badge-danger"}`}>{entry.entry_type}</span></td>
                  <td className={entry.entry_type === "income" ? "text-green-600" : "text-red-600"}>{fmt(entry.amount)}</td>
                  <td>{entry.frequency}</td>
                  <td>{entry.start_date}</td>
                  <td>{entry.end_date || "—"}</td>
                  <td>{entry.project_name || "—"}</td>
                  <td><button onClick={() => deleteEntry(entry.id)} className="text-red-500 text-sm hover:underline">Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
