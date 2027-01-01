const mongoose = require('mongoose');

const predictionSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true, uppercase: true, trim: true },
    predictionType: {
      type: String,
      required: true,
      enum: [
        'fabric_demand',
        'thread_consumption',
        'monthly_production',
        'wastage_analysis',
        'unusual_wastage',
        'stock_shortage',
        'order_completion_time',
      ],
    },
    status: {
      type: String,
      enum: ['ok', 'insufficient_data', 'error'],
      required: true,
      default: 'ok',
    },
    modelUsed: { type: String, default: 'none' },
    dataPointsUsed: { type: Number, default: 0 },
    confidenceScore: { type: Number, default: null },
    summary: { type: String, default: '' },
    explanation: { type: String, default: '' },
    metrics: { type: mongoose.Schema.Types.Mixed, default: {} },
    forecastData: { type: mongoose.Schema.Types.Mixed, default: [] },
    anomalies: { type: mongoose.Schema.Types.Mixed, default: [] },
    parameters: { type: mongoose.Schema.Types.Mixed, default: {} },
    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

predictionSchema.index({ predictionType: 1, createdAt: -1 });

module.exports = mongoose.model('Prediction', predictionSchema);
