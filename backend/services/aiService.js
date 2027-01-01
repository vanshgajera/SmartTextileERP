const axios = require('axios');

const getAIClient = () =>
  axios.create({
    baseURL: process.env.PYTHON_AI_URL || 'http://127.0.0.1:8000',
    timeout: 15000,
    headers: { 'Content-Type': 'application/json' },
  });

const checkAIHealth = async () => {
  try {
    const { data } = await getAIClient().get('/health', { timeout: 3000 });
    return { online: true, ...data };
  } catch (err) {
    return { online: false, status: 'offline', message: err.message };
  }
};

const callAIService = async (endpoint, payload = {}) => {
  try {
    const { data } = await getAIClient().post(endpoint, payload);
    return { success: true, data };
  } catch (err) {
    const status = err.response?.status || 503;
    const message = err.response?.data?.detail || 'Python AI/ML service is currently unavailable.';
    const error = new Error(message);
    error.statusCode = status;
    throw error;
  }
};

module.exports = { checkAIHealth, callAIService };
