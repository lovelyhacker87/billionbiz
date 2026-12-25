function escPdf(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

export interface GstInvoiceInput {
  storeName: string;
  gstin?: string;
  originState?: string;
  orderNumber: string;
  orderDate: Date;
  currency: string;
  customerName: string;
  customerEmail: string;
  shippingAddress: Record<string, unknown>;
  items: Array<{
    title: string;
    variantTitle: string;
    hsnCode?: string | null;
    quantity: number;
    unitPriceMinor: number;
    lineTotalMinor: number;
  }>;
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  cgstMinor: number;
  sgstMinor: number;
  igstMinor: number;
  taxMinor: number;
  taxInclusive: boolean;
  totalMinor: number;
}

function fmt(minor: number, currency: string): string {
  return `${currency} ${(minor / 100).toFixed(2)}`;
}

/**
 * Generates a clean, zero-dependency GST-compliant Tax Invoice PDF (PDF 1.4).
 * Uses < 1 MB RAM — ideal for Render Free Web Service (512 MB limit).
 */
export function generateGstInvoicePdf(inv: GstInvoiceInput): Buffer {
  const lines: Array<{ text: string; size: number; bold?: boolean; y: number }> = [];
  let y = 780;
  const push = (text: string, size = 10, bold = false, gap = 15) => {
    lines.push({ text: text.slice(0, 95), size, bold, y });
    y -= gap;
  };

  push('TAX INVOICE', 18, true, 24);
  push(inv.storeName, 14, true, 16);
  if (inv.gstin) push(`GSTIN: ${inv.gstin}`, 10, false, 14);
  if (inv.originState) push(`Place of Supply / Origin: ${inv.originState}`, 10, false, 18);

  push(`Invoice / Order #: ${inv.orderNumber}`, 10, true, 14);
  push(`Date: ${inv.orderDate.toISOString().slice(0, 10)}`, 10, false, 18);

  push('Bill To / Ship To:', 10, true, 14);
  push(`${inv.customerName} (${inv.customerEmail})`, 10, false, 13);
  const addr = inv.shippingAddress;
  const addrLine = [addr.line1, addr.city, addr.state, addr.postalCode, addr.country]
    .filter(Boolean)
    .join(', ');
  if (addrLine) push(addrLine, 9, false, 20);

  push(
    '--------------------------------------------------------------------------------',
    9,
    false,
    12,
  );
  push('Item                          HSN       Qty     Unit Price         Total', 9, true, 14);
  push(
    '--------------------------------------------------------------------------------',
    9,
    false,
    14,
  );

  for (const item of inv.items.slice(0, 22)) {
    const label = `${item.title} (${item.variantTitle})`.slice(0, 28).padEnd(28);
    const hsn = (item.hsnCode || '-').slice(0, 8).padEnd(8);
    const qty = String(item.quantity).padStart(3);
    const unit = fmt(item.unitPriceMinor, inv.currency).padStart(14);
    const total = fmt(item.lineTotalMinor, inv.currency).padStart(14);
    push(`${label}  ${hsn}  ${qty}  ${unit}  ${total}`, 8.5, false, 13);
  }

  push(
    '--------------------------------------------------------------------------------',
    9,
    false,
    16,
  );
  push(`Subtotal: ${fmt(inv.subtotalMinor, inv.currency)}`, 10, false, 14);
  if (inv.discountMinor > 0) {
    push(`Discount: -${fmt(inv.discountMinor, inv.currency)}`, 10, false, 14);
  }
  push(`Shipping: ${fmt(inv.shippingMinor, inv.currency)}`, 10, false, 14);
  if (inv.cgstMinor > 0 || inv.sgstMinor > 0) {
    push(`CGST: ${fmt(inv.cgstMinor, inv.currency)}`, 10, false, 14);
    push(`SGST: ${fmt(inv.sgstMinor, inv.currency)}`, 10, false, 14);
  } else if (inv.igstMinor > 0) {
    push(`IGST: ${fmt(inv.igstMinor, inv.currency)}`, 10, false, 14);
  } else {
    push(
      `Tax (${inv.taxInclusive ? 'Incl.' : 'Excl.'}): ${fmt(inv.taxMinor, inv.currency)}`,
      10,
      false,
      14,
    );
  }
  y -= 4;
  push(`Grand Total: ${fmt(inv.totalMinor, inv.currency)}`, 13, true, 24);
  push('This is a computer-generated GST tax invoice. No signature required.', 8, false, 12);

  const ops = lines.map((l) => {
    const font = l.bold ? '/F2' : '/F1';
    return `BT ${font} ${l.size} Tf 48 ${l.y} Td (${escPdf(l.text)}) Tj ET`;
  });
  const stream = ops.join('\n');

  const objs = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >> endobj',
    `4 0 obj << /Length ${Buffer.byteLength(stream, 'utf8')} >> stream\n${stream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Courier >> endobj',
    '6 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >> endobj',
  ];

  let body = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objs) {
    offsets.push(Buffer.byteLength(body, 'utf8'));
    body += `${obj}\n`;
  }
  const xrefOffset = Buffer.byteLength(body, 'utf8');
  body += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objs.length; i += 1) {
    body += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  body += `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(body, 'utf8');
}
