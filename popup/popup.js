import { logger } from '../utils/logger.js';

const statusLabel = document.getElementById('statusLabel');
const urlLabel = document.getElementById('urlLabel');
const refreshButton = document.getElementById('refreshButton');
const testButton = document.getElementById('testButton');
const automationToggle = document.getElementById('automationToggle');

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

testButton?.addEventListener('click', async () => {
  try {
    statusLabel.textContent = 'Status: running';
    const response = await chrome.runtime.sendMessage({
      type: 'RUN_FLOW_TEST',
      payload: {
        prompt: 'Generate a sample image from this flow.',
        enableAutomation: Boolean(automationToggle?.checked),
      },
    });

    if (!response?.ok) {
      throw new Error(response?.message ?? 'Test request failed');
    }

    const result = response.result ?? {};
    if (result.ok) {
      statusLabel.textContent = 'Status: completed';
      urlLabel.textContent = result.imageUrl ? `Image: ${result.imageUrl}` : 'Image: no image returned';
    } else {
      statusLabel.textContent = `Status: ${result.reason ?? 'failed'}`;
      urlLabel.textContent = `Page: ${result.reason ?? 'no result'}`;
    }
  } catch (error) {
    logger.error('Flow test failed', error);
    statusLabel.textContent = 'Status: error';
    urlLabel.textContent = 'Page: unable to run test';
  }
});

updateStatusFromBackground();
