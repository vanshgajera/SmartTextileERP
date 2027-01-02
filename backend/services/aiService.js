const axios = require('axios');

function getAIClient() {
  return axios.create({
    baseURL: process.env.PYTHON_AI_URL || 'http://127.0.0.1:8000',
    timeout: 15000,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function checkAIHealth() {
  try {
    const { data } = await getAIClient().get('/health', { timeout: 3000 });
    return { online: true, ...data };
  } catch (err) {
    return { online: false, status: 'offline', message: err.message };
  }
}

async function callAIService(endpoint, payload = {}) {
  try {
    const { data } = await getAIClient().post(endpoint, payload);
    return { success: true, data };
  } catch (err) {
    const error = new Error(err.response?.data?.detail || 'Python AI service is unavailable.');
    error.statusCode = err.response?.status || 503;
    throw error;
  }
}

module.exports = { checkAIHealth, callAIService };
