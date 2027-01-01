import React from 'react';
import { assetUrl } from '../services/api';

const fmtNum = (n) =>
  new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n) || 0);

const fmtInvDate = (d) => {
  if (!d) return '-';
  const dt = new Date(d);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${String(dt.getDate()).padStart(2, '0')}-${months[dt.getMonth()]}-${dt.getFullYear()}`;
};

export default function TaxInvoiceTemplate({ inv }) {
  if (!inv) return null;
  const comp = inv.companySnapshot || {};
  const cust = inv.customerSnapshot || {};
  const items = inv.items || [];
  const isInterstate = Boolean(inv.isInterstate);
  const totalTax = Number(inv.totalCgst || 0) + Number(inv.totalSgst || 0) + Number(inv.totalIgst || 0);
  const totalQty = items.reduce((s, it) => s + (Number(it.quantity) || 0), 0);
  const unit = items[0]?.unit || 'NOS';

  const docTitle =
    inv.documentType === 'credit_note'
      ? 'CREDIT NOTE'
      : inv.documentType === 'debit_note'
      ? 'DEBIT NOTE'
      : 'TAX INVOICE';

  const termsLines = (
    comp.termsAndConditions ||
    `Subject to ${comp.state || 'local'} Jurisdiction.\nOur Responsibility Ceases as soon as goods leaves our Premises.\nGoods once sold will not be taken back.\nDelivery Ex-Premises.`
  )
    .split('\n')
    .filter(Boolean);

  return (
    <div className="tax-inv-sheet bg-white text-dark mx-auto" id="printable-tax-invoice">
      {/* Letterhead */}
      <div className="d-flex justify-content-between align-items-stretch gap-3 mb-2">
        <div className="flex-grow-1">
          <div className="tax-inv-company">{(comp.companyName || 'SMART TEXTILE ERP').toUpperCase()}</div>
          <div className="tax-inv-tagline">{comp.tagline || 'Manufacturing & Supply of Embroidery & Textile Job Work'}</div>
          <div className="d-flex justify-content-between mt-2 small lh-sm" style={{ fontSize: '12px' }}>
            <div style={{ maxWidth: '58%' }}>
              <div>{comp.address}</div>
              <div>
                {comp.city}
                {comp.state ? `, ${comp.state}` : ''}
                {comp.pincode ? ` - ${comp.pincode}` : ''}
              </div>
            </div>
            <div className="text-end">
              {comp.mobile && <div><strong>Tel :</strong> {comp.mobile}</div>}
              {comp.website && <div><strong>Web :</strong> {comp.website}</div>}
              {comp.email && <div><strong>Email :</strong> {comp.email}</div>}
            </div>
          </div>
        </div>
        <div className="d-flex flex-column align-items-center justify-content-center" style={{ minWidth: 105 }}>
          {comp.logo ? (
            <img src={assetUrl(comp.logo)} alt="Logo" style={{ maxWidth: 92, maxHeight: 62, objectFit: 'contain' }} />
          ) : (
            <div className="border rounded px-2 py-2 text-center fw-bold" style={{ fontSize: '11px', color: '#343a4a' }}>
              <div>GSTIN</div>
              <div className="fw-normal" style={{ fontSize: '10px' }}>{comp.gstin || '-'}</div>
            </div>
          )}
        </div>
        <div style={{ width: 8, background: '#11948b', marginTop: 28, height: 28, flexShrink: 0 }} />
      </div>

      {/* Main Bordered Box */}
      <div className="tax-inv-box">
        {/* Title Row */}
        <div className="d-flex justify-content-between align-items-center px-2 py-1 tax-inv-bb">
          <div className="fw-bold" style={{ fontSize: '12px' }}>PAN : {comp.panNumber || '-'}</div>
          <div className="fw-bold" style={{ fontSize: '16px', letterSpacing: '0.04em' }}>{docTitle}</div>
          <div className="fw-bold" style={{ fontSize: '10.5px' }}>{inv.copyLabel || 'ORIGINAL FOR RECIPIENT'}</div>
        </div>

        {/* Customer Detail & Invoice Meta */}
        <div className="row g-0 tax-inv-bb">
          <div className="col-5 tax-inv-br">
            <div className="text-center fw-bold tax-inv-bb py-1" style={{ fontSize: '11px' }}>Customer Detail</div>
            <div className="p-2" style={{ fontSize: '11.5px', lineHeight: 1.45 }}>
              <div className="d-flex"><span className="fw-bold" style={{ width: 82, flexShrink: 0 }}>M/S</span><span>{cust.name || '-'}</span></div>
              <div className="d-flex"><span className="fw-bold" style={{ width: 82, flexShrink: 0 }}>Address</span><span>{cust.billingAddress || '-'}</span></div>
              <div className="d-flex"><span className="fw-bold" style={{ width: 82, flexShrink: 0 }}>Phone</span><span>{cust.mobile || '-'}</span></div>
              <div className="d-flex"><span className="fw-bold" style={{ width: 82, flexShrink: 0 }}>GSTIN</span><span>{cust.gstin || 'Unregistered'}</span></div>
              <div className="d-flex"><span className="fw-bold" style={{ width: 82, flexShrink: 0 }}>Place of Supply</span><span>{cust.state || '-'} ( {cust.stateCode || '-'} )</span></div>
            </div>
          </div>
          <div className="col-7 p-2" style={{ fontSize: '11.5px', lineHeight: 1.75 }}>
            <div className="row g-0">
              <div className="col-7 d-flex"><span style={{ width: 95 }}>Invoice No.</span><strong>{inv.invoiceNumber}</strong></div>
              <div className="col-5 d-flex"><span style={{ width: 78 }}>Invoice Date</span><span>{fmtInvDate(inv.invoiceDate)}</span></div>
            </div>
            <div className="row g-0">
              <div className="col-7 d-flex"><span style={{ width: 95 }}>Challan No</span><span>{inv.challanNo || '-'}</span></div>
              <div className="col-5 d-flex"><span style={{ width: 78 }}>Challan Date</span><span>{inv.challanDate ? fmtInvDate(inv.challanDate) : '-'}</span></div>
            </div>
            <div className="d-flex"><span style={{ width: 95 }}>E-Way Bill No.</span><span>{inv.eWayBillNo || '-'}</span></div>
            <div className="d-flex"><span style={{ width: 95 }}>Transport</span><span>{inv.transport || '-'}</span></div>
            <div className="d-flex"><span style={{ width: 95 }}>Transport ID</span><span>{inv.transportId || '-'}</span></div>
          </div>
        </div>

        {/* Items Table with spacer row */}
        <div className="p-0" style={{ paddingTop: 6 }}>
          <table className="tax-inv-table w-100 mt-2">
            <thead>
              <tr>
                <th rowSpan={2} style={{ width: '5%' }} className="text-center">Sr.<br />No.</th>
                <th rowSpan={2} style={{ width: isInterstate ? '33%' : '27%' }}>Name of Product / Service</th>
                <th rowSpan={2} style={{ width: '10%' }} className="text-center">HSN / SAC</th>
                <th rowSpan={2} style={{ width: '8%' }} className="text-center">Qty</th>
                <th rowSpan={2} style={{ width: '10%' }} className="text-center">Rate</th>
                <th rowSpan={2} style={{ width: '11%' }} className="text-center">Taxable Value</th>
                {isInterstate ? (
                  <th colSpan={2} className="text-center">IGST</th>
                ) : (
                  <>
                    <th colSpan={2} className="text-center">CGST</th>
                    <th colSpan={2} className="text-center">SGST</th>
                  </>
                )}
                <th rowSpan={2} style={{ width: '10%' }} className="text-center">Total</th>
              </tr>
              <tr>
                {isInterstate ? (
                  <>
                    <th className="text-center" style={{ width: '5.5%' }}>%</th>
                    <th className="text-center" style={{ width: '7.5%' }}>Amount</th>
                  </>
                ) : (
                  <>
                    <th className="text-center" style={{ width: '4.5%' }}>%</th>
                    <th className="text-center" style={{ width: '6.5%' }}>Amt</th>
                    <th className="text-center" style={{ width: '4.5%' }}>%</th>
                    <th className="text-center" style={{ width: '6.5%' }}>Amt</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {items.map((it, idx) => (
                <tr key={idx}>
                  <td className="text-center">{idx + 1}</td>
                  <td className="fw-bold">{it.description}</td>
                  <td className="text-center">{it.hsnSacCode}</td>
                  <td className="text-center">{it.quantity} {it.unit || 'NOS'}</td>
                  <td className="text-end">{fmtNum(it.rate)}</td>
                  <td className="text-end">{fmtNum(it.taxableAmount)}</td>
                  {isInterstate ? (
                    <>
                      <td className="text-end">{fmtNum(it.gstRate)}</td>
                      <td className="text-end">{fmtNum(it.igst)}</td>
                    </>
                  ) : (
                    <>
                      <td className="text-end">{fmtNum((it.gstRate || 0) / 2)}</td>
                      <td className="text-end">{fmtNum(it.cgst)}</td>
                      <td className="text-end">{fmtNum((it.gstRate || 0) / 2)}</td>
                      <td className="text-end">{fmtNum(it.sgst)}</td>
                    </>
                  )}
                  <td className="text-end">{fmtNum(it.finalAmount)}</td>
                </tr>
              ))}
              {/* Tall blank spacer to keep classic invoice proportions */}
              <tr className="tax-inv-spacer">
                <td /><td /><td /><td /><td /><td />
                {isInterstate ? <><td /><td /></> : <><td /><td /><td /><td /></>}
                <td />
              </tr>
              <tr className="fw-bold tax-inv-total-row">
                <td />
                <td className="text-end">Total</td>
                <td />
                <td className="text-center">{totalQty} {unit}</td>
                <td />
                <td className="text-end">{fmtNum(inv.taxableValue)}</td>
                {isInterstate ? (
                  <>
                    <td />
                    <td className="text-end">{fmtNum(inv.totalIgst)}</td>
                  </>
                ) : (
                  <>
                    <td />
                    <td className="text-end">{fmtNum(inv.totalCgst)}</td>
                    <td />
                    <td className="text-end">{fmtNum(inv.totalSgst)}</td>
                  </>
                )}
                <td className="text-end">{fmtNum((inv.taxableValue || 0) + totalTax)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Bottom Split Summary (NO QR code) */}
        <div className="row g-0 tax-inv-bt mt-2">
          {/* Left 7 cols */}
          <div className="col-7 tax-inv-br d-flex flex-column">
            <div className="text-center fw-bold tax-inv-bb py-1" style={{ fontSize: '11.5px' }}>Total in words</div>
            <div className="text-center px-2 py-2 tax-inv-bb" style={{ fontSize: '11px' }}>
              {(inv.amountInWords || '').toUpperCase()}
            </div>

            <div className="text-center fw-bold tax-inv-bb py-1" style={{ fontSize: '11.5px' }}>Bank Details</div>
            <div className="p-2 tax-inv-bb" style={{ fontSize: '11.5px', lineHeight: 1.65 }}>
              <div className="d-flex"><span style={{ width: 105 }}>Name</span><strong>{comp.bankName || '-'}</strong></div>
              <div className="d-flex"><span style={{ width: 105 }}>Branch</span><strong>{comp.branchName || comp.city || '-'}</strong></div>
              <div className="d-flex"><span style={{ width: 105 }}>Acc. Number</span><strong>{comp.accountNumber || '-'}</strong></div>
              <div className="d-flex"><span style={{ width: 105 }}>IFSC</span><strong>{comp.ifscCode || '-'}</strong></div>
            </div>

            <div className="text-center fw-bold tax-inv-bb py-1" style={{ fontSize: '11.5px' }}>Terms and Conditions</div>
            <div className="p-2 flex-grow-1 tax-inv-bb" style={{ fontSize: '10.8px', lineHeight: 1.45 }}>
              {termsLines.map((ln, i) => <div key={i}>{ln}</div>)}
            </div>

            <div className="p-2" style={{ fontSize: '11px', minHeight: 36 }}>Customer Signature</div>
          </div>

          {/* Right 5 cols */}
          <div className="col-5 d-flex flex-column">
            <div className="d-flex justify-content-between px-2 py-1 tax-inv-bb fw-bold" style={{ fontSize: '11.5px' }}>
              <span>Taxable Amount</span><span>{fmtNum(inv.taxableValue)}</span>
            </div>
            {isInterstate ? (
              <div className="d-flex justify-content-between px-2 py-1 tax-inv-bb fw-bold" style={{ fontSize: '11.5px' }}>
                <span>Add : IGST</span><span>{fmtNum(inv.totalIgst)}</span>
              </div>
            ) : (
              <>
                <div className="d-flex justify-content-between px-2 py-1 tax-inv-bb fw-bold" style={{ fontSize: '11.5px' }}>
                  <span>Add : CGST</span><span>{fmtNum(inv.totalCgst)}</span>
                </div>
                <div className="d-flex justify-content-between px-2 py-1 tax-inv-bb fw-bold" style={{ fontSize: '11.5px' }}>
                  <span>Add : SGST</span><span>{fmtNum(inv.totalSgst)}</span>
                </div>
              </>
            )}
            <div className="d-flex justify-content-between px-2 py-1 tax-inv-bb fw-bold" style={{ fontSize: '11.5px' }}>
              <span>Total Tax</span><span>{fmtNum(totalTax)}</span>
            </div>
            {Number(inv.roundOff || 0) !== 0 && (
              <div className="d-flex justify-content-between px-2 py-1 tax-inv-bb" style={{ fontSize: '11px' }}>
                <span>Round Off</span><span>{fmtNum(inv.roundOff)}</span>
              </div>
            )}
            <div className="d-flex justify-content-between px-2 py-1 tax-inv-bb fw-bold" style={{ fontSize: '13px' }}>
              <span>Total Amount After Tax</span><span>₹{fmtNum(inv.grandTotal)}</span>
            </div>
            <div className="text-end px-2 py-1 tax-inv-bb fw-bold" style={{ fontSize: '10.5px' }}>(E &amp; O.E.)</div>

            <div className="p-2 flex-grow-1 d-flex flex-column justify-content-between text-center">
              <div>
                <div className="fw-bold" style={{ fontSize: '9.5px' }}>
                  Certified that the particulars given above are true and correct.
                </div>
                <div className="fw-bold mt-2" style={{ fontSize: '13px' }}>
                  For {comp.companyName || 'Company'}
                </div>
              </div>
              <div className="my-3" style={{ transform: 'rotate(-10deg)', fontSize: '11px', color: '#475569' }}>
                This is a computer generated<br />invoice no signature required.
              </div>
            </div>
            <div className="text-center fw-bold tax-inv-bt py-1" style={{ fontSize: '10.5px' }}>
              Authorised Signatory
            </div>
          </div>
        </div>
      </div>

      <div className="mt-1" style={{ fontSize: '11.5px' }}>Thank you for shopping with us!</div>
    </div>
  );
}
