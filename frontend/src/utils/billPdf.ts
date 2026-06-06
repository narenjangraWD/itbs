// PDF HTML template generator for bills
type Bill = {
  bill_number: string;
  bill_date: string;
  customer_snapshot: { name?: string; phone?: string; email?: string; address?: string; gstin?: string };
  transport: {
    vehicle_no?: string;
    lr_no?: string;
    from_location?: string;
    to_location?: string;
    weight?: string;
    freight_charges?: number;
  };
  items: { description: string; hsn_code?: string; quantity: number; rate: number; gst_percent: number; amount: number }[];
  subtotal: number;
  gst_total: number;
  freight_charges: number;
  grand_total: number;
  paid_amount: number;
  status: string;
  notes?: string;
};

type Company = {
  company_name?: string | null;
  company_address?: string | null;
  company_gstin?: string | null;
  company_phone?: string | null;
};

const fmt = (n: number) =>
  `Rs. ${(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function buildBillHtml(bill: Bill, company: Company): string {
  const c = bill.customer_snapshot || {};
  const t = bill.transport || {};
  const itemRows = bill.items
    .map(
      (li, i) => `
    <tr>
      <td>${i + 1}</td>
      <td>${escape(li.description)}${li.hsn_code ? `<div class="muted">HSN: ${escape(li.hsn_code)}</div>` : ""}</td>
      <td class="num">${li.quantity}</td>
      <td class="num">${fmt(li.rate)}</td>
      <td class="num">${li.gst_percent || 0}%</td>
      <td class="num">${fmt(li.amount)}</td>
    </tr>`,
    )
    .join("");

  return `
<!doctype html><html><head><meta charset="utf-8"/>
<style>
  *{box-sizing:border-box;}
  body{font-family:-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif;color:#0F172A;padding:32px;font-size:13px;}
  .header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #0F62FE;padding-bottom:16px;margin-bottom:16px;}
  .brand{font-size:28px;font-weight:900;color:#0F62FE;letter-spacing:-0.5px;}
  .tagline{color:#64748B;font-size:11px;letter-spacing:2px;text-transform:uppercase;margin-top:4px;}
  .meta{text-align:right;}
  .meta .num{font-size:14px;font-weight:800;}
  h2{font-size:14px;letter-spacing:2px;text-transform:uppercase;color:#64748B;margin:16px 0 8px;}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;}
  .box{background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px;}
  .row{display:flex;justify-content:space-between;padding:3px 0;}
  .muted{color:#64748B;font-size:11px;}
  table{width:100%;border-collapse:collapse;margin-top:8px;}
  th{background:#0F172A;color:#fff;font-size:11px;text-transform:uppercase;letter-spacing:1px;padding:8px;text-align:left;}
  td{padding:8px;border-bottom:1px solid #E2E8F0;vertical-align:top;}
  .num{text-align:right;font-variant-numeric:tabular-nums;}
  .totals{margin-top:12px;display:flex;justify-content:flex-end;}
  .totals .tbox{min-width:260px;}
  .totals .row{padding:6px 0;}
  .grand{border-top:2px solid #0F172A;margin-top:6px;padding-top:8px;font-weight:900;font-size:16px;}
  .status{display:inline-block;padding:4px 10px;border-radius:999px;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:1px;}
  .paid{background:#DEFBE6;color:#198038;}
  .pending{background:#FEF1D2;color:#B47B00;}
  .partial{background:#FFE7C2;color:#9A3412;}
  .footer{margin-top:32px;border-top:1px solid #E2E8F0;padding-top:12px;color:#64748B;font-size:11px;text-align:center;}
  .nj{font-weight:800;color:#0F62FE;}
</style></head><body>

<div class="header">
  <div>
    <div class="brand">${escape(company.company_name || "iTBS")}</div>
    <div class="tagline">Transport Billing System</div>
    <div class="muted" style="margin-top:8px;">
      ${escape(company.company_address || "")}<br/>
      ${company.company_phone ? "Phone: " + escape(company.company_phone) + "<br/>" : ""}
      ${company.company_gstin ? "GSTIN: " + escape(company.company_gstin) : ""}
    </div>
  </div>
  <div class="meta">
    <div class="muted">Bill / Invoice</div>
    <div class="num">${escape(bill.bill_number)}</div>
    <div class="muted" style="margin-top:8px;">Date</div>
    <div>${escape(bill.bill_date)}</div>
    <div style="margin-top:8px;"><span class="status ${bill.status}">${bill.status}</span></div>
  </div>
</div>

<div class="grid">
  <div class="box">
    <h2 style="margin-top:0;">Bill To</h2>
    <div style="font-weight:800;font-size:14px;">${escape(c.name || "-")}</div>
    ${c.address ? `<div class="muted">${escape(c.address)}</div>` : ""}
    ${c.phone ? `<div>Phone: ${escape(c.phone)}</div>` : ""}
    ${c.email ? `<div>${escape(c.email)}</div>` : ""}
    ${c.gstin ? `<div>GSTIN: ${escape(c.gstin)}</div>` : ""}
  </div>
  <div class="box">
    <h2 style="margin-top:0;">Transport</h2>
    ${t.vehicle_no ? `<div class="row"><span class="muted">Vehicle No</span><b>${escape(t.vehicle_no)}</b></div>` : ""}
    ${t.lr_no ? `<div class="row"><span class="muted">LR / Consignment</span><b>${escape(t.lr_no)}</b></div>` : ""}
    ${t.from_location || t.to_location ? `<div class="row"><span class="muted">From → To</span><b>${escape(t.from_location || "-")} → ${escape(t.to_location || "-")}</b></div>` : ""}
    ${t.weight ? `<div class="row"><span class="muted">Weight</span><b>${escape(t.weight)}</b></div>` : ""}
    ${(bill.freight_charges || 0) > 0 ? `<div class="row"><span class="muted">Freight</span><b>${fmt(bill.freight_charges)}</b></div>` : ""}
  </div>
</div>

<h2>Items</h2>
<table>
  <thead><tr><th>#</th><th>Description</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">GST</th><th class="num">Amount</th></tr></thead>
  <tbody>${itemRows || `<tr><td colspan="6" class="muted">No items</td></tr>`}</tbody>
</table>

<div class="totals"><div class="tbox">
  <div class="row"><span class="muted">Subtotal</span><span>${fmt(bill.subtotal)}</span></div>
  <div class="row"><span class="muted">GST Total</span><span>${fmt(bill.gst_total)}</span></div>
  ${(bill.freight_charges || 0) > 0 ? `<div class="row"><span class="muted">Freight</span><span>${fmt(bill.freight_charges)}</span></div>` : ""}
  <div class="row grand"><span>Grand Total</span><span>${fmt(bill.grand_total)}</span></div>
  ${bill.paid_amount > 0 ? `<div class="row"><span class="muted">Paid</span><span>${fmt(bill.paid_amount)}</span></div>` : ""}
  ${bill.paid_amount > 0 && bill.paid_amount < bill.grand_total ? `<div class="row"><span class="muted">Balance Due</span><b>${fmt(bill.grand_total - bill.paid_amount)}</b></div>` : ""}
</div></div>

${bill.notes ? `<h2>Notes</h2><div class="box">${escape(bill.notes)}</div>` : ""}

<div class="footer">
  iTBS — intelligent Transport Billing System • Created by <span class="nj">Nj</span>
</div>

</body></html>`;
}

function escape(s: string) {
  return (s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
