"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";

interface Template {
  id: string;
  name: string;
  lender_name: string;
  description: string;
  file_type: string;
  field_mappings: Record<string, string>;
}

const AVAILABLE_FIELDS = [
  { key: "project_name", label: "Project Name" },
  { key: "draw_number", label: "Draw Number" },
  { key: "period_start", label: "Period Start Date" },
  { key: "period_end", label: "Period End Date" },
  { key: "contract_sum", label: "Original Contract Sum" },
  { key: "total_completed", label: "Total Completed to Date" },
  { key: "retainage_amount", label: "Retainage Amount" },
  { key: "current_payment_due", label: "Current Payment Due" },
  { key: "balance_to_finish", label: "Balance to Finish" },
  { key: "percent_complete", label: "Overall % Complete" },
  { key: "contractor_name", label: "Contractor Name" },
  { key: "application_date", label: "Application Date" },
];

const ITEM_FIELDS = [
  { key: "item_description", label: "Line Item - Description" },
  { key: "item_scheduled_value", label: "Line Item - Scheduled Value" },
  { key: "item_previous_apps", label: "Line Item - Previous Applications" },
  { key: "item_current_app", label: "Line Item - Current Application" },
  { key: "item_materials_stored", label: "Line Item - Materials Stored" },
  { key: "item_total_completed", label: "Line Item - Total Completed" },
  { key: "item_percent_complete", label: "Line Item - % Complete" },
  { key: "item_balance", label: "Line Item - Balance to Finish" },
  { key: "item_retainage", label: "Line Item - Retainage" },
];

export default function TemplateMappingPage() {
  const { id } = useParams();
  const router = useRouter();
  const [template, setTemplate] = useState<Template | null>(null);
  const [mappings, setMappings] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const res = await fetch(`/api/draw-requests/templates/${id}`);
    const data = await res.json();
    setTemplate(data);
    setMappings(data.field_mappings || {});
  }, [id]);

  useEffect(() => { load(); }, [load]);

  function updateMapping(fieldKey: string, cellRef: string) {
    setMappings({ ...mappings, [fieldKey]: cellRef });
  }

  async function save() {
    if (!template) return;
    await fetch("/api/draw-requests/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: template.id,
        name: template.name,
        lender_name: template.lender_name,
        description: template.description,
        field_mappings: mappings,
      }),
    });
    router.push("/draw-requests");
  }

  if (!template) return <div className="p-8">Loading...</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold">Template Mapping: {template.name}</h2>
          {template.lender_name && <p className="text-gray-500">Lender: {template.lender_name}</p>}
        </div>
        <button onClick={() => router.back()} className="btn btn-secondary">Back</button>
      </div>

      <div className="card mb-6">
        <p className="text-sm text-gray-600 mb-4">
          Map each data field to its cell location in the lender&apos;s {template.file_type.toUpperCase()} template.
          For XLS files, use cell references like &quot;B5&quot; or &quot;Sheet1!C10&quot;.
          For PDFs, use field names from the form (if fillable) or coordinates like &quot;page1:x100,y200&quot;.
        </p>
        <p className="text-sm text-gray-600">
          For line items, specify the starting row. Items will fill downward from that row.
          Example: &quot;A15&quot; means line items start at row 15, column A.
        </p>
      </div>

      <div className="card mb-6">
        <h3 className="font-semibold mb-4">Summary Fields</h3>
        <div className="space-y-3">
          {AVAILABLE_FIELDS.map((field) => (
            <div key={field.key} className="flex items-center gap-4">
              <label className="text-sm w-56 text-gray-700">{field.label}</label>
              <input
                className="input max-w-xs"
                placeholder={`e.g. B5 or Sheet1!C10`}
                value={mappings[field.key] || ""}
                onChange={(e) => updateMapping(field.key, e.target.value)}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="card mb-6">
        <h3 className="font-semibold mb-4">Line Item Fields (Schedule of Values)</h3>
        <p className="text-xs text-gray-500 mb-3">Enter the column letter and starting row. Each line item will occupy one row, starting from the specified row.</p>
        <div className="space-y-3">
          {ITEM_FIELDS.map((field) => (
            <div key={field.key} className="flex items-center gap-4">
              <label className="text-sm w-56 text-gray-700">{field.label}</label>
              <input
                className="input max-w-xs"
                placeholder={`e.g. A15 (column + start row)`}
                value={mappings[field.key] || ""}
                onChange={(e) => updateMapping(field.key, e.target.value)}
              />
            </div>
          ))}
        </div>
      </div>

      <button onClick={save} className="btn btn-primary">Save Mappings</button>
    </div>
  );
}
