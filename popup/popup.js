import { logger } from '../utils/logger.js';

const statusLabel = document.getElementById('statusLabel');
const urlLabel = document.getElementById('urlLabel');
const refreshButton = document.getElementById('refreshButton');
const captureButton = document.getElementById('captureButton');

async function updateStatusFromBackground() {
  try {
    const response = await chrome.runtime.sendMessage({ type: 'GET_STATUS' });
    if (!response?.ok) {
      throw new Error(response?.message ?? 'Unable to read status');
    }

    const state = response.state ?? {};
    statusLabel.textContent = `Status: ${state.status ?? 'idle'}`;
    urlLabel.textContent = `Page: ${state.lastUrl ?? 'not detected'}`;
  } catch (error) {
    logger.error('Popup status refresh failed', error);
    statusLabel.textContent = 'Status: unavailable';
    urlLabel.textContent = 'Page: unavailable';
  }
}

refreshButton?.addEventListener('click', () => {
  updateStatusFromBackground();
});

captureButton?.addEventListener('click', async () => {
  try {
    const response = await chrome.runtime.sendMessage({ type: 'REQUEST_CAPTURE' });
    if (!response?.ok) {
      throw new Error(response?.message ?? 'Capture request failed');
    }

    statusLabel.textContent = 'Status: ready';
    urlLabel.textContent = `Page: ${response.message ?? 'Automation deferred'}`;
  } catch (error) {
    logger.error('Capture request failed', error);
  }
});

updateStatusFromBackground();
