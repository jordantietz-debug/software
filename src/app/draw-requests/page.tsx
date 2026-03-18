"use client";

import { Suspense, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { DrawRequest, Project } from "@/lib/types";

export default function DrawRequestsPageWrapper() {
  return <Suspense fallback={<div className="p-8">Loading...</div>}><DrawRequestsPage /></Suspense>;
}

function DrawRequestsPage() {
  const [draws, setDraws] = useState<DrawRequest[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [templates, setTemplates] = useState<{ id: string; name: string; lender_name: string }[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [showTemplate, setShowTemplate] = useState(false);
  const [form, setForm] = useState({ project_id: "", title: "", period_start: "", period_end: "", retainage_percent: 10, auto_populate: true });
  const [templateForm, setTemplateForm] = useState({ name: "", lender_name: "", description: "" });
  const [templateFile, setTemplateFile] = useState<File | null>(null);
  const searchParams = useSearchParams();

  const load = useCallback(() => {
    const projectFilter = searchParams.get("project");
    const url = projectFilter ? `/api/draw-requests?project_id=${projectFilter}` : "/api/draw-requests";
    fetch(url).then((r) => r.json()).then(setDraws);
    fetch("/api/projects").then((r) => r.json()).then(setProjects);
    fetch("/api/draw-requests/templates").then((r) => r.json()).then(setTemplates);
  }, [searchParams]);

  useEffect(() => { load(); }, [load]);

  async function createDraw(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/draw-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    setShowCreate(false);
    load();
    window.location.href = `/draw-requests/${data.id}`;
  }

  async function uploadTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!templateFile) return;
    const fd = new FormData();
    fd.append("file", templateFile);
    fd.append("name", templateForm.name);
    fd.append("lender_name", templateForm.lender_name);
    fd.append("description", templateForm.description);
    await fetch("/api/draw-requests/templates", { method: "POST", body: fd });
    setShowTemplate(false);
    setTemplateForm({ name: "", lender_name: "", description: "" });
    setTemplateFile(null);
    load();
  }

  async function deleteDraw(id: string) {
    if (!confirm("Delete this draw request?")) return;
    await fetch(`/api/draw-requests/${id}`, { method: "DELETE" });
    load();
  }

  const fmt = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Draw Requests</h2>
        <div className="flex gap-2">
          <button onClick={() => setShowTemplate(!showTemplate)} className="btn btn-secondary">
            {showTemplate ? "Cancel" : "Manage Templates"}
          </button>
          <button onClick={() => setShowCreate(!showCreate)} className="btn btn-primary">
            {showCreate ? "Cancel" : "+ New Draw Request"}
          </button>
        </div>
      </div>

      {showTemplate && (
        <div className="card mb-6">
          <h3 className="font-semibold mb-4">Lender Draw Templates</h3>
          <p className="text-sm text-gray-600 mb-4">Upload your lender&apos;s XLS/PDF template file, then map which fields from your draw data go into which cells/positions.</p>

          {templates.length > 0 && (
            <div className="mb-4">
              <h4 className="text-sm font-medium mb-2">Existing Templates</h4>
              <div className="space-y-2">
                {templates.map((t) => (
                  <div key={t.id} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                    <div>
                      <span className="font-medium">{t.name}</span>
                      {t.lender_name && <span className="text-sm text-gray-500 ml-2">({t.lender_name})</span>}
                    </div>
                    <Link href={`/draw-requests/templates/${t.id}`} className="btn btn-secondary text-xs">Configure Mapping</Link>
                  </div>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={uploadTemplate} className="border-t pt-4">
            <h4 className="text-sm font-medium mb-2">Upload New Template</h4>
            <div className="grid grid-cols-3 gap-3 mb-3">
              <div>
                <label className="text-xs text-gray-500">Template Name *</label>
                <input className="input" required value={templateForm.name} onChange={(e) => setTemplateForm({ ...templateForm, name: e.target.value })} />
              </div>
              <div>
                <label className="text-xs text-gray-500">Lender Name</label>
                <input className="input" value={templateForm.lender_name} onChange={(e) => setTemplateForm({ ...templateForm, lender_name: e.target.value })} />
              </div>
              <div>
                <label className="text-xs text-gray-500">Description</label>
                <input className="input" value={templateForm.description} onChange={(e) => setTemplateForm({ ...templateForm, description: e.target.value })} />
              </div>
            </div>
            <div className="flex gap-3 items-center">
              <input type="file" accept=".xlsx,.xls,.pdf" onChange={(e) => setTemplateFile(e.target.files?.[0] || null)} required />
              <button type="submit" className="btn btn-primary text-sm">Upload Template</button>
            </div>
          </form>
        </div>
      )}

      {showCreate && (
        <form onSubmit={createDraw} className="card mb-6">
          <h3 className="font-semibold mb-4">New Draw Request</h3>
          <div className="grid grid-cols-3 gap-4 mb-4">
            <div>
              <label className="text-sm text-gray-600">Project *</label>
              <select className="input" required value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })}>
                <option value="">Select project...</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm text-gray-600">Title</label>
              <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Draw #1 - Foundation" />
            </div>
            <div>
              <label className="text-sm text-gray-600">Retainage %</label>
              <input type="number" step="0.1" className="input" value={form.retainage_percent} onChange={(e) => setForm({ ...form, retainage_percent: parseFloat(e.target.value) || 10 })} />
            </div>
            <div>
              <label className="text-sm text-gray-600">Period Start</label>
              <input type="date" className="input" value={form.period_start} onChange={(e) => setForm({ ...form, period_start: e.target.value })} />
            </div>
            <div>
              <label className="text-sm text-gray-600">Period End</label>
              <input type="date" className="input" value={form.period_end} onChange={(e) => setForm({ ...form, period_end: e.target.value })} />
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.auto_populate} onChange={(e) => setForm({ ...form, auto_populate: e.target.checked })} />
                Auto-populate from budget
              </label>
            </div>
          </div>
          <button type="submit" className="btn btn-primary">Create Draw Request</button>
        </form>
      )}

      <div className="card">
        {draws.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No draw requests yet.</p>
        ) : (
          <table>
            <thead>
              <tr><th>Draw #</th><th>Project</th><th>Title</th><th>Period</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {draws.map((dr) => (
                <tr key={dr.id}>
                  <td className="font-medium">#{dr.draw_number}</td>
                  <td>{dr.project_name}</td>
                  <td>{dr.title || "—"}</td>
                  <td className="text-sm">{dr.period_start && dr.period_end ? `${dr.period_start} to ${dr.period_end}` : "—"}</td>
                  <td><span className={`badge badge-${dr.status === "submitted" ? "primary" : dr.status === "approved" ? "success" : "warning"}`}>{dr.status}</span></td>
                  <td className="flex gap-1">
                    <Link href={`/draw-requests/${dr.id}`} className="btn btn-secondary text-xs py-1 px-2">Edit</Link>
                    <button onClick={() => deleteDraw(dr.id)} className="btn btn-danger text-xs py-1 px-2">Del</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
