const { Invoice, Company, Customer, Order, Counter } = require('../models');
const { calculateLineGST, numberToIndianWords, getFinancialYear, round2 } = require('../services/calculationService');
const { logAudit } = require('../services/auditService');
const { sendWhatsAppPdfDocument } = require('../services/whatsappService');

exports.listInvoices = async (req, res, next) => {
  try {
    const { search = '', customer = '', month = '', year = '', date = '', documentType = '', status = '' } = req.query;
    const query = { tenantId: req.user.tenantId };
    if (search.trim()) query.invoiceNumber = { $regex: search.trim(), $options: 'i' };
    if (customer) query.customer = customer;
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      const start = new Date(`${date}T00:00:00.000Z`);
      const end = new Date(`${date}T23:59:59.999Z`);
      query.invoiceDate = { $gte: start, $lte: end };
    } else {
      if (month) query.month = Number(month);
      if (year) query.year = Number(year);
    }
    if (documentType) query.documentType = documentType;
    if (status) query.status = status;

    const data = await Invoice.find(query)
      .populate('customer', 'name gstin state stateCode mobile')
      .populate('order', 'orderNumber')
      .sort({ invoiceDate: -1 })
      .lean();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

exports.getInvoice = async (req, res, next) => {
  try {
    const inv = await Invoice.findOne({ _id: req.params.id, tenantId: req.user.tenantId })
      .populate('customer', 'name gstin state stateCode billingAddress mobile')
      .populate('order', 'orderNumber')
      .populate('auditHistory.performedBy', 'name email')
      .lean();
    if (!inv) return res.status(404).json({ success: false, message: 'Invoice not found.' });
    res.json({ success: true, data: inv });
  } catch (err) {
    next(err);
  }
};

exports.createInvoice = async (req, res, next) => {
  try {
    const {
      documentType = 'tax_invoice',
      originalInvoice = null,
      order: orderId = null,
      customer: customerId,
      invoiceDate = new Date(),
      challanNo = '',
      challanDate = null,
      eWayBillNo = '',
      transport = '',
      transportId = '',
      copyLabel = 'ORIGINAL FOR RECIPIENT',
      paymentTerms = 'Net 30 Days',
      items = [],
      paidAmount = 0,
      notes = '',
    } = req.body;

    if (!customerId || !items.length) {
      return res.status(400).json({ success: false, message: 'Customer and at least one line item are required.' });
    }

    // Prevent accidental duplicate active tax invoice for the same order
    if (orderId && documentType === 'tax_invoice') {
      const existing = await Invoice.findOne({ tenantId: req.user.tenantId, order: orderId, documentType: 'tax_invoice', status: { $ne: 'cancelled' } });
      if (existing) {
        return res.status(409).json({
          success: false,
          message: `An active invoice (${existing.invoiceNumber}) already exists for this order.`,
        });
      }
    }

    const [company, customer] = await Promise.all([
      Company.findOne({ tenantId: req.user.tenantId }),
      Customer.findOne({ _id: customerId, tenantId: req.user.tenantId }),
    ]);
    if (!company) return res.status(400).json({ success: false, message: 'Please configure Company Profile before generating invoices.' });
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found.' });

    const isInterstate = company.stateCode !== customer.stateCode;
    let subtotal = 0, totalDiscount = 0, taxableValue = 0, totalCgst = 0, totalSgst = 0, totalIgst = 0;

    const builtItems = items.map((raw) => {
      const gstRate = Number(raw.gstRate); // Must be configured per item — never hardcoded globally
      const calc = calculateLineGST({
        quantity: raw.quantity,
        rate: raw.rate,
        discountPercent: raw.discountPercent || 0,
        gstRate: Number.isFinite(gstRate) ? gstRate : 5,
        isInterstate,
      });
      subtotal = round2(subtotal + calc.gross);
      totalDiscount = round2(totalDiscount + calc.discountAmount);
      taxableValue = round2(taxableValue + calc.taxableAmount);
      totalCgst = round2(totalCgst + calc.cgst);
      totalSgst = round2(totalSgst + calc.sgst);
      totalIgst = round2(totalIgst + calc.igst);

      return {
        description: raw.description,
        hsnSacCode: raw.hsnSacCode || '998821',
        quantity: Number(raw.quantity),
        unit: raw.unit || 'PCS',
        rate: Number(raw.rate),
        discountPercent: Number(raw.discountPercent || 0),
        discountAmount: calc.discountAmount,
        taxableAmount: calc.taxableAmount,
        gstRate: Number.isFinite(gstRate) ? gstRate : 5,
        cgst: calc.cgst,
        sgst: calc.sgst,
        igst: calc.igst,
        finalAmount: calc.finalAmount,
      };
    });

    const rawTotal = round2(taxableValue + totalCgst + totalSgst + totalIgst);
    const grandTotal = Math.round(rawTotal);
    const roundOff = round2(grandTotal - rawTotal);
    const paid = Number(paidAmount) || 0;
    const remainingBalance = Math.max(0, grandTotal - paid);

    const dt = new Date(invoiceDate);
    const fy = getFinancialYear(dt);
    const prefix = documentType === 'credit_note' ? 'CN' : documentType === 'debit_note' ? 'DN' : company.invoicePrefix || 'INV';
    const seqKey = `${documentType}_${req.user.tenantId}_${fy}`;
    let invoiceNumber = '';
    do {
      const seq = await Counter.getNextSequence(seqKey);
      invoiceNumber = `${prefix}/${fy}/${String(seq).padStart(3, '0')}`;
    } while (await Invoice.exists({ tenantId: req.user.tenantId, invoiceNumber }));

    const invoice = await Invoice.create({
      tenantId: req.user.tenantId,
      documentType,
      originalInvoice: originalInvoice || null,
      invoiceNumber,
      invoiceDate: dt,
      challanNo,
      challanDate: challanDate ? new Date(challanDate) : null,
      eWayBillNo,
      transport,
      transportId,
      copyLabel,
      month: dt.getMonth() + 1,
      year: dt.getFullYear(),
      financialYear: fy,
      order: orderId || null,
      customer: customer._id,
      companySnapshot: {
        companyName: company.companyName,
        tagline: company.tagline || 'Manufacturing & Supply of Embroidery & Textile Job Work',
        website: company.website || '',
        logo: company.logo || '',
        address: company.address,
        city: company.city,
        state: company.state,
        stateCode: company.stateCode,
        pincode: company.pincode,
        gstin: company.gstin,
        panNumber: company.panNumber,
        mobile: company.mobile,
        email: company.email,
        bankName: company.bankName,
        branchName: company.branchName || '',
        accountNumber: company.accountNumber,
        ifscCode: company.ifscCode,
        termsAndConditions: company.termsAndConditions || '',
      },
      customerSnapshot: {
        name: customer.name,
        gstin: customer.gstin,
        billingAddress: customer.billingAddress,
        shippingAddress: customer.shippingAddress,
        state: customer.state,
        stateCode: customer.stateCode,
        mobile: customer.mobile,
      },
      isInterstate,
      paymentTerms,
      items: builtItems,
      subtotal,
      totalDiscount,
      taxableValue,
      totalCgst,
      totalSgst,
      totalIgst,
      roundOff,
      grandTotal,
      amountInWords: numberToIndianWords(grandTotal),
      paidAmount: paid,
      remainingBalance,
      status: remainingBalance === 0 ? 'paid' : paid > 0 ? 'partial' : 'unpaid',
      notes,
      auditHistory: [{ action: documentType === 'tax_invoice' ? 'created' : documentType, note: `${documentType} generated`, performedBy: req.user._id }],
      createdBy: req.user._id,
    });

    if (orderId && documentType === 'tax_invoice') {
      await Order.findByIdAndUpdate(orderId, { isInvoiced: true });
    }

    await logAudit({ req, action: 'CREATE', module: 'invoices', recordId: invoice._id, description: `Generated ${invoiceNumber} (${documentType}) for ₹${grandTotal}` });
    res.status(201).json({ success: true, message: `${invoiceNumber} created successfully.`, data: invoice });
  } catch (err) {
    next(err);
  }
};

exports.cancelInvoice = async (req, res, next) => {
  try {
    const inv = await Invoice.findOne({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!inv) return res.status(404).json({ success: false, message: 'Invoice not found.' });
    if (inv.status === 'cancelled') return res.status(400).json({ success: false, message: 'Invoice is already cancelled.' });

    inv.status = 'cancelled';
    inv.cancelReason = req.body.reason || 'Cancelled by user';
    inv.remainingBalance = 0;
    inv.auditHistory.push({ action: 'cancelled', note: inv.cancelReason, performedBy: req.user._id });
    await inv.save();

    if (inv.order && inv.documentType === 'tax_invoice') {
      await Order.findByIdAndUpdate(inv.order, { isInvoiced: false });
    }

    await logAudit({ req, action: 'CANCEL', module: 'invoices', recordId: inv._id, description: `Cancelled ${inv.invoiceNumber}: ${inv.cancelReason}` });
    res.json({ success: true, message: `Invoice ${inv.invoiceNumber} cancelled.`, data: inv });
  } catch (err) {
    next(err);
  }
};

// @route POST /api/invoices/:id/send-whatsapp
exports.sendInvoiceWhatsApp = async (req, res, next) => {
  try {
    const inv = await Invoice.findOne({ _id: req.params.id, tenantId: req.user.tenantId }).populate('customer', 'name mobile').lean();
    if (!inv) return res.status(404).json({ success: false, message: 'Invoice not found.' });

    const { phone, pdfBase64, caption = '' } = req.body;
    const targetPhone = phone || inv.customer?.mobile || inv.customerSnapshot?.mobile || '';
    if (!pdfBase64) {
      return res.status(400).json({ success: false, message: 'PDF data is required.' });
    }

    const filename = `${String(inv.invoiceNumber).replace(/\//g, '-')}.pdf`;
    const result = await sendWhatsAppPdfDocument({
      phone: targetPhone,
      pdfBase64,
      filename,
      caption,
    });

    if (result.sent) {
      await logAudit({
        req,
        action: 'UPDATE',
        module: 'invoices',
        recordId: inv._id,
        description: `Sent ${inv.invoiceNumber} PDF on WhatsApp to ${result.to}`,
      });
    }

    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};
