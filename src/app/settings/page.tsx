"use client";

import { useEffect, useState, useCallback } from "react";
import type { ExpenseAccount } from "@/lib/types";

export default function SettingsPage() {
  const [accounts, setAccounts] = useState<ExpenseAccount[]>([]);
  const [form, setForm] = useState({ name: "", code: "", description: "", qb_account_name: "" });

  const load = useCallback(() => {
    fetch("/api/invoices/accounts").then((r) => r.json()).then(setAccounts);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function addAccount(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/invoices/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setForm({ name: "", code: "", description: "", qb_account_name: "" });
    load();
  }

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Settings</h2>

      <div className="card mb-6">
        <h3 className="font-semibold mb-4">Expense Accounts</h3>
        <p className="text-sm text-gray-600 mb-4">These accounts are used when categorizing invoices and for QuickBooks export mapping.</p>

        <table className="mb-4">
          <thead>
            <tr><th>Code</th><th>Name</th><th>QB Account Name</th></tr>
          </thead>
          <tbody>
            {accounts.map((acc) => (
              <tr key={acc.id}>
                <td className="font-mono">{acc.code}</td>
                <td>{acc.name}</td>
                <td>{acc.qb_account_name || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <form onSubmit={addAccount} className="border-t pt-4">
          <h4 className="text-sm font-medium mb-2">Add New Account</h4>
          <div className="grid grid-cols-4 gap-3">
            <input className="input" required placeholder="Account Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input className="input" placeholder="Code (e.g. 5100)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            <input className="input" placeholder="QB Account Name" value={form.qb_account_name} onChange={(e) => setForm({ ...form, qb_account_name: e.target.value })} />
            <button type="submit" className="btn btn-primary">Add</button>
          </div>
        </form>
      </div>

      <div className="card">
        <h3 className="font-semibold mb-4">API Configuration</h3>
        <p className="text-sm text-gray-600">
          Your Anthropic API key is stored in your browser&apos;s local storage for AI-powered invoice extraction.
          You can update it on the Invoices page.
        </p>
      </div>
    </div>
  );
}
