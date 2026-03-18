"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import type { Invoice, InvoiceLineItem, ExpenseAccount } from "@/lib/types";

interface Project { id: string; name: string }
interface BudgetCategory { id: string; name: string; project_id: string }

export default function InvoiceDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [accounts, setAccounts] = useState<ExpenseAccount[]>([]);
  const [categories, setCategories] = useState<BudgetCategory[]>([]);
  const [lineItems, setLineItems] = useState<InvoiceLineItem[]>([]);
  const [form, setForm] = useState({ vendor_name: "", invoice_number: "", invoice_date: "", due_date: "", total_amount: 0, description: "" });

  const loadInvoice = useCallback(async () => {
    const res = await fetch(`/api/invoices/${id}`);
    const data = await res.json();
    setInvoice(data);
    setForm({
      vendor_name: data.vendor_name || "",
      invoice_number: data.invoice_number || "",
      invoice_date: data.invoice_date || "",
      due_date: data.due_date || "",
      total_amount: data.total_amount || 0,
      description: data.description || "",
    });
    setLineItems(data.line_items || []);
  }, [id]);

  useEffect(() => {
    loadInvoice();
    fetch("/api/projects").then((r) => r.json()).then(setProjects);
    fetch("/api/invoices/accounts").then((r) => r.json()).then(setAccounts);
  }, [loadInvoice]);

  // Load budget categories when project is selected for a line item
  async function loadCategoriesForProject(projectId: string) {
    if (!projectId) return;
    const res = await fetch(`/api/projects/${projectId}`);
    const data = await res.json();
    setCategories(data.budget_categories || []);
  }

  function addLineItem() {
    setLineItems([...lineItems, {
      id: crypto.randomUUID(),
      invoice_id: id as string,
      description: "",
      amount: 0,
    }]);
  }

  function updateLineItem(index: number, field: string, value: string | number) {
    const updated = [...lineItems];
    (updated[index] as unknown as Record<string, unknown>)[field] = value;
    if (field === "project_id") loadCategoriesForProject(value as string);
    setLineItems(updated);
  }

  function removeLineItem(index: number) {
    setLineItems(lineItems.filter((_, i) => i !== index));
  }

  function splitLineItem(index: number) {
    const item = lineItems[index];
    const half = item.amount / 2;
    const updated = [...lineItems];
    updated[index] = { ...item, amount: half };
    updated.splice(index + 1, 0, {
      id: crypto.randomUUID(),
      invoice_id: id as string,
      description: item.description,
      amount: half,
    });
    setLineItems(updated);
  }

  async function save(status: string = "categorized") {
    await fetch("/api/invoices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        ...form,
        status,
        line_items: lineItems,
      }),
    });
    router.push("/invoices");
  }

  const fmt = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
  const lineTotal = lineItems.reduce((s, li) => s + (li.amount || 0), 0);

  if (!invoice) return <div className="p-8">Loading...</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">
          {invoice.status === "pending" ? "Categorize Invoice" : "Invoice Detail"}
        </h2>
        <button onClick={() => router.back()} className="btn btn-secondary">Back</button>
      </div>

      {invoice.raw_extracted_text && (
        <details className="card mb-4">
          <summary className="cursor-pointer font-medium text-sm">Extracted PDF Text</summary>
          <pre className="mt-2 text-xs bg-gray-50 p-3 rounded max-h-48 overflow-auto whitespace-pre-wrap">{invoice.raw_extracted_text}</pre>
        </details>
      )}

      <div className="card mb-6">
        <h3 className="font-semibold mb-4">Invoice Details</h3>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="text-sm text-gray-600">Vendor Name</label>
            <input className="input" value={form.vendor_name} onChange={(e) => setForm({ ...form, vendor_name: e.target.value })} />
          </div>
          <div>
            <label className="text-sm text-gray-600">Invoice Number</label>
            <input className="input" value={form.invoice_number} onChange={(e) => setForm({ ...form, invoice_number: e.target.value })} />
          </div>
          <div>
            <label className="text-sm text-gray-600">Description</label>
            <input className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div>
            <label className="text-sm text-gray-600">Invoice Date</label>
            <input type="date" className="input" value={form.invoice_date} onChange={(e) => setForm({ ...form, invoice_date: e.target.value })} />
          </div>
          <div>
            <label className="text-sm text-gray-600">Due Date</label>
            <input type="date" className="input" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
          </div>
          <div>
            <label className="text-sm text-gray-600">Total Amount</label>
            <input type="number" step="0.01" className="input" value={form.total_amount} onChange={(e) => setForm({ ...form, total_amount: parseFloat(e.target.value) || 0 })} />
          </div>
        </div>
      </div>

      <div className="card mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold">Line Items &amp; Categorization</h3>
          <button onClick={addLineItem} className="btn btn-primary text-sm">+ Add Line</button>
        </div>
        <p className="text-xs text-gray-500 mb-3">Split expenses across multiple projects and accounts. Use the split button to divide a line item.</p>

        {lineItems.length === 0 ? (
          <p className="text-gray-500 text-sm py-4 text-center">No line items. Click &quot;Add Line&quot; to categorize this invoice.</p>
        ) : (
          <div className="space-y-3">
            {lineItems.map((item, i) => (
              <div key={item.id} className="border rounded-lg p-3 bg-gray-50">
                <div className="grid grid-cols-6 gap-3">
                  <div className="col-span-2">
                    <label className="text-xs text-gray-500">Description</label>
                    <input className="input" value={item.description || ""} onChange={(e) => updateLineItem(i, "description", e.target.value)} />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Amount</label>
                    <input type="number" step="0.01" className="input" value={item.amount} onChange={(e) => updateLineItem(i, "amount", parseFloat(e.target.value) || 0)} />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Project</label>
                    <select className="input" value={item.project_id || ""} onChange={(e) => updateLineItem(i, "project_id", e.target.value)}>
                      <option value="">— None —</option>
                      {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Expense Account</label>
                    <select className="input" value={item.expense_account_id || ""} onChange={(e) => updateLineItem(i, "expense_account_id", e.target.value)}>
                      <option value="">— None —</option>
                      {accounts.map((a) => <option key={a.id} value={a.id}>{a.code} - {a.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Budget Category</label>
                    <select className="input" value={item.budget_category_id || ""} onChange={(e) => updateLineItem(i, "budget_category_id", e.target.value)}>
                      <option value="">— None —</option>
                      {categories.filter((c) => !item.project_id || c.project_id === item.project_id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="flex gap-2 mt-2">
                  <button onClick={() => splitLineItem(i)} className="text-xs text-blue-600 hover:underline">Split</button>
                  <button onClick={() => removeLineItem(i)} className="text-xs text-red-600 hover:underline">Remove</button>
                </div>
              </div>
            ))}

            <div className="flex justify-between items-center pt-3 border-t">
              <span className="text-sm text-gray-600">Line items total: <strong>{fmt(lineTotal)}</strong></span>
              {Math.abs(lineTotal - form.total_amount) > 0.01 && (
                <span className="text-sm text-red-600">Difference from invoice: {fmt(form.total_amount - lineTotal)}</span>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex gap-3">
        <button onClick={() => save("categorized")} className="btn btn-primary">Save &amp; Categorize</button>
        <button onClick={() => save("pending")} className="btn btn-secondary">Save as Draft</button>
      </div>
    </div>
  );
}
