import type { Bill, Canteen } from '../types/canteen';

export function formatReceiptCurrency(value: number): string {
  return `₹${value.toLocaleString('en-IN', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatReceiptTimestamp(isoString: string): string {
  return new Date(isoString).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildPrintableReceiptHtml(bill: Bill, canteen: Canteen): string {
  const rows = bill.items
    .map(
      (item) => `
      <tr>
        <td style="padding:6px 0;vertical-align:top;">
          <div style="font-weight:600;font-size:13px;">${escapeHtml(item.productName)}</div>
          <div style="font-size:11px;color:#555;">${item.qty} × ${escapeHtml(
            formatReceiptCurrency(item.unitPrice)
          )}</div>
        </td>
        <td style="padding:6px 0;text-align:right;font-weight:600;font-size:13px;white-space:nowrap;">
          ${escapeHtml(formatReceiptCurrency(item.lineTotal))}
        </td>
      </tr>`
    )
    .join('');

  const discountRow =
    bill.discount > 0
      ? `<div style="display:flex;justify-content:space-between;font-size:12px;margin-top:4px;color:#15803d;">
          <span>Discount</span>
          <span>-${escapeHtml(formatReceiptCurrency(bill.discount))}</span>
        </div>`
      : '';

  return `
    <div style="width:100%;max-width:300px;margin:0 auto;font-family:-apple-system,BlinkMacSystemFont,'Plus Jakarta Sans',sans-serif;color:#111;">
      <div style="text-align:center;border-bottom:1px dashed #999;padding-bottom:10px;">
        <div style="font-size:16px;font-weight:700;">${escapeHtml(canteen.name)}</div>
        ${
          canteen.campus
            ? `<div style="font-size:11px;color:#555;margin-top:2px;">${escapeHtml(canteen.campus)}</div>`
            : ''
        }
        <div style="font-size:11px;color:#555;margin-top:6px;font-family:monospace;">
          ${escapeHtml(bill.billNumber)} · ${escapeHtml(formatReceiptTimestamp(bill.createdAt))}
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;margin:10px 0;border-bottom:1px dashed #999;">
        <tbody>${rows}</tbody>
      </table>

      <div style="padding-top:4px;">
        <div style="display:flex;justify-content:space-between;font-size:12px;color:#444;">
          <span>Subtotal</span>
          <span>${escapeHtml(formatReceiptCurrency(bill.subtotal))}</span>
        </div>
        ${discountRow}
        <div style="display:flex;justify-content:space-between;font-size:12px;margin-top:4px;color:#444;">
          <span>Tax (${canteen.taxRate}%)</span>
          <span>${escapeHtml(formatReceiptCurrency(bill.taxAmount))}</span>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:16px;font-weight:700;margin-top:8px;padding-top:8px;border-top:1px solid #ccc;">
          <span>Total (${escapeHtml(bill.paymentMode)})</span>
          <span>${escapeHtml(formatReceiptCurrency(bill.total))}</span>
        </div>
      </div>

      <div style="text-align:center;font-size:11px;color:#555;margin-top:14px;">
        Cashier: ${escapeHtml(bill.cashierName)} · Thank you!
      </div>
    </div>
  `;
}

export function buildStandaloneReceiptDocument(bill: Bill, canteen: Canteen): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Receipt ${escapeHtml(bill.billNumber)} — ${escapeHtml(canteen.name)}</title>
  </head>
  <body style="margin:24px;background:#fff;">
    ${buildPrintableReceiptHtml(bill, canteen)}
    <script>window.onload = function () { window.print(); };</script>
  </body>
</html>`;
}
