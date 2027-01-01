/**
 * One-time safe migration script:
 * - Stamps tenantId: 'FCT-1001' onto all existing documents missing tenantId
 * - Drops old global unique indexes so Mongoose creates tenant-scoped compound unique indexes
 * - Sets Counter 'tenant_id' = 1 so the next registered owner gets FCT-1002
 */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Counter = require('../models/Counter');

const COLLECTIONS = [
  'companies', 'users', 'customers', 'suppliers', 'workers', 'machines',
  'designs', 'materials', 'inventorytransactions', 'purchases', 'orders',
  'productions', 'materialconsumptions', 'invoices', 'payments', 'expenses',
  'attendances', 'predictions', 'auditlogs',
];

const OLD_UNIQUE_INDEXES = [
  ['workers', 'workerCode_1'],
  ['machines', 'machineNumber_1'],
  ['designs', 'designCode_1'],
  ['materials', 'sku_1'],
  ['purchases', 'purchaseNumber_1'],
  ['orders', 'orderNumber_1'],
  ['invoices', 'invoiceNumber_1'],
  ['payments', 'paymentNumber_1'],
];

const run = async () => {
  await connectDB();
  const db = mongoose.connection.db;

  for (const col of COLLECTIONS) {
    const res = await db.collection(col).updateMany(
      { $or: [{ tenantId: { $exists: false } }, { tenantId: '' }, { tenantId: null }] },
      { $set: { tenantId: 'FCT-1001' } }
    );
    if (res.modifiedCount > 0) {
      console.log(`[Migrate] ${col}: stamped ${res.modifiedCount} doc(s) with FCT-1001`);
    }
  }

  for (const [col, idx] of OLD_UNIQUE_INDEXES) {
    try {
      await db.collection(col).dropIndex(idx);
      console.log(`[Migrate] Dropped old global index ${col}.${idx}`);
    } catch {
      // ignore if already dropped
    }
  }

  await Counter.findOneAndUpdate(
    { key: 'tenant_id' },
    { $max: { seq: 1 } },
    { upsert: true, new: true }
  );
  console.log('[Migrate] Counter tenant_id ensured >= 1 (next signup => FCT-1002)');

  await mongoose.disconnect();
};

run().catch((err) => {
  console.error('[Migrate] Error:', err);
  process.exit(1);
});
