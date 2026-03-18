"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import type { Project } from "@/lib/types";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", client: "", total_budget: 0, start_date: "", end_date: "", categories: [{ name: "", budgeted_amount: 0 }] });

  const load = useCallback(() => {
    fetch("/api/projects").then((r) => r.json()).then(setProjects);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        budget_categories: form.categories.filter((c) => c.name.trim()),
      }),
    });
    setShowForm(false);
    setForm({ name: "", description: "", client: "", total_budget: 0, start_date: "", end_date: "", categories: [{ name: "", budgeted_amount: 0 }] });
    load();
  }

  async function deleteProject(id: string) {
    if (!confirm("Delete this project and all associated data?")) return;
    await fetch(`/api/projects/${id}`, { method: "DELETE" });
    load();
  }

  const fmt = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Projects</h2>
        <button onClick={() => setShowForm(!showForm)} className="btn btn-primary">
          {showForm ? "Cancel" : "+ New Project"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={createProject} className="card mb-6">
          <h3 className="font-semibold mb-4">New Project</h3>
          <div className="grid grid-cols-3 gap-4 mb-4">
            <div>
              <label className="text-sm text-gray-600">Project Name *</label>
              <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="text-sm text-gray-600">Client</label>
              <input className="input" value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })} />
            </div>
            <div>
              <label className="text-sm text-gray-600">Total Budget</label>
              <input type="number" step="0.01" className="input" value={form.total_budget} onChange={(e) => setForm({ ...form, total_budget: parseFloat(e.target.value) || 0 })} />
            </div>
            <div>
              <label className="text-sm text-gray-600">Description</label>
              <input className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div>
              <label className="text-sm text-gray-600">Start Date</label>
              <input type="date" className="input" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
            </div>
            <div>
              <label className="text-sm text-gray-600">End Date</label>
              <input type="date" className="input" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
            </div>
          </div>

          <h4 className="font-medium text-sm mb-2">Budget Categories (for draw requests)</h4>
          {form.categories.map((cat, i) => (
            <div key={i} className="flex gap-3 mb-2">
              <input className="input" placeholder="Category name (e.g. Foundation, Framing, Electrical)" value={cat.name}
                onChange={(e) => { const cats = [...form.categories]; cats[i].name = e.target.value; setForm({ ...form, categories: cats }); }} />
              <input type="number" step="0.01" className="input w-40" placeholder="Budget amount" value={cat.budgeted_amount || ""}
                onChange={(e) => { const cats = [...form.categories]; cats[i].budgeted_amount = parseFloat(e.target.value) || 0; setForm({ ...form, categories: cats }); }} />
              <button type="button" onClick={() => { const cats = form.categories.filter((_, j) => j !== i); setForm({ ...form, categories: cats.length ? cats : [{ name: "", budgeted_amount: 0 }] }); }} className="text-red-500 text-sm">Remove</button>
            </div>
          ))}
          <button type="button" onClick={() => setForm({ ...form, categories: [...form.categories, { name: "", budgeted_amount: 0 }] })} className="text-sm text-blue-600 hover:underline mb-4">+ Add Category</button>

          <div className="flex gap-2">
            <button type="submit" className="btn btn-primary">Create Project</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-2 gap-4">
        {projects.map((p) => (
          <div key={p.id} className="card">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-semibold text-lg">{p.name}</h3>
                {p.client && <p className="text-sm text-gray-500">{p.client}</p>}
              </div>
              <span className={`badge badge-${p.status === "active" ? "success" : "warning"}`}>{p.status}</span>
            </div>
            {p.description && <p className="text-sm text-gray-600 mt-2">{p.description}</p>}
            <div className="mt-3 flex items-center gap-4 text-sm text-gray-500">
              <span>Budget: {fmt(p.total_budget)}</span>
              {p.start_date && <span>Start: {p.start_date}</span>}
              {p.end_date && <span>End: {p.end_date}</span>}
            </div>
            <div className="mt-3 flex gap-2">
              <Link href={`/budget/${p.id}`} className="btn btn-secondary text-xs">Budget Tracker</Link>
              <Link href={`/draw-requests?project=${p.id}`} className="btn btn-secondary text-xs">Draw Requests</Link>
              <button onClick={() => deleteProject(p.id)} className="btn btn-danger text-xs">Delete</button>
            </div>
          </div>
        ))}
        {projects.length === 0 && <p className="text-gray-500 col-span-2 text-center py-8">No projects yet.</p>}
      </div>
    </div>
  );
}
