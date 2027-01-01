/**
 * Idempotent Seed Script for Smart Embroidery & Textile Management System
 * Populates realistic Indian (Surat, Gujarat) textile & embroidery factory data
 * so the database collections and Dashboard KPIs show real database-backed numbers.
 *
 * Run: npm run seed
 * Reset & reseed: node scripts/seed.js --reset
 */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const {
  Company, User, Customer, Supplier, Worker, Machine, Design,
  Material, InventoryTransaction, Purchase, Order, Production,
  MaterialConsumption, Invoice, Payment, Expense, Attendance, Counter,
} = require('../models');
const { calculateLineGST, numberToIndianWords, getFinancialYear, round2 } = require('../services/calculationService');

const shouldReset = process.argv.includes('--reset');

const seed = async () => {
  await connectDB();

  if (shouldReset) {
    console.log('[Seed] Resetting all collections...');
    await Promise.all([
      Company.deleteMany({}),
      User.deleteMany({}),
      Customer.deleteMany({}),
      Supplier.deleteMany({}),
      Worker.deleteMany({}),
      Machine.deleteMany({}),
      Design.deleteMany({}),
      Material.deleteMany({}),
      InventoryTransaction.deleteMany({}),
      Purchase.deleteMany({}),
      Order.deleteMany({}),
      Production.deleteMany({}),
      MaterialConsumption.deleteMany({}),
      Invoice.deleteMany({}),
      Payment.deleteMany({}),
      Expense.deleteMany({}),
      Attendance.deleteMany({}),
      Counter.deleteMany({}),
    ]);
  }

  const existingUsers = await User.countDocuments();
  if (existingUsers > 0 && !shouldReset) {
    console.log('[Seed] Database already seeded. Run with --reset to wipe and re-seed.');
    await mongoose.disconnect();
    return;
  }

  console.log('[Seed] Seeding Smart Textile ERP realistic factory data...');

  // 1. Users (all 5 roles)
  const [adminUser, managerUser, accountantUser, prodMgrUser, workerUser] = await User.create([
    { name: 'Rajeshbhai Patel', email: 'admin@smarttextile.in', mobile: '9825012345', password: 'Password@123', role: 'admin' },
    { name: 'Kiran Shah', email: 'manager@smarttextile.in', mobile: '9825023456', password: 'Password@123', role: 'manager' },
    { name: 'Meera Desai', email: 'accountant@smarttextile.in', mobile: '9825034567', password: 'Password@123', role: 'accountant' },
    { name: 'Sureshbhai Yadav', email: 'production@smarttextile.in', mobile: '9825045678', password: 'Password@123', role: 'production_manager' },
    { name: 'Ramesh Kumar', email: 'worker@smarttextile.in', mobile: '9825056789', password: 'Password@123', role: 'worker' },
  ]);

  // 2. Company Profile (Surat, Gujarat)
  const company = await Company.create({
    companyName: 'Shree Hari Embroidery Works Pvt. Ltd.',
    ownerName: 'Rajeshbhai Patel',
    gstin: '24AABCS1429B1Z1',
    panNumber: 'AABCS1429B',
    address: 'Plot No. 42, GIDC Sachin Textile Park, Near Diamond Nagar',
    state: 'Gujarat',
    stateCode: '24',
    city: 'Surat',
    pincode: '394230',
    mobile: '9825012345',
    email: 'accounts@shreehariembroidery.in',
    bankName: 'HDFC Bank Ltd.',
    branchName: 'Ring Road, Surat',
    accountNumber: '50200045891234',
    ifscCode: 'HDFC0000240',
    invoicePrefix: 'SHE',
    financialYear: getFinancialYear(new Date()),
    updatedBy: adminUser._id,
  });

  // 3. Customers (mix of Gujarat same-state & interstate Maharashtra/Rajasthan/Delhi)
  const customers = await Customer.insertMany([
    {
      name: 'Laxmi Saree Emporium',
      contactPerson: 'Dineshbhai Agarwal',
      gstin: '24AAACL1234A1Z5',
      mobile: '9879112233',
      email: 'purchase@laxmisarees.in',
      billingAddress: 'Shop 214, Millennium Textile Market, Ring Road, Surat',
      shippingAddress: 'Shop 214, Millennium Textile Market, Ring Road, Surat',
      city: 'Surat',
      state: 'Gujarat',
      stateCode: '24',
      pincode: '395002',
      openingBalance: 0,
      creditLimit: 500000,
      createdBy: adminUser._id,
    },
    {
      name: 'Maharani Ethnic Studio',
      contactPerson: 'Anjali Mehta',
      gstin: '27AAACM5678B1Z2',
      mobile: '9820144556',
      email: 'orders@maharaniethnic.in',
      billingAddress: '18, Kalbadevi Textile Hub, Mumbai',
      shippingAddress: '18, Kalbadevi Textile Hub, Mumbai',
      city: 'Mumbai',
      state: 'Maharashtra',
      stateCode: '27',
      pincode: '400002',
      openingBalance: 25000,
      creditLimit: 800000,
      createdBy: adminUser._id,
    },
    {
      name: 'Jaipur Royal Couture',
      contactPerson: 'Vikram Singh',
      gstin: '08AAACJ9012C1Z8',
      mobile: '9414077889',
      email: 'buying@jaipurroyal.in',
      billingAddress: 'Plot 7, Johari Bazar Extension, Jaipur',
      shippingAddress: 'Plot 7, Johari Bazar Extension, Jaipur',
      city: 'Jaipur',
      state: 'Rajasthan',
      stateCode: '08',
      pincode: '302003',
      openingBalance: 0,
      creditLimit: 400000,
      createdBy: adminUser._id,
    },
    {
      name: 'Ambika Silk Mills',
      contactPerson: 'Prakashbhai Joshi',
      gstin: '24AAACA3456D1Z9',
      mobile: '9825199001',
      email: 'info@ambikasilk.in',
      billingAddress: 'B-12, Surat Textile Market, Ring Road, Surat',
      shippingAddress: 'B-12, Surat Textile Market, Ring Road, Surat',
      city: 'Surat',
      state: 'Gujarat',
      stateCode: '24',
      pincode: '395002',
      openingBalance: 15000,
      creditLimit: 600000,
      createdBy: adminUser._id,
    },
  ]);

  // 4. Suppliers
  const suppliers = await Supplier.insertMany([
    {
      name: 'Vardhman Thread Distributors',
      contactPerson: 'Hitesh Parekh',
      gstin: '24AAACV4321E1Z4',
      mobile: '9825200112',
      email: 'sales@vardhmanthread.in',
      address: 'G-5, Pandesara Industrial Estate, Surat',
      city: 'Surat',
      state: 'Gujarat',
      stateCode: '24',
      pincode: '394221',
      materialCategories: ['thread', 'zari'],
      createdBy: adminUser._id,
    },
    {
      name: 'Navkar Fabrics & Kapad',
      contactPerson: 'Mahesh Jain',
      gstin: '24AAACN8765F1Z1',
      mobile: '9879233445',
      email: 'navkarfabrics@gmail.com',
      address: 'Plot 19, Kadodara Road, Surat',
      city: 'Surat',
      state: 'Gujarat',
      stateCode: '24',
      pincode: '394327',
      materialCategories: ['fabric'],
      createdBy: adminUser._id,
    },
    {
      name: 'Groz-Beckert Needle House',
      contactPerson: 'Sanjay Kapoor',
      gstin: '27AAACG6543G1Z7',
      mobile: '9821055667',
      email: 'orders@grozneedles.in',
      address: '45, Lower Parel Industrial Zone, Mumbai',
      city: 'Mumbai',
      state: 'Maharashtra',
      stateCode: '27',
      pincode: '400013',
      materialCategories: ['needle', 'other'],
      createdBy: adminUser._id,
    },
  ]);

  // 5. Workers
  const workers = await Worker.insertMany([
    { workerCode: 'WRK-001', name: 'Ramesh Kumar', mobile: '9825056789', address: 'Sachin GIDC Colony, Surat', skillRole: 'master', salaryType: 'monthly', monthlySalary: 24000, status: 'active' },
    { workerCode: 'WRK-002', name: 'Mukesh Yadav', mobile: '9825056790', address: 'Pandesara, Surat', skillRole: 'operator', salaryType: 'daily', dailySalary: 650, status: 'active' },
    { workerCode: 'WRK-003', name: 'Santosh Tiwari', mobile: '9825056791', address: 'Bhestan, Surat', skillRole: 'operator', salaryType: 'per_piece', perPieceRate: 18, status: 'active' },
    { workerCode: 'WRK-004', name: 'Deepak Verma', mobile: '9825056792', address: 'Udhna, Surat', skillRole: 'finishing', salaryType: 'daily', dailySalary: 500, status: 'active' },
    { workerCode: 'WRK-005', name: 'Arvind Chauhan', mobile: '9825056793', address: 'Sachin, Surat', skillRole: 'helper', salaryType: 'monthly', monthlySalary: 14500, status: 'active' },
  ]);

  workerUser.workerRef = workers[0]._id;
  await workerUser.save();

  // 6. Embroidery Machines
  const machines = await Machine.insertMany([
    { machineName: 'Tajima 12-Head Pro', machineNumber: 'MC-001', machineType: 'multi_head', headCount: 12, numberOfNeedles: 9, dailyCapacityStitches: 350000, dailyCapacityPieces: 120, status: 'active', lastMaintenanceDate: new Date(Date.now() - 15 * 86400000), nextMaintenanceDate: new Date(Date.now() + 45 * 86400000) },
    { machineName: 'Barudan 15-Head Sequin', machineNumber: 'MC-002', machineType: 'sequin', headCount: 15, numberOfNeedles: 12, dailyCapacityStitches: 420000, dailyCapacityPieces: 150, status: 'active', lastMaintenanceDate: new Date(Date.now() - 25 * 86400000), nextMaintenanceDate: new Date(Date.now() + 35 * 86400000) },
    { machineName: 'SWF 12-Head Cording', machineNumber: 'MC-003', machineType: 'cording', headCount: 12, numberOfNeedles: 9, dailyCapacityStitches: 320000, dailyCapacityPieces: 100, status: 'active', lastMaintenanceDate: new Date(Date.now() - 40 * 86400000), nextMaintenanceDate: new Date(Date.now() + 20 * 86400000) },
    { machineName: 'Saurer Schiffli Alpha', machineNumber: 'MC-004', machineType: 'schiffli', headCount: 20, numberOfNeedles: 15, dailyCapacityStitches: 500000, dailyCapacityPieces: 180, status: 'maintenance', lastMaintenanceDate: new Date(), nextMaintenanceDate: new Date(Date.now() + 90 * 86400000) },
  ]);

  // 7. Designs
  const designs = await Design.insertMany([
    {
      designName: 'Royal Peacock Bridal Saree',
      designCode: 'DES-101',
      category: 'saree',
      stitchCount: 48500,
      fabricType: 'Georgette',
      estimatedThreadConsumption: 420,
      threadConsumptionUnit: 'meter',
      estimatedProductionTimeMinutes: 45,
      designRate: 320,
      hsnSacCode: '998821',
      defaultGstRate: 5,
      threadColors: [
        { colorName: 'Zari Gold', colorCode: 'ZG-01', hexCode: '#D4AF37', estimatedMeters: 180 },
        { colorName: 'Maroon Silk', colorCode: 'MS-14', hexCode: '#800020', estimatedMeters: 140 },
        { colorName: 'Emerald Green', colorCode: 'EG-09', hexCode: '#046307', estimatedMeters: 100 },
      ],
      description: 'Heavy bridal peacock pallu & border embroidery with metallic zari.',
    },
    {
      designName: 'Floral Sequin Kurti Panel',
      designCode: 'DES-102',
      category: 'kurti',
      stitchCount: 21000,
      fabricType: 'Rayon',
      estimatedThreadConsumption: 190,
      threadConsumptionUnit: 'meter',
      estimatedProductionTimeMinutes: 22,
      designRate: 145,
      hsnSacCode: '998821',
      defaultGstRate: 5,
      threadColors: [
        { colorName: 'Ivory White', colorCode: 'IW-02', hexCode: '#F8F6F0', estimatedMeters: 110 },
        { colorName: 'Rose Pink', colorCode: 'RP-08', hexCode: '#C25B7C', estimatedMeters: 80 },
      ],
      description: 'Delicate floral neck & sleeve embroidery with 3mm matte sequin.',
    },
    {
      designName: 'Heritage Zari Lehenga Butti',
      designCode: 'DES-103',
      category: 'lehenga',
      stitchCount: 72000,
      fabricType: 'Raw Silk',
      estimatedThreadConsumption: 680,
      threadConsumptionUnit: 'meter',
      estimatedProductionTimeMinutes: 65,
      designRate: 580,
      hsnSacCode: '998821',
      defaultGstRate: 12,
      threadColors: [
        { colorName: 'Antique Gold', colorCode: 'AG-05', hexCode: '#C5A059', estimatedMeters: 350 },
        { colorName: 'Crimson Red', colorCode: 'CR-12', hexCode: '#A31621', estimatedMeters: 330 },
      ],
      description: 'Full flare heritage kalidar lehenga embroidery.',
    },
    {
      designName: 'Lotus Organza Dupatta Border',
      designCode: 'DES-104',
      category: 'dupatta',
      stitchCount: 31500,
      fabricType: 'Organza',
      estimatedThreadConsumption: 260,
      threadConsumptionUnit: 'meter',
      estimatedProductionTimeMinutes: 30,
      designRate: 210,
      hsnSacCode: '998821',
      defaultGstRate: 5,
      threadColors: [
        { colorName: 'Silver Zari', colorCode: 'SZ-03', hexCode: '#C0C0C0', estimatedMeters: 160 },
        { colorName: 'Pastel Teal', colorCode: 'PT-07', hexCode: '#2A9D8F', estimatedMeters: 100 },
      ],
      description: 'Cutwork lotus border embroidery for festive organza dupattas.',
    },
  ]);

  // 8. Materials (Fabric/Kapad + Thread + Zari + Needle)
  const materials = await Material.create([
    { sku: 'FAB-GEO-01', category: 'fabric', name: 'Viscose Georgette 60gm', fabricType: 'Georgette', fabricQuality: 'Export Grade', color: 'Rani Pink', colorHex: '#D81B60', widthInches: 44, unit: 'meter', hsnCode: '5407', defaultGstRate: 5, openingStock: 600, purchasedQty: 800, issuedQty: 420, returnedQty: 20, usedQty: 390, wastageQty: 10, minimumStockAlert: 200, purchaseRate: 92 },
    { sku: 'FAB-SLK-02', category: 'fabric', name: 'Pure Raw Silk', fabricType: 'Raw Silk', fabricQuality: 'Heavy Premium', color: 'Crimson Red', colorHex: '#B71C1C', widthInches: 44, unit: 'meter', hsnCode: '5007', defaultGstRate: 5, openingStock: 250, purchasedQty: 300, issuedQty: 410, returnedQty: 10, usedQty: 388, wastageQty: 12, minimumStockAlert: 200, purchaseRate: 340 },
    { sku: 'FAB-ORG-03', category: 'fabric', name: 'Sheer Organza', fabricType: 'Organza', fabricQuality: 'A-Grade', color: 'Ivory Cream', colorHex: '#FFFDD0', widthInches: 44, unit: 'meter', hsnCode: '5407', defaultGstRate: 5, openingStock: 380, purchasedQty: 450, issuedQty: 220, returnedQty: 15, usedQty: 198, wastageQty: 7, minimumStockAlert: 150, purchaseRate: 115 },
    { sku: 'THR-GLD-01', category: 'thread', name: 'Viscose Embroidery Thread Gold', brand: 'Vardhman', color: 'Royal Gold', colorHex: '#D4AF37', unit: 'cone', hsnCode: '5401', defaultGstRate: 12, openingStock: 120, purchasedQty: 200, issuedQty: 110, returnedQty: 8, usedQty: 98, wastageQty: 4, minimumStockAlert: 80, purchaseRate: 135 },
    { sku: 'THR-MRN-02', category: 'thread', name: 'Rayon Thread Maroon', brand: 'Vardhman', color: 'Maroon', colorHex: '#800020', unit: 'cone', hsnCode: '5401', defaultGstRate: 12, openingStock: 90, purchasedQty: 140, issuedQty: 180, returnedQty: 5, usedQty: 168, wastageQty: 7, minimumStockAlert: 75, purchaseRate: 118 },
    { sku: 'ZAR-ANT-01', category: 'zari', name: 'Metallic Antique Zari Kasab', brand: 'Surat Zari', color: 'Antique Gold', colorHex: '#C5A059', unit: 'spool', hsnCode: '5605', defaultGstRate: 12, openingStock: 60, purchasedQty: 100, issuedQty: 75, returnedQty: 4, usedQty: 69, wastageQty: 2, minimumStockAlert: 40, purchaseRate: 260 },
    { sku: 'NDL-DBK-01', category: 'needle', name: 'Embroidery Needles DBxK5 #11', brand: 'Groz-Beckert', color: 'Steel', unit: 'box', hsnCode: '8452', defaultGstRate: 18, openingStock: 18, purchasedQty: 10, issuedQty: 22, returnedQty: 0, usedQty: 22, wastageQty: 0, minimumStockAlert: 10, purchaseRate: 480 },
  ]);

  // 9. Historical & Current Month Orders, Production, Purchases, Invoices & Expenses (6 months)
  const now = new Date();
  const monthsOffsets = [5, 4, 3, 2, 1, 0];

  let seq = 1;
  for (const offset of monthsOffsets) {
    const dt = new Date(now.getFullYear(), now.getMonth() - offset, 12);
    const fy = getFinancialYear(dt);
    const cust = customers[offset % customers.length];
    const des = designs[offset % designs.length];
    const fab = materials[offset % 3];
    const pieces = 180 + (5 - offset) * 45;
    const isCurrentMonth = offset === 0;
    const status = isCurrentMonth ? 'Processing' : offset === 1 ? 'Completed' : 'Delivered';

    const order = await Order.create({
      orderNumber: `ORD-${fy}-00${seq}`,
      customer: cust._id,
      orderDate: dt,
      deliveryDate: new Date(dt.getTime() + 14 * 86400000),
      design: des._id,
      fabricMaterial: fab._id,
      fabricDetails: `${fab.name} - ${fab.color}`,
      totalPieces: pieces,
      completedPieces: isCurrentMonth ? Math.floor(pieces * 0.65) : pieces,
      ratePerPiece: des.designRate,
      totalStitchCount: pieces * des.stitchCount,
      threadRequirement: pieces * des.estimatedThreadConsumption,
      threadUnit: des.threadConsumptionUnit,
      totalAmount: pieces * des.designRate,
      advancePayment: Math.round(pieces * des.designRate * 0.3),
      status,
      priority: isCurrentMonth ? 'high' : 'normal',
      isInvoiced: true,
      createdBy: managerUser._id,
    });

    // Production entry
    const goodQty = isCurrentMonth ? Math.floor(pieces * 0.65) : pieces;
    const rejected = Math.max(2, Math.floor(goodQty * 0.02));
    const prod = await Production.create({
      order: order._id,
      design: des._id,
      machine: machines[offset % 3]._id,
      worker: workers[offset % workers.length]._id,
      productionDate: new Date(dt.getTime() + 3 * 86400000),
      shift: 'day',
      startTime: '09:00',
      endTime: '18:00',
      durationMinutes: 540,
      piecesProduced: goodQty + rejected,
      rejectedPieces: rejected,
      totalStitchCount: goodQty * des.stitchCount,
      fabricUsed: round2(goodQty * 1.45),
      threadUsed: round2(goodQty * 0.38),
      wastageQty: round2(goodQty * 0.05 + (offset === 2 ? 9.5 : 0)),
      status: 'completed',
      createdBy: prodMgrUser._id,
    });

    // Consumption entry
    await MaterialConsumption.create({
      order: order._id,
      production: prod._id,
      material: fab._id,
      issuedDate: new Date(dt.getTime() + 2 * 86400000),
      quantityIssued: round2(goodQty * 1.55),
      actualQuantityUsed: round2(goodQty * 1.45),
      quantityReturned: round2(goodQty * 0.05),
      status: 'closed',
      createdBy: prodMgrUser._id,
    });

    // Purchase entry
    const sup = suppliers[offset % suppliers.length];
    const isInterstatePur = sup.stateCode !== company.stateCode;
    const purQty = 120 + (5 - offset) * 20;
    const pCalc = calculateLineGST({
      quantity: purQty,
      rate: fab.purchaseRate,
      discountPercent: 2,
      gstRate: fab.defaultGstRate,
      isInterstate: isInterstatePur,
    });
    const purchase = await Purchase.create({
      purchaseNumber: `PO-${fy}-00${seq}`,
      supplier: sup._id,
      supplierInvoiceNo: `SUP-${1000 + seq}`,
      purchaseDate: new Date(dt.getTime() - 2 * 86400000),
      isInterstate: isInterstatePur,
      items: [{
        material: fab._id,
        materialName: fab.name,
        hsnCode: fab.hsnCode,
        quantity: purQty,
        unit: fab.unit,
        rate: fab.purchaseRate,
        discountPercent: 2,
        discountAmount: pCalc.discountAmount,
        taxableAmount: pCalc.taxableAmount,
        gstRate: fab.defaultGstRate,
        cgst: pCalc.cgst,
        sgst: pCalc.sgst,
        igst: pCalc.igst,
        totalAmount: pCalc.finalAmount,
      }],
      subtotal: pCalc.gross,
      totalDiscount: pCalc.discountAmount,
      taxableValue: pCalc.taxableAmount,
      totalCgst: pCalc.cgst,
      totalSgst: pCalc.sgst,
      totalIgst: pCalc.igst,
      roundOff: round2(Math.round(pCalc.finalAmount) - pCalc.finalAmount),
      grandTotal: Math.round(pCalc.finalAmount),
      paidAmount: isCurrentMonth ? 0 : Math.round(pCalc.finalAmount),
      pendingAmount: isCurrentMonth ? Math.round(pCalc.finalAmount) : 0,
      paymentStatus: isCurrentMonth ? 'unpaid' : 'paid',
      createdBy: accountantUser._id,
    });

    // GST Invoice (respects same-state CGST+SGST vs interstate IGST!)
    const isInterstateInv = cust.stateCode !== company.stateCode;
    const iCalc = calculateLineGST({
      quantity: goodQty,
      rate: des.designRate,
      discountPercent: 0,
      gstRate: des.defaultGstRate,
      isInterstate: isInterstateInv,
    });
    const grandTotal = Math.round(iCalc.finalAmount);
    const paidAmount = isCurrentMonth ? Math.round(grandTotal * 0.35) : offset === 1 ? Math.round(grandTotal * 0.6) : grandTotal;
    const remainingBalance = Math.max(0, grandTotal - paidAmount);

    const inv = await Invoice.create({
      documentType: 'tax_invoice',
      invoiceNumber: `${company.invoicePrefix}/${fy}/00${seq}`,
      invoiceDate: new Date(dt.getTime() + 5 * 86400000),
      month: dt.getMonth() + 1,
      year: dt.getFullYear(),
      financialYear: fy,
      order: order._id,
      customer: cust._id,
      companySnapshot: {
        companyName: company.companyName,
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
        accountNumber: company.accountNumber,
        ifscCode: company.ifscCode,
      },
      customerSnapshot: {
        name: cust.name,
        gstin: cust.gstin,
        billingAddress: cust.billingAddress,
        shippingAddress: cust.shippingAddress,
        state: cust.state,
        stateCode: cust.stateCode,
        mobile: cust.mobile,
      },
      isInterstate: isInterstateInv,
      items: [{
        description: `Embroidery Job Work - ${des.designName} (${des.designCode})`,
        hsnSacCode: des.hsnSacCode,
        quantity: goodQty,
        unit: 'PCS',
        rate: des.designRate,
        discountPercent: 0,
        discountAmount: 0,
        taxableAmount: iCalc.taxableAmount,
        gstRate: des.defaultGstRate,
        cgst: iCalc.cgst,
        sgst: iCalc.sgst,
        igst: iCalc.igst,
        finalAmount: iCalc.finalAmount,
      }],
      subtotal: iCalc.gross,
      totalDiscount: 0,
      taxableValue: iCalc.taxableAmount,
      totalCgst: iCalc.cgst,
      totalSgst: iCalc.sgst,
      totalIgst: iCalc.igst,
      roundOff: round2(grandTotal - iCalc.finalAmount),
      grandTotal,
      amountInWords: numberToIndianWords(grandTotal),
      paidAmount,
      remainingBalance,
      status: remainingBalance === 0 ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid',
      auditHistory: [{ action: 'created', note: 'Seeded tax invoice', performedBy: accountantUser._id }],
      createdBy: accountantUser._id,
    });

    if (paidAmount > 0) {
      await Payment.create({
        paymentNumber: `PAY-${fy}-00${seq}`,
        partyType: 'customer',
        direction: 'in',
        paymentCategory: 'invoice_payment',
        customer: cust._id,
        invoice: inv._id,
        order: order._id,
        amount: paidAmount,
        paymentMode: offset % 2 === 0 ? 'bank_transfer' : 'upi',
        referenceNumber: `UTR2026${10000 + seq}`,
        paymentDate: new Date(dt.getTime() + 7 * 86400000),
        createdBy: accountantUser._id,
      });
    }

    // Operating Expenses (distinct from material purchases — zero double counting!)
    await Expense.insertMany([
      { category: 'electricity', title: 'DGVCL Factory Power Bill', amount: 18500 + (5 - offset) * 600, expenseDate: dt, paymentMode: 'bank_transfer', isCostOfMaterial: false, createdBy: accountantUser._id },
      { category: 'rent', title: 'GIDC Shed Monthly Rent', amount: 22000, expenseDate: dt, paymentMode: 'bank_transfer', isCostOfMaterial: false, createdBy: accountantUser._id },
      { category: 'transport', title: 'Tempo Freight & Dispatch', amount: 3400 + offset * 200, expenseDate: dt, paymentMode: 'cash', isCostOfMaterial: false, createdBy: accountantUser._id },
    ]);

    seq++;
  }

  // Add one extra pending order for current month
  await Order.create({
    orderNumber: `ORD-${getFinancialYear(now)}-007`,
    customer: customers[1]._id,
    orderDate: now,
    deliveryDate: new Date(now.getTime() - 2 * 86400000), // intentionally overdue for notification demo
    design: designs[2]._id,
    fabricMaterial: materials[1]._id,
    fabricDetails: 'Pure Raw Silk - Crimson Red',
    totalPieces: 90,
    completedPieces: 0,
    ratePerPiece: 580,
    totalStitchCount: 90 * 72000,
    threadRequirement: 90 * 680,
    totalAmount: 90 * 580,
    advancePayment: 10000,
    status: 'Pending',
    priority: 'urgent',
    createdBy: managerUser._id,
  });

  // Initialize atomic counters so future creations never collide
  const fyNow = getFinancialYear(now);
  await Counter.insertMany([
    { key: `invoice_${fyNow}`, seq: 6 },
    { key: `order_${fyNow}`, seq: 7 },
    { key: `purchase_${fyNow}`, seq: 6 },
    { key: `payment_${fyNow}`, seq: 6 },
  ]);

  console.log('[Seed] Done! Seeded realistic Indian embroidery & textile factory data.');
  console.log('-------------------------------------------------------------------');
  console.log('Demo Login Accounts (Password for all: Password@123)');
  console.log('  Admin / Owner      : admin@smarttextile.in');
  console.log('  Manager            : manager@smarttextile.in');
  console.log('  Accountant         : accountant@smarttextile.in');
  console.log('  Production Manager : production@smarttextile.in');
  console.log('  Worker             : worker@smarttextile.in');
  console.log('-------------------------------------------------------------------');

  await mongoose.disconnect();
};

seed().catch((err) => {
  console.error('[Seed] Failed:', err);
  process.exit(1);
});
