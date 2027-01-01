const {
  Customer, Supplier, Worker, Machine, Design, Material,
  Order, Production, MaterialConsumption, Invoice, Expense, Purchase,
} = require('../models');

const fmtINR = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(n) || 0);

const fmtNum = (n) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(Number(n) || 0);

const MONTH_NAMES = [
  ['jan', 'january', 'જાન્યુઆરી', 'जनवरी'],
  ['feb', 'february', 'ફેબ્રુઆરી', 'फरवरी'],
  ['mar', 'march', 'માર્ચ', 'मार्च'],
  ['apr', 'april', 'એપ્રિલ', 'अप्रैल'],
  ['may', 'મઈ', 'मई'],
  ['jun', 'june', 'જૂન', 'जून'],
  ['jul', 'july', 'જુલાઈ', 'जुलाई'],
  ['aug', 'august', 'ઓગસ્ટ', 'अगस्त'],
  ['sep', 'sept', 'september', 'સપ્ટેમ્બર', 'सितंबर'],
  ['oct', 'october', 'ઓક્ટોબર', 'अक्टूबर'],
  ['nov', 'november', 'નવેમ્બર', 'नवंबर'],
  ['dec', 'december', 'ડિસેમ્બર', 'दिसंबर'],
];

// Auto-detect response language from message script/keywords (fallback to UI lang)
const detectLang = (text, uiLang = 'en') => {
  if (/[\u0A80-\u0AFF]/.test(text)) return 'gu'; // Gujarati Unicode
  if (/[\u0900-\u097F]/.test(text)) return 'hi'; // Devanagari Hindi Unicode
  const lower = text.toLowerCase();
  if (/(ketlo|ketla|ketlu|nfo|nafo|nuksan|mahino|mahine|baki|vechan|kapad|kharcho|aajnu|kem cho|chhe|che|tamaru|hisaab|hisab)/.test(lower)) {
    return 'gu';
  }
  if (/(kitna|kitni|kitne|hua|hui|hoga|hai|is month|iss month|pichle|mahine|batao|bataiye|dikhao|profit hua|munafa|fayda|bikri|kharcha|karigar|baaki|baki)/.test(lower)) {
    return 'hi';
  }
  return ['en', 'hi', 'gu'].includes(uiLang) ? uiLang : 'en';
};

// Parse target time window (this month, last month, this year, or specific month)
const detectPeriod = (text) => {
  const lower = text.toLowerCase();
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth(); // 0-indexed

  if (/(last month|pichle|pichhla|gaya mahine|gaya mahino|પાછલા|पिछले)/.test(lower)) {
    const start = new Date(y, m - 1, 1, 0, 0, 0, 0);
    const end = new Date(y, m, 0, 23, 59, 59, 999);
    return { start, end, label: start.toLocaleString('en-IN', { month: 'long', year: 'numeric' }), isYear: false };
  }
  if (/(this year|is saal|iss saal|aa varsh|yearly|annual|साल|વર્ષ)/.test(lower)) {
    return {
      start: new Date(y, 0, 1, 0, 0, 0, 0),
      end: new Date(y, 11, 31, 23, 59, 59, 999),
      label: `Year ${y}`,
      isYear: true,
    };
  }
  for (let i = 0; i < MONTH_NAMES.length; i++) {
    if (MONTH_NAMES[i].some((k) => new RegExp(`\\b${k}\\b`, 'i').test(lower) || lower.includes(k) && /[\u0900-\u0AFF]/.test(k))) {
      const start = new Date(y, i, 1, 0, 0, 0, 0);
      const end = new Date(y, i + 1, 0, 23, 59, 59, 999);
      return { start, end, label: start.toLocaleString('en-IN', { month: 'long', year: 'numeric' }), isYear: false };
    }
  }
  // Default: current month
  const start = new Date(y, m, 1, 0, 0, 0, 0);
  const end = new Date(y, m + 1, 0, 23, 59, 59, 999);
  return { start, end, label: start.toLocaleString('en-IN', { month: 'long', year: 'numeric' }), isYear: false };
};

