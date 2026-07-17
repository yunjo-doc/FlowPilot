import { logger } from './utils/logger.js';
import { getStoredState, setStoredState } from './utils/storage.js';

const STORAGE_KEY = 'flowpilot-state';
const DEFAULT_STATE = {
  enabled: true,
  detected: false,
  lastUrl: null,
  status: 'idle',
  lastMessage: null,
  lastUpdatedAt: null,
};

async function initializeState() {
  const storedState = await getStoredState(STORAGE_KEY, DEFAULT_STATE);
  const nextState = {
    ...DEFAULT_STATE,
    ...storedState,
    lastUpdatedAt: new Date().toISOString(),
  };

  await setStoredState(STORAGE_KEY, nextState);
  logger.info('FlowPilot background ready', nextState);
}

async function updateState(partialState, source = 'background') {
  const currentState = await getStoredState(STORAGE_KEY, DEFAULT_STATE);
  const nextState = {
    ...currentState,
    ...partialState,
    lastUpdatedAt: new Date().toISOString(),
    lastMessage: `${source}:${partialState.status ?? 'updated'}`,
  };

  await setStoredState(STORAGE_KEY, nextState);
  return nextState;
}

async function relayMessageToActiveTab(message) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    return { ok: false, message: 'No active tab available.' };
  }

  return chrome.tabs.sendMessage(tab.id, message);
}

chrome.runtime.onInstalled.addListener(() => {
  initializeState().catch((error) => logger.error('Failed to initialize state', error));
});

chrome.runtime.onStartup.addListener(() => {
  initializeState().catch((error) => logger.error('Failed to reinitialize state', error));
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      switch (message?.type) {
        case 'PING': {
          sendResponse({ ok: true, source: 'background', timestamp: Date.now() });
          break;
        }
        case 'GET_STATUS': {
          const state = await getStoredState(STORAGE_KEY, DEFAULT_STATE);
          sendResponse({ ok: true, state });
          break;
        }
        case 'CONTENT_READY': {
          const state = await updateState({
            detected: true,
            status: 'ready',
            lastUrl: message?.payload?.lastUrl ?? null,
            lastMessage: 'content-ready',
          }, 'content');
          sendResponse({ ok: true, state });
          break;
        }
        case 'FLOW_UI_DETECTED': {
          const state = await updateState({
            detected: true,
            status: 'ui-detected',
            lastUrl: message?.payload?.lastUrl ?? null,
            lastMessage: 'flow-ui-detected',
          }, 'content');
          sendResponse({ ok: true, state });
          break;
        }
        case 'PAGE_SIGNAL': {
          const state = await updateState({
            detected: true,
            status: 'observing',
            lastUrl: message?.payload?.url ?? null,
            lastMessage: 'page-signal',
          }, 'content');
          sendResponse({ ok: true, state });
          break;
        }
        case 'UPDATE_STATUS': {
          const state = await updateState({
            ...message?.payload,
            lastUrl: message?.payload?.lastUrl ?? null,
          }, 'popup');
          sendResponse({ ok: true, state });
          break;
        }
        case 'RUN_FLOW_TEST': {
          const result = await relayMessageToActiveTab(message);
          sendResponse(result);
          break;
        }
        case 'REQUEST_CAPTURE': {
          const result = await relayMessageToActiveTab({
            type: 'RUN_FLOW_TEST',
            payload: { enableAutomation: false },
          });
          sendResponse(result);
          break;
        }
        default: {
          sendResponse({ ok: false, message: 'Unsupported message.', received: message });
        }
      }
    } catch (error) {
      logger.error('Background message handler failed', error);
      sendResponse({ ok: false, message: error?.message ?? 'Unknown error' });
    }
  })();

  return true;
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete') {
    return;
  }

  if (!tab.url || !tab.url.startsWith('https://labs.google/fx/')) {
    return;
  }

  chrome.tabs.sendMessage(tabId, { type: 'PING' }).catch(() => {
    logger.debug('No content script listener available yet for tab', tabId);
  });
});

initializeState().catch((error) => logger.error('Failed to initialize FlowPilot state', error));
