const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const connectDB = require('./config/db');
const { getRedisClient } = require('./config/redis');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
// Trust Vercel / Nginx reverse-proxy headers so express-rate-limit never throws ValidationError
app.set('trust proxy', 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin: process.env.VERCEL
      ? true
      : process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(',')
      : ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  })
);

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again shortly.' },
});
app.use('/api', apiLimiter);

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
if (process.env.NODE_ENV !== 'test' && !process.env.VERCEL) app.use(morgan('dev'));

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Ensure MongoDB is connected on every serverless invocation (instant cached no-op once connected)
if (process.env.VERCEL) {
  app.use(async (req, res, next) => {
    try {
      await connectDB();
      next();
    } catch (err) {
      next(err);
    }
  });
}

app.get('/', (req, res) => {
  res.json({
    success: true,
    name: 'Smart Embroidery & Textile Management System API',
    version: '2.0.0',
    modules: 'All 17 ERP Modules Active',
    health: '/api/system/health',
  });
});

// Mount ALL ERP API routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/company', require('./routes/companyRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));
app.use('/api/system', require('./routes/systemRoutes'));
app.use('/api/customers', require('./routes/customerRoutes'));
app.use('/api/suppliers', require('./routes/supplierRoutes'));
app.use('/api/workers', require('./routes/workerRoutes'));
app.use('/api/machines', require('./routes/machineRoutes'));
app.use('/api/designs', require('./routes/designRoutes'));
app.use('/api/materials', require('./routes/materialRoutes'));
app.use('/api/purchases', require('./routes/purchaseRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/production', require('./routes/productionRoutes'));
app.use('/api/consumption', require('./routes/consumptionRoutes'));
app.use('/api/invoices', require('./routes/invoiceRoutes'));
app.use('/api/payments', require('./routes/paymentRoutes'));
app.use('/api/expenses', require('./routes/expenseRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));
app.use('/api/ai', require('./routes/aiRoutes'));

app.use(notFound);
app.use(errorHandler);

const PORT = Number(process.env.PORT) || 5000;

const startServer = async () => {
  await connectDB();
  getRedisClient(); // connects asynchronously with graceful fallback
  app.listen(PORT, () => {
    console.log(`[Server] Smart Textile ERP API running on http://localhost:${PORT}`);
    console.log(`[Server] Python AI service expected at ${process.env.PYTHON_AI_URL || 'http://127.0.0.1:8000'}`);
  });
};

if (!process.env.VERCEL) {
  startServer();
}

module.exports = app;