const pick = (lang, en, hi, gu) => (lang === 'gu' ? gu : lang === 'hi' ? hi : en);

// Check if question matches any keyword
const hasAny = (text, words) => words.some((w) => text.includes(w));

// @route POST /api/ai/chat
exports.chatQuery = async (req, res, next) => {
  try {
    const rawMsg = String(req.body?.message || '').trim();
    if (!rawMsg) {
      return res.status(400).json({ success: false, message: 'Message is required.' });
    }
    const lower = rawMsg.toLowerCase();
    const tid = req.user.tenantId;
    const lang = detectLang(rawMsg, req.body?.lang || 'en');
    const period = detectPeriod(rawMsg);
    const { start, end, label } = period;

    // Smart intent matching against live MongoDB collections
    if (hasAny(lower, ['profit', 'loss', 'p&l', 'pnl', 'nafo', 'nfo', 'nuksan', 'munafa', 'fayda', 'labh', 'kamai', 'लाभ', 'हानि', 'मुनाफा', 'नफा', 'નફો', 'નુકસાન', 'કમાણી'])) {
      const [salesAgg, expAgg, matAgg] = await Promise.all([
        Invoice.aggregate([
          { $match: { tenantId: tid, invoiceDate: { $gte: start, $lte: end }, documentType: 'tax_invoice', status: { $ne: 'cancelled' } } },
          { $group: { _id: null, grossSales: { $sum: '$grandTotal' }, taxable: { $sum: '$taxableValue' }, gst: { $sum: { $add: ['$totalCgst', '$totalSgst', '$totalIgst'] } } } },
        ]),
        Expense.aggregate([
          { $match: { tenantId: tid, expenseDate: { $gte: start, $lte: end }, isCostOfMaterial: { $ne: true } } },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ]),
        Purchase.aggregate([
          { $match: { tenantId: tid, purchaseDate: { $gte: start, $lte: end } } },
          { $group: { _id: null, total: { $sum: '$taxableValue' } } },
        ]),
      ]);
      const taxableSales = salesAgg[0]?.taxable || 0;
      const grossSales = salesAgg[0]?.grossSales || 0;
      const expenses = expAgg[0]?.total || 0;
      const matCost = matAgg[0]?.total || 0;
      const netProfit = taxableSales - expenses - matCost;
      const statusWord = netProfit >= 0
        ? pick(lang, 'Net Profit', 'शुद्ध लाभ (Profit)', 'ચોખ્ખો નફો (Profit)')
        : pick(lang, 'Net Loss', 'नुकसान (Loss)', 'નુકસાન (Loss)');

      return res.json({
        success: true,
        lang,
        reply: pick(
          lang,
          `${label} — Your **${statusWord}** is **${fmtINR(Math.abs(netProfit))}**.\n\nFormula: Taxable Sales (${fmtINR(taxableSales)}) − Operating Expenses (${fmtINR(expenses)}) − Material Purchases (${fmtINR(matCost)}).`,
          `${label} mein aapka **${statusWord}** **${fmtINR(Math.abs(netProfit))}** hua hai.\n\nHisaab: Taxable Sales (${fmtINR(taxableSales)}) − Kharch (${fmtINR(expenses)}) − Material Cost (${fmtINR(matCost)}).`,
          `${label} માં તમારો **${statusWord}** **${fmtINR(Math.abs(netProfit))}** થયો છે.\n\nહિસાબ: ટેક્સેબલ વેચાણ (${fmtINR(taxableSales)}) − ખર્ચ (${fmtINR(expenses)}) − મટિરિયલ ખરીદી (${fmtINR(matCost)}).`
        ),
        highlights: [
          { label: statusWord, value: fmtINR(netProfit), color: netProfit >= 0 ? 'success' : 'danger' },
          { label: pick(lang, 'Gross Sales', 'कुल बिक्री', 'કુલ વેચાણ'), value: fmtINR(grossSales), color: 'primary' },
          { label: pick(lang, 'Expenses', 'खर्च', 'ખર્ચ'), value: fmtINR(expenses), color: 'warning' },
          { label: pick(lang, 'Material Cost', 'मटेरियल लागत', 'મટિરિયલ ખર્ચ'), value: fmtINR(matCost), color: 'info' },
        ],
        navigateTo: { label: pick(lang, 'Open Reports', 'रिपोर्ट खोलें', 'રિપોર્ટ ખોલો'), path: '/reports' },
      });
    }

    if (hasAny(lower, ['gst', 'cgst', 'sgst', 'igst', 'tax', 'कर', 'टेक्स', 'ટેક્સ'])) {
      const gstAgg = await Invoice.aggregate([
        { $match: { invoiceDate: { $gte: start, $lte: end }, documentType: 'tax_invoice', status: { $ne: 'cancelled' } } },
        { $group: { _id: null, count: { $sum: 1 }, taxable: { $sum: '$taxableValue' }, cgst: { $sum: '$totalCgst' }, sgst: { $sum: '$totalSgst' }, igst: { $sum: '$totalIgst' } } },
      ]);
      const g = gstAgg[0] || { count: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0 };
      const totalGst = g.cgst + g.sgst + g.igst;
      return res.json({
        success: true,
        lang,
        reply: pick(
          lang,
          `${label} — Total GST across **${g.count}** bill(s) is **${fmtINR(totalGst)}**.`,
          `${label} mein **${g.count}** bills par kul GST **${fmtINR(totalGst)}** hua hai.`,
          `${label} માં **${g.count}** બિલ પર કુલ GST **${fmtINR(totalGst)}** થયો છે.`
        ),
        highlights: [
          { label: 'Total GST', value: fmtINR(totalGst), color: 'warning' },
          { label: 'CGST', value: fmtINR(g.cgst), color: 'primary' },
          { label: 'SGST', value: fmtINR(g.sgst), color: 'info' },
          { label: 'IGST', value: fmtINR(g.igst), color: 'secondary' },
        ],
        navigateTo: { label: pick(lang, 'Open GST Invoices', 'GST बिल खोलें', 'GST બિલ ખોલો'), path: '/invoices' },
      });
    }

    if (hasAny(lower, ['pending payment', 'baki', 'baaki', 'unpaid', 'due', 'receivable', 'udhar', 'बकाया', 'बाकी', 'उधार', 'બાકી', 'ઉધાર'])) {
      const invs = await Invoice.find({ tenantId: tid, documentType: 'tax_invoice', status: { $in: ['unpaid', 'partial'] } })
        .populate('customer', 'name')
        .sort({ remainingBalance: -1 })
        .lean();
      const totalDue = invs.reduce((s, i) => s + (i.remainingBalance || 0), 0);
      const topList = invs.slice(0, 4).map((i) => `• ${i.customer?.name || '-'}: **${fmtINR(i.remainingBalance)}** (${i.invoiceNumber})`).join('\n');
      return res.json({
        success: true,
        lang,
        reply: pick(
          lang,
          `Total pending receivables: **${fmtINR(totalDue)}** across **${invs.length}** bill(s).\n${topList || 'All invoices are fully paid!'}`,
          `Kul **${invs.length}** bills ka **${fmtINR(totalDue)}** payment baaki hai:\n${topList || 'Sabhi bills paid hain!'}`,
          `કુલ **${invs.length}** બિલનું **${fmtINR(totalDue)}** પેમેન્ટ બાકી છે:\n${topList || 'બધા બિલ ચૂકવાઈ ગયા છે!'}`
        ),
        highlights: [
          { label: pick(lang, 'Pending Total', 'कुल बकाया', 'કુલ બાકી'), value: fmtINR(totalDue), color: 'danger' },
          { label: pick(lang, 'Pending Bills', 'बकाया बिल', 'બાકી બિલ'), value: String(invs.length), color: 'warning' },
        ],
        navigateTo: { label: pick(lang, 'Open Invoices', 'बिल देखें', 'બિલ જુઓ'), path: '/invoices' },
      });
    }

    if (hasAny(lower, ['sales', 'sale', 'revenue', 'bikri', 'vechan', 'bill', 'invoice', 'बिक्री', 'बिल', 'વેચાણ', 'બિલ'])) {
      const sAgg = await Invoice.aggregate([
        { $match: { invoiceDate: { $gte: start, $lte: end }, documentType: 'tax_invoice', status: { $ne: 'cancelled' } } },
        { $group: { _id: null, count: { $sum: 1 }, total: { $sum: '$grandTotal' }, paid: { $sum: '$paidAmount' }, pending: { $sum: '$remainingBalance' } } },
      ]);
      const s = sAgg[0] || { count: 0, total: 0, paid: 0, pending: 0 };
      return res.json({
        success: true,
        lang,
        reply: pick(
          lang,
          `${label} — Total Sales: **${fmtINR(s.total)}** (${s.count} invoice(s)). Paid: ${fmtINR(s.paid)}, Pending: ${fmtINR(s.pending)}.`,
          `${label} mein kul bikri **${fmtINR(s.total)}** hui hai (${s.count} bill). Received: ${fmtINR(s.paid)}, Baaki: ${fmtINR(s.pending)}.`,
          `${label} માં કુલ વેચાણ **${fmtINR(s.total)}** થયું છે (${s.count} બિલ). મળેલ: ${fmtINR(s.paid)}, બાકી: ${fmtINR(s.pending)}.`
        ),
        highlights: [
          { label: pick(lang, 'Total Sales', 'कुल बिक्री', 'કુલ વેચાણ'), value: fmtINR(s.total), color: 'success' },
          { label: pick(lang, 'Invoices', 'बिल', 'બિલ'), value: String(s.count), color: 'primary' },
          { label: pick(lang, 'Pending', 'बकाया', 'બાકી'), value: fmtINR(s.pending), color: 'danger' },
        ],
        navigateTo: { label: pick(lang, 'Open GST Invoices', 'GST बिल खोलें', 'GST બિલ ખોલો'), path: '/invoices' },
      });
    }

    if (hasAny(lower, ['expense', 'kharch', 'kharcha', 'kharcho', 'rent', 'electricity', 'salary', 'खर्च', 'ખર્ચ', 'पगार', 'પગાર'])) {
      const eAgg = await Expense.aggregate([
        { $match: { expenseDate: { $gte: start, $lte: end }, isCostOfMaterial: { $ne: true } } },
        { $group: { _id: '$category', total: { $sum: '$amount' } } },
        { $sort: { total: -1 } },
      ]);
      const totalExp = eAgg.reduce((s, r) => s + r.total, 0);
      const breakdown = eAgg.slice(0, 4).map((r) => `• ${r._id}: **${fmtINR(r.total)}**`).join('\n');
      return res.json({
        success: true,
        lang,
        reply: pick(
          lang,
          `${label} — Total Operating Expenses: **${fmtINR(totalExp)}**\n${breakdown || 'No expenses logged in this period.'}`,
          `${label} mein kul kharch **${fmtINR(totalExp)}** hua hai:\n${breakdown || 'Is mahine koi kharch darj nahi hai.'}`,
          `${label} માં કુલ ખર્ચ **${fmtINR(totalExp)}** થયો છે:\n${breakdown || 'આ મહિને કોઈ ખર્ચ નોંધાયેલ નથી.'}`
        ),
        highlights: [{ label: pick(lang, 'Total Expenses', 'कुल खर्च', 'કુલ ખર્ચ'), value: fmtINR(totalExp), color: 'danger' }],
        navigateTo: { label: pick(lang, 'Open Expenses', 'खर्च देखें', 'ખર્ચ જુઓ'), path: '/expenses' },
      });
    }

    if (hasAny(lower, ['stock', 'fabric', 'kapad', 'thread', 'dora', 'zari', 'needle', 'shortage', 'low', 'कपड़ा', 'धागा', 'स्टॉक', 'કાપડ', 'દોરા', 'સ્ટોક'])) {
      const mats = await Material.find({ tenantId: tid, isActive: true }).lean();
      const low = mats.filter((m) => m.availableStock <= m.minimumStockAlert);
      const fabStock = mats.filter((m) => m.category === 'fabric').reduce((s, m) => s + (m.availableStock || 0), 0);
      const thrStock = mats.filter((m) => ['thread', 'zari'].includes(m.category)).reduce((s, m) => s + (m.availableStock || 0), 0);
      const lowLines = low.slice(0, 5).map((m) => `• ${m.name}: **${m.availableStock} ${m.unit}** (min ${m.minimumStockAlert})`).join('\n');
      return res.json({
        success: true,
        lang,
        reply: pick(
          lang,
          `Current Inventory — Fabric: **${fmtNum(fabStock)} m**, Thread/Zari: **${fmtNum(thrStock)} units**. Low stock alerts: **${low.length}**.\n${lowLines || 'All materials are healthy!'}`,
          `Abhi ka stock — Kapad: **${fmtNum(fabStock)} m**, Thread/Zari: **${fmtNum(thrStock)} units**. Kam stock items: **${low.length}**.\n${lowLines || 'Sabhi stock sahi level par hain!'}`,
          `હાલનો સ્ટોક — કાપડ: **${fmtNum(fabStock)} m**, દોરા/જરી: **${fmtNum(thrStock)} units**. ઓછા સ્ટોક આઇટમ: **${low.length}**.\n${lowLines || 'બધી સામગ્રી પૂરતા પ્રમાણમાં છે!'}`
        ),
        highlights: [
          { label: pick(lang, 'Fabric Stock', 'कपड़ा स्टॉक', 'કાપડ સ્ટોક'), value: `${fmtNum(fabStock)} m`, color: 'info' },
          { label: pick(lang, 'Thread/Zari', 'धागा/ज़री', 'દોરા/જરી'), value: fmtNum(thrStock), color: 'primary' },
          { label: pick(lang, 'Low Stock', 'कम स्टॉक', 'ઓછો સ્ટોક'), value: String(low.length), color: low.length ? 'danger' : 'success' },
        ],
        navigateTo: { label: pick(lang, 'Open Fabric Stock', 'कपड़ा स्टॉक खोलें', 'કાપડ સ્ટોક ખોલો'), path: '/fabrics' },
      });
    }

    if (hasAny(lower, ['order', 'ऑर्डर', 'ઓર્ડર'])) {
      const agg = await Order.aggregate([{ $match: { tenantId: tid } }, { $group: { _id: '$status', count: { $sum: 1 } } }]);
      const map = Object.fromEntries(agg.map((r) => [r._id, r.count]));
      const total = agg.reduce((s, r) => s + r.count, 0);
      const pending = (map.Pending || 0) + (map.Processing || 0);
      const completed = (map.Completed || 0) + (map.Delivered || 0);
      return res.json({
        success: true,
        lang,
        reply: pick(
          lang,
          `Total Orders: **${total}** — Completed/Delivered: **${completed}**, Pending/Processing: **${pending}**.`,
          `Kul **${total}** orders hain — Complete/Delivered: **${completed}**, Pending/Processing: **${pending}**.`,
          `કુલ **${total}** ઓર્ડર છે — પૂર્ણ/ડિલિવર: **${completed}**, બાકી/ચાલુ: **${pending}**.`
        ),
        highlights: [
          { label: pick(lang, 'Total Orders', 'कुल ऑर्डर', 'કુલ ઓર્ડર'), value: String(total), color: 'primary' },
          { label: pick(lang, 'Completed', 'पूर्ण', 'પૂર્ણ'), value: String(completed), color: 'success' },
          { label: pick(lang, 'Pending', 'बकाया', 'બાકી'), value: String(pending), color: 'warning' },
        ],
        navigateTo: { label: pick(lang, 'Open Orders', 'ऑर्डर देखें', 'ઓર્ડર જુઓ'), path: '/orders' },
      });
    }

    if (hasAny(lower, ['production', 'utpadan', 'pcs', 'piece', 'stitch', 'उत्पादन', 'ઉત્પાદન'])) {
      const pAgg = await Production.aggregate([
        { $match: { tenantId: tid, productionDate: { $gte: start, $lte: end }, status: 'completed' } },
        { $group: { _id: null, pcs: { $sum: '$goodPieces' }, rejected: { $sum: '$rejectedPieces' }, stitches: { $sum: '$totalStitchCount' }, waste: { $sum: '$wastageQty' } } },
      ]);
      const p = pAgg[0] || { pcs: 0, rejected: 0, stitches: 0, waste: 0 };
      return res.json({
        success: true,
        lang,
        reply: pick(
          lang,
          `${label} — Production: **${fmtNum(p.pcs)} good pcs**, **${fmtNum(p.stitches)} stitches**, Rejected: ${p.rejected}, Wastage: ${fmtNum(p.waste)}.`,
          `${label} mein kul production **${fmtNum(p.pcs)} good pcs** (${fmtNum(p.stitches)} stitches) hua hai. Reject: ${p.rejected}, Wastage: ${fmtNum(p.waste)}.`,
          `${label} માં કુલ ઉત્પાદન **${fmtNum(p.pcs)} સારા પીસ** (${fmtNum(p.stitches)} સ્ટિચ) થયું છે. રિજેક્ટ: ${p.rejected}, વેસ્ટેજ: ${fmtNum(p.waste)}.`
        ),
        highlights: [
          { label: pick(lang, 'Good Pieces', 'अच्छे पीस', 'સારા પીસ'), value: `${fmtNum(p.pcs)}`, color: 'success' },
          { label: pick(lang, 'Stitches', 'स्टिच', 'સ્ટિચ'), value: fmtNum(p.stitches), color: 'primary' },
          { label: pick(lang, 'Wastage', 'वेस्टेज', 'વેસ્ટેજ'), value: fmtNum(p.waste), color: 'danger' },
        ],
        navigateTo: { label: pick(lang, 'Open Production', 'उत्पादन खोलें', 'ઉત્પાદન ખોલો'), path: '/production' },
      });
    }

    if (hasAny(lower, ['waste', 'wastage', 'barbaad', 'bagad', 'बर्बादी', 'બગાડ', 'वेस्टेज'])) {
      const [cAgg, pAgg] = await Promise.all([
        MaterialConsumption.aggregate([{ $match: { tenantId: tid, issuedDate: { $gte: start, $lte: end }, status: 'closed' } }, { $group: { _id: null, waste: { $sum: '$wasteQuantity' } } }]),
        Production.aggregate([{ $match: { tenantId: tid, productionDate: { $gte: start, $lte: end } } }, { $group: { _id: null, waste: { $sum: '$wastageQty' } } }]),
      ]);
      const cw = cAgg[0]?.waste || 0;
      const pw = pAgg[0]?.waste || 0;
      return res.json({
        success: true,
        lang,
        reply: pick(
          lang,
          `${label} — Total Wastage: **${fmtNum(cw + pw)}** (Consumption waste: ${fmtNum(cw)}, Production waste: ${fmtNum(pw)}).`,
          `${label} mein kul wastage **${fmtNum(cw + pw)}** hua hai (Consumption: ${fmtNum(cw)}, Production: ${fmtNum(pw)}).`,
          `${label} માં કુલ બગાડ **${fmtNum(cw + pw)}** થયો છે (વપરાશ: ${fmtNum(cw)}, ઉત્પાદન: ${fmtNum(pw)}).`
        ),
        highlights: [{ label: pick(lang, 'Total Wastage', 'कुल वेस्टेज', 'કુલ વેસ્ટેજ'), value: fmtNum(cw + pw), color: 'danger' }],
        navigateTo: { label: pick(lang, 'Open Usage', 'उपयोग देखें', 'વપરાશ જુઓ'), path: '/consumption' },
      });
    }

    if (hasAny(lower, ['worker', 'karigar', 'employee', 'staff', 'कारीगर', 'કારીગર', 'machine', 'मशीन', 'મશીન', 'customer', 'grahak', 'ग्राहक', 'ગ્રાહક', 'supplier', 'सप्लायर', 'સપ્લાયર', 'design', 'डिज़ाइन', 'ડિઝાઇન'])) {
      const [customers, suppliers, workers, machines, designs] = await Promise.all([
        Customer.countDocuments({ tenantId: tid, isActive: true }),
        Supplier.countDocuments({ tenantId: tid, isActive: true }),
        Worker.countDocuments({ tenantId: tid, status: 'active' }),
        Machine.countDocuments({ tenantId: tid, status: { $ne: 'retired' } }),
        Design.countDocuments({ tenantId: tid, isActive: true }),
      ]);
      return res.json({
        success: true,
        lang,
        reply: pick(
          lang,
          `Live Factory Counts:\n• Customers: **${customers}**\n• Suppliers: **${suppliers}**\n• Workers: **${workers}**\n• Machines: **${machines}**\n• Designs: **${designs}**`,
          `Factory ka live data:\n• Grahak (Customers): **${customers}**\n• Suppliers: **${suppliers}**\n• Karigar (Workers): **${workers}**\n• Machines: **${machines}**\n• Designs: **${designs}**`,
          `ફેક્ટરીનો લાઇવ ડેટા:\n• ગ્રાહકો: **${customers}**\n• સપ્લાયર્સ: **${suppliers}**\n• કારીગરો: **${workers}**\n• મશીનો: **${machines}**\n• ડિઝાઇન: **${designs}**`
        ),
        highlights: [
          { label: pick(lang, 'Customers', 'ग्राहक', 'ગ્રાહક'), value: String(customers), color: 'primary' },
          { label: pick(lang, 'Workers', 'कारीगर', 'કારીગર'), value: String(workers), color: 'success' },
          { label: pick(lang, 'Machines', 'मशीन', 'મશીન'), value: String(machines), color: 'info' },
        ],
        navigateTo: { label: pick(lang, 'Open Dashboard', 'डैशबोर्ड खोलें', 'ડેશબોર્ડ ખોલો'), path: '/' },
      });
    }

    // Fallback: Live Business Snapshot + helpful prompt examples
    const [orderCount, custCount, salesAgg] = await Promise.all([
      Order.countDocuments({ tenantId: tid }),
      Customer.countDocuments({ tenantId: tid, isActive: true }),
      Invoice.aggregate([
        { $match: { invoiceDate: { $gte: start, $lte: end }, documentType: 'tax_invoice', status: { $ne: 'cancelled' } } },
        { $group: { _id: null, total: { $sum: '$grandTotal' } } },
      ]),
    ]);
    return res.json({
      success: true,
      lang,
      reply: pick(
        lang,
        `I can search your live ERP data in **English, Hindi, or Gujarati**! Right now you have **${custCount}** customers, **${orderCount}** orders, and **${fmtINR(salesAgg[0]?.total || 0)}** sales in ${label}.\n\nTry asking:\n• "What is this month's profit?"\n• "Show pending payments"\n• "Low stock alert"`,
        `Main aapke live factory data se **Hindi, English ya Gujarati** mein jawab de sakta hoon!\nAbhi **${custCount}** grahak, **${orderCount}** orders, aur ${label} ki bikri **${fmtINR(salesAgg[0]?.total || 0)}** hai.\n\nAise poochein:\n• "is month ka kitna profit hua hai?"\n• "kitna payment baaki hai?"\n• "kapad stock kitna bacha hai?"`,
        `હું તમારા લાઇવ ડેટામાંથી **ગુજરાતી, હિન્દી અથવા English** માં જવાબ આપી શકું છું!\nહાલ **${custCount}** ગ્રાહકો, **${orderCount}** ઓર્ડર અને ${label} નું વેચાણ **${fmtINR(salesAgg[0]?.total || 0)}** છે.\n\nઆ રીતે પૂછો:\n• "આ મહિને કેટલો નફો થયો છે?"\n• "કેટલું પેમેન્ટ બાકી છે?"\n• "કાપડ સ્ટોક કેટલો છે?"`
      ),
      highlights: [],
      navigateTo: null,
    });
  } catch (err) {
    next(err);
  }
};
