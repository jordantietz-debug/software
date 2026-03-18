"use client";

import { Suspense, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { Invoice } from "@/lib/types";

export default function InvoicesPageWrapper() {
  return <Suspense fallback={<div className="p-8">Loading...</div>}><InvoicesPage /></Suspense>;
}

function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [uploading, setUploading] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const searchParams = useSearchParams();

  const load = useCallback(() => {
    fetch("/api/invoices").then((r) => r.json()).then(setInvoices);
  }, []);

  useEffect(() => {
    load();
    const stored = localStorage.getItem("anthropic_api_key");
    if (stored) setApiKey(stored);
  }, [load]);

  useEffect(() => {
    if (searchParams.get("upload") === "true") {
      document.getElementById("file-upload")?.click();
    }
  }, [searchParams]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await fetch("/api/invoices", { method: "POST", body: fd });
      const data = await res.json();
      load();

      // Auto-extract if API key is set
      if (apiKey && data.id) {
        await extractInvoice(data.id);
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function extractInvoice(id: string) {
    const key = apiKey || prompt("Enter your Anthropic API key for AI extraction:");
    if (!key) return;
    localStorage.setItem("anthropic_api_key", key);
    setApiKey(key);

    try {
      const res = await fetch(`/api/invoices/${id}/extract`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: key }),
      });
      const data = await res.json();
      if (data.extracted) {
        // Update the invoice with extracted data
        await fetch("/api/invoices", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, ...data.extracted, status: "pending" }),
        });
        load();
      } else {
        alert(`Extraction issue: ${data.error || "Unknown error"}`);
      }
    } catch (err) {
      alert(`Extraction failed: ${err}`);
    }
  }

  async function deleteInvoice(id: string) {
    if (!confirm("Delete this invoice?")) return;
    await fetch(`/api/invoices/${id}`, { method: "DELETE" });
    load();
  }

  async function markPaid(id: string) {
    const inv = invoices.find((i) => i.id === id);
    if (!inv) return;
    await fetch("/api/invoices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...inv, id, status: "paid" }),
    });
    load();
  }

  const fmt = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Invoices</h2>
        <div className="flex gap-2">
          <label className="btn btn-primary cursor-pointer">
            {uploading ? "Uploading..." : "Upload PDF"}
            <input id="file-upload" type="file" accept=".pdf" className="hidden" onChange={handleUpload} disabled={uploading} />
          </label>
          <a href="/api/export/quickbooks" className="btn btn-secondary">Export to QuickBooks</a>
        </div>
      </div>

      <div className="card mb-4">
        <label className="text-sm text-gray-600 flex items-center gap-2">
          Anthropic API Key (for AI extraction):
          <input
            type="password"
            className="input max-w-md"
            value={apiKey}
            onChange={(e) => { setApiKey(e.target.value); localStorage.setItem("anthropic_api_key", e.target.value); }}
            placeholder="sk-ant-..."
          />
        </label>
      </div>

      <div className="card">
        {invoices.length === 0 ? (
          <p className="text-gray-500 py-8 text-center">No invoices yet. Upload a PDF to get started.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Vendor</th>
                <th>Invoice #</th>
                <th>Date</th>
                <th>Due Date</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="font-medium">{inv.vendor_name || "—"}</td>
                  <td>{inv.invoice_number || "—"}</td>
                  <td>{inv.invoice_date || "—"}</td>
                  <td>{inv.due_date || "—"}</td>
                  <td className="font-medium">{fmt(inv.total_amount)}</td>
                  <td>
                    <span className={`badge badge-${inv.status === "paid" ? "success" : inv.status === "categorized" ? "primary" : "warning"}`}>
                      {inv.status}
                    </span>
                  </td>
                  <td>
                    <div className="flex gap-1">
                      <Link href={`/invoices/${inv.id}`} className="btn btn-secondary text-xs py-1 px-2">
                        {inv.status === "pending" ? "Categorize" : "View"}
                      </Link>
                      {!inv.vendor_name && (
                        <button onClick={() => extractInvoice(inv.id)} className="btn btn-primary text-xs py-1 px-2">Extract</button>
                      )}
                      {inv.status !== "paid" && (
                        <button onClick={() => markPaid(inv.id)} className="btn btn-secondary text-xs py-1 px-2">Paid</button>
                      )}
                      <button onClick={() => deleteInvoice(inv.id)} className="btn btn-danger text-xs py-1 px-2">Del</button>
                    </div>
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
