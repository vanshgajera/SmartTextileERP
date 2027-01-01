const axios = require('axios');
const { Prediction } = require('../models');

const getAI = () =>
  axios.create({ baseURL: process.env.PYTHON_AI_URL || 'http://127.0.0.1:8000', timeout: 25000 });

exports.getReadiness = async (req, res, next) => {
  try {
    const { data } = await getAI().get('/api/ai/readiness', { params: { tenant_id: req.user.tenantId } });
    res.json({ success: true, data });
  } catch (err) {
    res.status(503).json({ success: false, message: 'Python AI service is currently offline.' });
  }
};

exports.runPredictions = async (req, res, next) => {
  try {
    const { data } = await getAI().get('/api/ai/run-all', { params: { tenant_id: req.user.tenantId } });
    const saved = [];
    for (const item of data.results || []) {
      const doc = await Prediction.create({
        tenantId: req.user.tenantId,
        predictionType: item.type,
        status: item.status,
        modelUsed: item.model_used || 'none',
        dataPointsUsed: item.data_points_used || 0,
        summary: item.summary || '',
        explanation: item.explanation || '',
        metrics: item.metrics || {},
        forecastData: item.forecast || [],
        anomalies: item.anomalies || [],
        generatedBy: req.user._id,
      });
      saved.push(doc);
    }
    res.json({ success: true, data: data.results, savedCount: saved.length });
  } catch (err) {
    res.status(503).json({ success: false, message: 'Python AI service failed or is offline.' });
  }
};

exports.getHistory = async (req, res, next) => {
  try {
    const data = await Prediction.find({ tenantId: req.user.tenantId }).sort({ createdAt: -1 }).limit(35).lean();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};
