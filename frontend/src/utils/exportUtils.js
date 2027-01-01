import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export const exportToExcel = (rows, sheetName = 'Report', filename = 'report.xlsx') => {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename);
};

export const exportTableToPDF = ({ title, subtitle = '', columns, rows, filename = 'report.pdf' }) => {
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait' });
  doc.setFontSize(14);
  doc.text(title, 14, 15);
  if (subtitle) {
    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text(subtitle, 14, 21);
  }
  autoTable(doc, {
    startY: subtitle ? 26 : 22,
    head: [columns],
    body: rows,
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [55, 48, 163] },
  });
  doc.save(filename);
};

const fmtNum = (n) =>
  new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n) || 0);

const fmtInvDate = (d) => {
  if (!d) return '-';
  const dt = new Date(d);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${String(dt.getDate()).padStart(2, '0')}-${months[dt.getMonth()]}-${dt.getFullYear()}`;
};

/**
 * Generates an exact classic Indian GST Tax Invoice PDF matching the uploaded layout
 * (Teal tagline bar, crisp black outer box, double-row GST header, full-height item grid,
 *  Total in words, clean Bank Details box (NO QR code), Terms & Conditions, Customer Signature,
 *  Tax Summary + E & O.E., Certified/For Company/Computer Generated watermark/Authorised Signatory).
 */
export const buildInvoicePDFDoc = (inv) => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const comp = inv.companySnapshot || {};
  const cust = inv.customerSnapshot || {};
  const items = inv.items || [];
  const isInterstate = Boolean(inv.isInterstate);

  const pageW = 210;
  const M = 10; // left/right margin
  const W = pageW - M * 2; // 190mm inner width
  const BLACK = [20, 20, 20];
  const TEAL = [17, 148, 139]; // #11948b
  const NAVY = [52, 58, 74];

  const docTitle =
    inv.documentType === 'credit_note'
      ? 'CREDIT NOTE'
      : inv.documentType === 'debit_note'
      ? 'DEBIT NOTE'
      : 'TAX INVOICE';

  const copyLabel = inv.copyLabel || 'ORIGINAL FOR RECIPIENT';

  // ---------------- 1. LETTERHEAD (100% Dynamic Y — Zero Overlap Ever!) ----------------
  const upperName = (comp.companyName || 'SMART TEXTILE ERP').toUpperCase();
  const nameMaxW = 148;
  const nameFontSize = upperName.length > 32 ? 15 : upperName.length > 24 ? 17 : 19;
  doc.setTextColor(...NAVY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(nameFontSize);
  const nameLines = doc.splitTextToSize(upperName, nameMaxW);
  const nameLineH = nameFontSize * 0.44; // mm per line with clean breathing room
  const nameStartY = 14;
  doc.text(nameLines, M, nameStartY);

  // Place Teal Tagline Bar strictly BELOW the last line of Company Name
  const nameBottomY = nameStartY + (nameLines.length - 1) * nameLineH + 2.6;
  const tagFontSize = 9;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(tagFontSize);
  const tagText = comp.tagline || 'Manufacturing & Supply of Embroidery & Textile Job Work';
  const tagLines = doc.splitTextToSize(tagText, nameMaxW - 8);
  const tagBarH = Math.max(7.5, tagLines.length * 4.4 + 3.2);
  const tagBarY = nameBottomY + 1.5;

  doc.setFillColor(...TEAL);
  doc.rect(M, tagBarY, nameMaxW, tagBarH, 'F');
  doc.setTextColor(255, 255, 255);
  tagLines.forEach((ln, i) => {
    doc.text(ln, M + 4, tagBarY + 5.1 + i * 4.4);
  });

  // Small right-edge decorative teal accent aligned with tagline bar
  doc.rect(pageW - M - 2.4, tagBarY, 2.4, tagBarH, 'F');

  // Right corner subtle GSTIN label centered beside letterhead (never overlaps name/tagline)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...NAVY);
  doc.text('GSTIN', pageW - M - 19, tagBarY + 1.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.text(comp.gstin || '-', pageW - M - 19, tagBarY + 5.5, { align: 'center' });

  // Address (left) & Contact (right) strictly BELOW tagline bar
  const infoStartY = tagBarY + tagBarH + 5;
  doc.setTextColor(...BLACK);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  const addrLines = doc.splitTextToSize(
    `${comp.address || ''}${comp.city ? ', ' + comp.city : ''}${comp.state ? ', ' + comp.state : ''}${comp.pincode ? ' - ' + comp.pincode : ''}`,
    102
  );
  doc.text(addrLines, M, infoStartY);
  const addrEndY = infoStartY + Math.max(0, addrLines.length - 1) * 4.1;

  let contactY = infoStartY;
  const contactRightX = pageW - M - 2;
  if (comp.mobile) {
    doc.text(`Tel : ${comp.mobile}`, contactRightX, contactY, { align: 'right' });
    contactY += 4.2;
  }
  if (comp.website) {
    doc.text(`Web : ${comp.website}`, contactRightX, contactY, { align: 'right' });
    contactY += 4.2;
  }
  if (comp.email) {
    doc.text(`Email : ${comp.email}`, contactRightX, contactY, { align: 'right' });
    contactY += 4.2;
  }
  // Place right-side GSTIN block cleanly aligned below company name area without colliding with contact
  const contactEndY = contactY - 4.2;

  // ---------------- 2. OUTER BORDERED BOX (Dynamic top below address/contact) ----------------
  const boxTop = Math.max(48, Math.max(addrEndY, contactEndY) + 4.5);
  const boxBottom = 278;
  doc.setDrawColor(...BLACK);
  doc.setLineWidth(0.35);
  doc.rect(M, boxTop, W, boxBottom - boxTop);

  // Title strip: PAN | TAX INVOICE | ORIGINAL FOR RECIPIENT
  const titleH = 8.5;
  doc.line(M, boxTop + titleH, M + W, boxTop + titleH);
  doc.setTextColor(...BLACK);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(`PAN : ${comp.panNumber || '-'}`, M + 2.5, boxTop + 5.7);
  doc.setFontSize(12);
  doc.text(docTitle, pageW / 2, boxTop + 6, { align: 'center' });
  doc.setFontSize(8);
  doc.text(copyLabel, pageW - M - 2.5, boxTop + 5.7, { align: 'right' });

  // ---------------- 3. CUSTOMER DETAIL & INVOICE META ----------------
  const metaY = boxTop + titleH;
  const metaH = 32;
  const splitX = M + 80; // left 80mm, right 110mm
  doc.line(splitX, metaY, splitX, metaY + metaH);
  doc.line(M, metaY + metaH, M + W, metaY + metaH);

  // Left sub-header: Customer Detail
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.line(M, metaY + 5.5, splitX, metaY + 5.5);
  doc.text('Customer Detail', M + 40, metaY + 3.9, { align: 'center' });

  const custFields = [
    ['M/S', cust.name || '-'],
    ['Address', `${cust.billingAddress || '-'}`],
    ['Phone', cust.mobile || '-'],
    ['GSTIN', cust.gstin || 'Unregistered'],
    ['Place of Supply', `${cust.state || '-'} ( ${cust.stateCode || '-'} )`],
  ];
  let cy = metaY + 9.5;
  doc.setFontSize(7.6);
  for (const [lbl, val] of custFields) {
    doc.setFont('helvetica', 'bold');
    doc.text(lbl, M + 2, cy);
    doc.setFont('helvetica', 'normal');
    const wrapped = doc.splitTextToSize(String(val), 52);
    doc.text(wrapped.slice(0, 2), M + 25, cy);
    cy += wrapped.length > 1 ? 6.8 : 4.3;
  }

  // Right side: Invoice / Challan / E-Way / Transport
  const rCol1 = splitX + 2.5;
  const rVal1 = splitX + 28;
  const rCol2 = splitX + 64;
  const rVal2 = splitX + 86;

  const drawMetaRow = (y, l1, v1, l2, v2, boldV1 = false) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.text(l1, rCol1, y);
    doc.setFont('helvetica', boldV1 ? 'bold' : 'normal');
    doc.text(String(v1 || '-'), rVal1, y);
    if (l2) {
      doc.setFont('helvetica', 'normal');
      doc.text(l2, rCol2, y);
      doc.text(String(v2 || '-'), rVal2, y);
    }
  };

  drawMetaRow(metaY + 5.5, 'Invoice No.', inv.invoiceNumber, 'Invoice Date', fmtInvDate(inv.invoiceDate), true);
  drawMetaRow(metaY + 11, 'Challan No', inv.challanNo || '-', 'Challan Date', inv.challanDate ? fmtInvDate(inv.challanDate) : '-');
  drawMetaRow(metaY + 16.5, 'E-Way Bill No.', inv.eWayBillNo || '-');
  drawMetaRow(metaY + 22, 'Transport', inv.transport || '-');
  drawMetaRow(metaY + 27.5, 'Transport ID', inv.transportId || '-');

  // ---------------- 4. ITEMS TABLE (Exact Double-Row Header + Stretched Full-Height Grid) ----------------
  const tblTop = metaY + metaH + 3;
  const totalRowH = 7;
  const summaryTop = Math.max(199, tblTop + 88); // keeps balanced A4 layout even if header expands
  const tblBottom = summaryTop - 4;
  const headH = 11;

  // Column widths summing strictly to 190mm (W)
  const cols = isInterstate
    ? [
        { label: 'Sr.\nNo.', w: 10, align: 'center' },
        { label: 'Name of Product / Service', w: 62, align: 'left' },
        { label: 'HSN / SAC', w: 18, align: 'center' },
        { label: 'Qty', w: 16, align: 'center' },
        { label: 'Rate', w: 20, align: 'right' },
        { label: 'Taxable Value', w: 22, align: 'right' },
        { label: '%', w: 11, align: 'right', group: 'IGST' },
        { label: 'Amount', w: 15, align: 'right', group: 'IGST' },
        { label: 'Total', w: 16, align: 'right' },
      ]
    : [
        { label: 'Sr.\nNo.', w: 9, align: 'center' },
        { label: 'Name of Product / Service', w: 50, align: 'left' },
        { label: 'HSN / SAC', w: 16, align: 'center' },
        { label: 'Qty', w: 15, align: 'center' },
        { label: 'Rate', w: 17, align: 'right' },
        { label: 'Taxable\nValue', w: 19, align: 'right' },
        { label: '%', w: 9, align: 'right', group: 'CGST' },
        { label: 'Amt', w: 13, align: 'right', group: 'CGST' },
        { label: '%', w: 9, align: 'right', group: 'SGST' },
        { label: 'Amt', w: 13, align: 'right', group: 'SGST' },
        { label: 'Total', w: 20, align: 'right' },
      ];

  // Draw outer table box + header dividers
  doc.rect(M, tblTop, W, tblBottom - tblTop);
  doc.line(M, tblTop + headH, M + W, tblTop + headH);
  doc.line(M, tblBottom - totalRowH, M + W, tblBottom - totalRowH);

  let cx = M;
  const colStarts = [];
  cols.forEach((c) => {
    colStarts.push(cx);
    if (cx > M) {
      // Only start line below group header if inside a tax group sub-column
      const isSecondInGroup =
        (isInterstate && c.label === 'Amount') ||
        (!isInterstate && c.label === 'Amt');
      doc.line(cx, isSecondInGroup ? tblTop + 5.5 : tblTop, cx, tblBottom);
    }
    cx += c.w;
  });

  // Grouped header bars (IGST or CGST + SGST)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  if (isInterstate) {
    const gx = colStarts[6];
    const gw = cols[6].w + cols[7].w;
    doc.line(gx, tblTop + 5.5, gx + gw, tblTop + 5.5);
    doc.text('IGST', gx + gw / 2, tblTop + 3.8, { align: 'center' });
  } else {
    const cgx = colStarts[6];
    const cgw = cols[6].w + cols[7].w;
    doc.line(cgx, tblTop + 5.5, cgx + cgw, tblTop + 5.5);
    doc.text('CGST', cgx + cgw / 2, tblTop + 3.8, { align: 'center' });
    const sgx = colStarts[8];
    const sgw = cols[8].w + cols[9].w;
    doc.line(sgx, tblTop + 5.5, sgx + sgw, tblTop + 5.5);
    doc.text('SGST', sgx + sgw / 2, tblTop + 3.8, { align: 'center' });
  }

  // Render column labels
  cols.forEach((c, idx) => {
    const x = colStarts[idx];
    const y = c.group ? tblTop + 9 : tblTop + 6;
    if (c.label.includes('\n')) {
      const parts = c.label.split('\n');
      doc.text(parts[0], x + c.w / 2, tblTop + 4.4, { align: 'center' });
      doc.text(parts[1], x + c.w / 2, tblTop + 8.2, { align: 'center' });
    } else if (c.align === 'left') {
      doc.text(c.label, x + 2, y);
    } else {
      doc.text(c.label, x + c.w / 2, y, { align: 'center' });
    }
  });

  // Render item rows
  let ry = tblTop + headH + 5;
  let totalQty = 0;
  let primaryUnit = items[0]?.unit || 'NOS';
  doc.setFontSize(7.6);
  items.forEach((it, idx) => {
    totalQty += Number(it.quantity) || 0;
    const vals = isInterstate
      ? [
          String(idx + 1),
          it.description || '',
          it.hsnSacCode || '',
          `${it.quantity} ${it.unit || 'NOS'}`,
          fmtNum(it.rate),
          fmtNum(it.taxableAmount),
          fmtNum(it.gstRate),
          fmtNum(it.igst),
          fmtNum(it.finalAmount),
        ]
      : [
          String(idx + 1),
          it.description || '',
          it.hsnSacCode || '',
          `${it.quantity} ${it.unit || 'NOS'}`,
          fmtNum(it.rate),
          fmtNum(it.taxableAmount),
          fmtNum((it.gstRate || 0) / 2),
          fmtNum(it.cgst),
          fmtNum((it.gstRate || 0) / 2),
          fmtNum(it.sgst),
          fmtNum(it.finalAmount),
        ];

    const descLines = doc.splitTextToSize(vals[1], cols[1].w - 3);
    vals.forEach((v, i) => {
      const c = cols[i];
      const x = colStarts[i];
      doc.setFont('helvetica', i === 1 ? 'bold' : 'normal');
      if (i === 1) doc.text(descLines, x + 1.8, ry);
      else if (c.align === 'center') doc.text(v, x + c.w / 2, ry, { align: 'center' });
      else doc.text(v, x + c.w - 1.8, ry, { align: 'right' });
    });
    ry += Math.max(5.8, descLines.length * 4.2 + 1.8);
  });

  // Total Row inside table
  const totY = tblBottom - 2.3;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.text('Total', colStarts[1] + cols[1].w - 2, totY, { align: 'right' });
  doc.text(`${totalQty} ${primaryUnit}`, colStarts[3] + cols[3].w / 2, totY, { align: 'center' });
  doc.text(fmtNum(inv.taxableValue), colStarts[5] + cols[5].w - 1.8, totY, { align: 'right' });
  if (isInterstate) {
    doc.text(fmtNum(inv.totalIgst), colStarts[7] + cols[7].w - 1.8, totY, { align: 'right' });
    doc.text(fmtNum((inv.taxableValue || 0) + (inv.totalIgst || 0)), colStarts[8] + cols[8].w - 1.8, totY, { align: 'right' });
  } else {
    doc.text(fmtNum(inv.totalCgst), colStarts[7] + cols[7].w - 1.8, totY, { align: 'right' });
    doc.text(fmtNum(inv.totalSgst), colStarts[9] + cols[9].w - 1.8, totY, { align: 'right' });
    doc.text(
      fmtNum((inv.taxableValue || 0) + (inv.totalCgst || 0) + (inv.totalSgst || 0)),
      colStarts[10] + cols[10].w - 1.8,
      totY,
      { align: 'right' }
    );
  }

  // ---------------- 5. BOTTOM SUMMARY SECTION (Exact Split Grid, NO QR Code) ----------------
  const bSplitX = M + 112; // Left 112mm, Right 78mm
  doc.line(M, summaryTop, M + W, summaryTop);
  doc.line(bSplitX, summaryTop, bSplitX, boxBottom);

  // --- LEFT SIDE: Total in words | Bank Details | Terms & Conditions | Customer Signature ---
  // Total in words
  doc.line(M, summaryTop + 6, bSplitX, summaryTop + 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('Total in words', M + 56, summaryTop + 4.3, { align: 'center' });

  doc.line(M, summaryTop + 17.5, bSplitX, summaryTop + 17.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  const words = (inv.amountInWords || '').toUpperCase();
  doc.text(doc.splitTextToSize(words, 104), M + 56, summaryTop + 11.8, { align: 'center' });

  // Bank Details (full clean left width — NO QR code)
  const bankHdrY = summaryTop + 17.5;
  doc.line(M, bankHdrY + 6, bSplitX, bankHdrY + 6);
  doc.setFont('helvetica', 'bold');
  doc.text('Bank Details', M + 56, bankHdrY + 4.3, { align: 'center' });

  const bankRows = [
    ['Name', comp.bankName || '-'],
    ['Branch', comp.branchName || comp.city || '-'],
    ['Acc. Number', comp.accountNumber || '-'],
    ['IFSC', comp.ifscCode || '-'],
  ];
  let by = bankHdrY + 11.5;
  doc.setFontSize(8.2);
  for (const [k, v] of bankRows) {
    doc.setFont('helvetica', 'normal');
    doc.text(k, M + 2.5, by);
    doc.setFont('helvetica', 'bold');
    doc.text(String(v), M + 32, by);
    by += 5.8;
  }

  // Terms and Conditions
  const termsHdrY = bankHdrY + 33;
  doc.line(M, termsHdrY, bSplitX, termsHdrY);
  doc.line(M, termsHdrY + 6, bSplitX, termsHdrY + 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('Terms and Conditions', M + 56, termsHdrY + 4.3, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  const termsText =
    comp.termsAndConditions ||
    `Subject to ${comp.state || 'local'} Jurisdiction.\nOur Responsibility Ceases as soon as goods leaves our Premises.\nGoods once sold will not be taken back.\nDelivery Ex-Premises.`;
  doc.text(doc.splitTextToSize(termsText, 106), M + 2.5, termsHdrY + 10.5);

  // Customer Signature
  const cSigY = boxBottom - 9;
  doc.line(M, cSigY, bSplitX, cSigY);
  doc.setFontSize(8);
  doc.text('Customer Signature', M + 2.5, cSigY + 4.8);

  // --- RIGHT SIDE: Tax Summary + E & O.E. + Authorised Signatory ---
  const totalTaxAmt = Number(inv.totalCgst || 0) + Number(inv.totalSgst || 0) + Number(inv.totalIgst || 0);
  const sumRows = [
    ['Taxable Amount', fmtNum(inv.taxableValue), false],
    ...(isInterstate
      ? [['Add : IGST', fmtNum(inv.totalIgst), false]]
      : [
          ['Add : CGST', fmtNum(inv.totalCgst), false],
          ['Add : SGST', fmtNum(inv.totalSgst), false],
        ]),
    ['Total Tax', fmtNum(totalTaxAmt), false],
    ...(Number(inv.roundOff || 0) !== 0 ? [['Round Off', fmtNum(inv.roundOff), false]] : []),
    ['Total Amount After Tax', `Rs. ${fmtNum(inv.grandTotal)}`, true],
  ];

  let sy = summaryTop;
  sumRows.forEach(([label, val, bold]) => {
    const rh = bold ? 7 : 5.8;
    doc.line(bSplitX, sy + rh, M + W, sy + rh);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(bold ? 8.8 : 8);
    doc.text(label, bSplitX + 2.5, sy + (bold ? 4.8 : 4.1));
    doc.text(val, M + W - 2.5, sy + (bold ? 4.8 : 4.1), { align: 'right' });
    sy += rh;
  });

  // (E & O.E.)
  doc.line(bSplitX, sy + 5.5, M + W, sy + 5.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('(E & O.E.)', M + W - 2.5, sy + 3.9, { align: 'right' });
  sy += 5.5;

  // Certified + For <Company>
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.text('Certified that the particulars given above are true and correct.', bSplitX + 39, sy + 4.2, { align: 'center' });
  doc.setFontSize(9.2);
  doc.text(`For ${comp.companyName || 'Company'}`, bSplitX + 39, sy + 10.5, { align: 'center', maxWidth: 74 });

  // Subtle angled computer-generated watermark
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(70, 70, 70);
  doc.text('This is a computer generated', bSplitX + 22, boxBottom - 18, { angle: 12 });
  doc.text('invoice no signature required.', bSplitX + 23, boxBottom - 14.5, { angle: 12 });
  doc.setTextColor(...BLACK);

  // Authorised Signatory bottom strip
  const aSigY = boxBottom - 5.5;
  doc.line(bSplitX, aSigY, M + W, aSigY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('Authorised Signatory', bSplitX + 39, aSigY + 3.8, { align: 'center' });

  // ---------------- 6. FOOTER THANK YOU ----------------
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Thank you for shopping with us!', M, boxBottom + 5.5);

  return doc;
};

export const getInvoiceFilename = (inv) => `${String(inv.invoiceNumber || 'invoice').replace(/\//g, '-')}.pdf`;

export const downloadInvoicePDF = (inv) => {
  const doc = buildInvoicePDFDoc(inv);
  doc.save(getInvoiceFilename(inv));
};

export const getInvoicePdfBase64 = (inv) => {
  const doc = buildInvoicePDFDoc(inv);
  const dataUri = doc.output('datauristring');
  return dataUri.split(',')[1] || '';
};

export const getInvoicePdfFile = (inv) => {
  const doc = buildInvoicePDFDoc(inv);
  const blob = doc.output('blob');
  return new File([blob], getInvoiceFilename(inv), { type: 'application/pdf' });
};

/**
 * Formats an Indian phone number for WhatsApp wa.me links (e.g. "98791 12233" -> "919879112233").
 */
export const formatIndianWhatsAppNumber = (rawPhone = '') => {
  const digits = String(rawPhone).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
};

/**
 * Builds a clean, professional WhatsApp invoice message containing full bill summary.
 */
export const buildInvoiceWhatsAppMessage = (inv) => {
  const comp = inv.companySnapshot || {};
  const cust = inv.customerSnapshot || {};
  const docLabel =
    inv.documentType === 'credit_note'
      ? 'GST CREDIT NOTE'
      : inv.documentType === 'debit_note'
      ? 'GST DEBIT NOTE'
      : 'GST TAX INVOICE';

  const itemsText = (inv.items || [])
    .map(
      (it, idx) =>
        `${idx + 1}. ${it.description} (${it.quantity} ${it.unit || 'NOS'} x Rs.${fmtNum(it.rate)}) = *Rs.${fmtNum(it.finalAmount)}*`
    )
    .join('\n');

  const taxLines = inv.isInterstate
    ? `IGST: Rs.${fmtNum(inv.totalIgst)}`
    : `CGST: Rs.${fmtNum(inv.totalCgst)} | SGST: Rs.${fmtNum(inv.totalSgst)}`;

  const lines = [
    `*${(comp.companyName || 'Smart Textile ERP').toUpperCase()}*`,
    comp.gstin ? `GSTIN: ${comp.gstin}` : '',
    `------------------------------`,
    `*${docLabel}: ${inv.invoiceNumber}*`,
    `Date: ${fmtInvDate(inv.invoiceDate)}`,
    `Bill To: *${cust.name || inv.customer?.name || '-'}*`,
    `------------------------------`,
    itemsText,
    `------------------------------`,
    `Taxable Value: Rs.${fmtNum(inv.taxableValue)}`,
    taxLines,
    `*Grand Total: Rs.${fmtNum(inv.grandTotal)}*`,
    `Paid: Rs.${fmtNum(inv.paidAmount)} | *Balance Due: Rs.${fmtNum(inv.remainingBalance)}*`,
    inv.amountInWords ? `(${inv.amountInWords})` : '',
    comp.bankName
      ? `\n*Bank Details:*\n${comp.bankName}${comp.branchName ? ', ' + comp.branchName : ''}\nA/C: ${comp.accountNumber || '-'} | IFSC: ${comp.ifscCode || '-'}`
      : '',
    `\n_Thank you for your business! Please find the attached PDF invoice._`,
  ].filter(Boolean);

  return lines.join('\n');
};

/**
 * Smart PDF WhatsApp Sender:
 *  1) If browser supports native File Sharing (Android/iOS/Edge/Windows), shares the ACTUAL .pdf file directly to WhatsApp.
 *  2) Otherwise (desktop Chrome/Firefox), downloads the .pdf file and opens WhatsApp Web straight to the customer's chat.
 */
export const sendInvoiceOnWhatsApp = async (inv, { overridePhone = '', downloadPdfFirst = true } = {}) => {
  const rawPhone = overridePhone || inv.customer?.mobile || inv.customerSnapshot?.mobile || '';
  const phone = formatIndianWhatsAppNumber(rawPhone);
  if (!phone) {
    return { ok: false, reason: 'missing_phone' };
  }

  const msg = buildInvoiceWhatsAppMessage(inv);

  // Try native PDF File share sheet first (attaches the REAL PDF on mobile / supported browsers)
  try {
    const pdfFile = getInvoicePdfFile(inv);
    if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
      await navigator.share({
        title: `GST Invoice ${inv.invoiceNumber}`,
        text: msg,
        files: [pdfFile],
      });
      return { ok: true, mode: 'native_pdf_share', phone };
    }
  } catch (err) {
    if (err?.name === 'AbortError') return { ok: true, mode: 'cancelled', phone };
    // Otherwise fall through to desktop download + wa.me
  }

  if (downloadPdfFirst) {
    downloadInvoicePDF(inv);
  }
  const url = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
  return { ok: true, mode: 'download_and_web', phone, url };
};
