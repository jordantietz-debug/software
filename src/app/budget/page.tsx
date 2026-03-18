"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import type { Project } from "@/lib/types";

export default function BudgetPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const load = useCallback(() => { fetch("/api/projects").then((r) => r.json()).then(setProjects); }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Budget Tracker</h2>
      <p className="text-gray-600 mb-4">Select a project to view its budget breakdown and variance forecast.</p>
      <div className="grid grid-cols-2 gap-4">
        {projects.filter((p) => p.status === "active").map((p) => (
          <Link key={p.id} href={`/budget/${p.id}`} className="card hover:shadow-md transition-shadow">
            <h3 className="font-semibold text-lg">{p.name}</h3>
            {p.client && <p className="text-sm text-gray-500">{p.client}</p>}
            <p className="text-sm text-gray-500 mt-1">Budget: {new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(p.total_budget)}</p>
          </Link>
        ))}
        {projects.length === 0 && <p className="text-gray-500 col-span-2 text-center py-8">No projects. <Link href="/projects" className="text-blue-600">Create one</Link></p>}
      </div>
    </div>
  );
}
