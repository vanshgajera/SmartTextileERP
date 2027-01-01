const mongoose = require('mongoose');

const threadColorSchema = new mongoose.Schema(
  {
    colorName: { type: String, required: true, trim: true },
    colorCode: { type: String, trim: true, default: '' },
    hexCode: { type: String, trim: true, default: '#000000' },
    estimatedMeters: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const designSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true, uppercase: true, trim: true },
    designName: { type: String, required: [true, 'Design name is required'], trim: true },
    designCode: { type: String, required: [true, 'Design code is required'], trim: true, uppercase: true },
    designImage: { type: String, default: '' },
    category: {
      type: String,
      enum: ['saree', 'lehenga', 'kurti', 'dupatta', 'blouse', 'suit', 'border', 'logo', 'other'],
      default: 'saree',
    },
    stitchCount: { type: Number, required: [true, 'Stitch count is required'], min: 1 },
    threadColors: [threadColorSchema],
    fabricType: { type: String, trim: true, default: 'Georgette' },
    estimatedThreadConsumption: { type: Number, default: 0, min: 0 }, // grams or cones per piece
    threadConsumptionUnit: { type: String, enum: ['meter', 'gram', 'cone'], default: 'meter' },
    estimatedProductionTimeMinutes: { type: Number, default: 30, min: 1 },
    designRate: { type: Number, required: true, min: 0 }, // default job-work rate per piece
    hsnSacCode: { type: String, trim: true, default: '998821' }, // Embroidery job work SAC
    defaultGstRate: { type: Number, default: 5, min: 0, max: 28 },
    description: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

designSchema.index({ tenantId: 1, designCode: 1 }, { unique: true });
designSchema.index({ designName: 'text', designCode: 'text', category: 'text' });

module.exports = mongoose.model('Design', designSchema);
