"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import type { DrawRequest, DrawRequestItem } from "@/lib/types";

export default function DrawRequestDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [draw, setDraw] = useState<DrawRequest | null>(null);
  const [items, setItems] = useState<DrawRequestItem[]>([]);
  const [form, setForm] = useState({ title: "", period_start: "", period_end: "", status: "draft" });

  const load = useCallback(async () => {
    const res = await fetch(`/api/draw-requests/${id}`);
    const data = await res.json();
    setDraw(data);
    setItems(data.items || []);
    setForm({ title: data.title || "", period_start: data.period_start || "", period_end: data.period_end || "", status: data.status || "draft" });
  }, [id]);

  useEffect(() => { load(); }, [load]);

  function updateItem(index: number, field: string, value: number) {
    const updated = [...items];
    (updated[index] as unknown as Record<string, unknown>)[field] = value;
    setItems(updated);
  }

  async function save() {
    await fetch(`/api/draw-requests/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, items }),
    });
    router.push("/draw-requests");
  }

  const fmt = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);

  if (!draw) return <div className="p-8">Loading...</div>;

  // Calculate AIA G702/G703 style totals
  const totals = items.reduce((acc, item) => ({
    scheduled: acc.scheduled + item.scheduled_value,
    previous: acc.previous + item.previous_applications,
    current: acc.current + item.current_application,
    stored: acc.stored + item.materials_stored,
    totalCompleted: acc.totalCompleted + item.previous_applications + item.current_application + item.materials_stored,
  }), { scheduled: 0, previous: 0, current: 0, stored: 0, totalCompleted: 0 });

  const totalRetainage = items.reduce((s, item) => {
    const completed = item.previous_applications + item.current_application + item.materials_stored;
    return s + completed * (item.retainage_percent / 100);
  }, 0);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold">Draw Request #{draw.draw_number}</h2>
          <p className="text-gray-500">{draw.project_name}</p>
        </div>
        <button onClick={() => router.back()} className="btn btn-secondary">Back</button>
      </div>

      <div className="card mb-6">
        <div className="grid grid-cols-4 gap-4">
          <div>
            <label className="text-sm text-gray-600">Title</label>
            <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div>
            <label className="text-sm text-gray-600">Period Start</label>
            <input type="date" className="input" value={form.period_start} onChange={(e) => setForm({ ...form, period_start: e.target.value })} />
          </div>
          <div>
            <label className="text-sm text-gray-600">Period End</label>
            <input type="date" className="input" value={form.period_end} onChange={(e) => setForm({ ...form, period_end: e.target.value })} />
          </div>
          <div>
            <label className="text-sm text-gray-600">Status</label>
            <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="draft">Draft</option>
              <option value="submitted">Submitted</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
        </div>
      </div>

      {/* AIA G703 Style Table */}
      <div className="card mb-6 overflow-x-auto">
        <h3 className="font-semibold mb-4">Schedule of Values (AIA G703 Format)</h3>
        <table className="text-sm">
          <thead>
            <tr>
              <th>#</th>
              <th>Description</th>
              <th>Scheduled Value</th>
              <th>Previous Applications</th>
              <th>This Period</th>
              <th>Materials Stored</th>
              <th>Total Completed</th>
              <th>% Complete</th>
              <th>Balance to Finish</th>
              <th>Retainage %</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, i) => {
              const totalCompleted = item.previous_applications + item.current_application + item.materials_stored;
              const pctComplete = item.scheduled_value > 0 ? (totalCompleted / item.scheduled_value) * 100 : 0;
              const balance = item.scheduled_value - totalCompleted;
              return (
                <tr key={item.id}>
                  <td>{i + 1}</td>
                  <td className="font-medium">{item.category_name || item.description}</td>
                  <td>{fmt(item.scheduled_value)}</td>
                  <td>{fmt(item.previous_applications)}</td>
                  <td>
                    <input type="number" step="0.01" className="input w-28"
                      value={item.current_application}
                      onChange={(e) => updateItem(i, "current_application", parseFloat(e.target.value) || 0)} />
                  </td>
                  <td>
                    <input type="number" step="0.01" className="input w-28"
                      value={item.materials_stored}
                      onChange={(e) => updateItem(i, "materials_stored", parseFloat(e.target.value) || 0)} />
                  </td>
                  <td className="font-medium">{fmt(totalCompleted)}</td>
                  <td>
                    <div className="flex items-center gap-1">
                      <div className="w-12 bg-gray-200 rounded h-2">
                        <div className="h-2 rounded bg-blue-500" style={{ width: `${Math.min(100, pctComplete)}%` }} />
                      </div>
                      <span>{Math.round(pctComplete)}%</span>
                    </div>
                  </td>
                  <td>{fmt(balance)}</td>
                  <td>
                    <input type="number" step="0.1" className="input w-16"
                      value={item.retainage_percent}
                      onChange={(e) => updateItem(i, "retainage_percent", parseFloat(e.target.value) || 0)} />
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="font-bold bg-gray-50">
              <td colSpan={2}>TOTALS</td>
              <td>{fmt(totals.scheduled)}</td>
              <td>{fmt(totals.previous)}</td>
              <td>{fmt(totals.current)}</td>
              <td>{fmt(totals.stored)}</td>
              <td>{fmt(totals.totalCompleted)}</td>
              <td>{totals.scheduled > 0 ? `${Math.round((totals.totalCompleted / totals.scheduled) * 100)}%` : "—"}</td>
              <td>{fmt(totals.scheduled - totals.totalCompleted)}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Summary (G702 style) */}
      <div className="card mb-6">
        <h3 className="font-semibold mb-3">Application Summary (AIA G702)</h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="space-y-2">
            <div className="flex justify-between"><span>1. Original Contract Sum:</span><span className="font-medium">{fmt(totals.scheduled)}</span></div>
            <div className="flex justify-between"><span>2. Net Change by Change Orders:</span><span className="font-medium">{fmt(0)}</span></div>
            <div className="flex justify-between border-t pt-2"><span>3. Contract Sum to Date:</span><span className="font-bold">{fmt(totals.scheduled)}</span></div>
            <div className="flex justify-between"><span>4. Total Completed &amp; Stored to Date:</span><span className="font-medium">{fmt(totals.totalCompleted)}</span></div>
            <div className="flex justify-between"><span>5. Retainage ({items[0]?.retainage_percent || 10}%):</span><span className="font-medium">{fmt(totalRetainage)}</span></div>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between"><span>6. Total Earned Less Retainage:</span><span className="font-medium">{fmt(totals.totalCompleted - totalRetainage)}</span></div>
            <div className="flex justify-between"><span>7. Less Previous Payments:</span><span className="font-medium">{fmt(totals.previous - (totals.previous * (items[0]?.retainage_percent || 10) / 100))}</span></div>
            <div className="flex justify-between border-t pt-2 text-lg"><span className="font-bold">8. Current Payment Due:</span>
              <span className="font-bold text-green-600">{fmt((totals.current + totals.stored) - ((totals.current + totals.stored) * (items[0]?.retainage_percent || 10) / 100))}</span>
            </div>
            <div className="flex justify-between"><span>9. Balance to Finish (incl. retainage):</span><span className="font-medium">{fmt(totals.scheduled - totals.totalCompleted + totalRetainage)}</span></div>
          </div>
        </div>
      </div>

      <div className="flex gap-3">
        <button onClick={save} className="btn btn-primary">Save Draw Request</button>
        <button onClick={() => { setForm({ ...form, status: "submitted" }); save(); }} className="btn btn-secondary">Save &amp; Submit</button>
      </div>
    </div>
  );
}
