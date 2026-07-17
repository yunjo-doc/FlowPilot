import { logger } from '../utils/logger.js';
import { announceDetection, detectFlow, isFlowPilotPage } from './detector.js';
import { detectFlowUI } from './flowDetector.js';
import { observePageChanges } from './observer.js';
import { generateWorkflowPlan } from './generator.js';
import { runFlowAutomation } from './flowAutomation.js';

let observer = null;
let initialized = false;

function notifyBackground(type, payload = {}) {
  return chrome.runtime.sendMessage({ type, payload });
}

async function initializeContentScript() {
  if (initialized) {
    return;
  }

  initialized = true;

  const detection = detectFlow();
  logger.info('Flow detection summary', detection);

  if (!detection.isFlow) {
    return;
  }

  const flowUi = detectFlowUI(document);
  logger.info('Flow UI detection summary', flowUi);

  const context = announceDetection();
  if (!context) {
    return;
  }

  const workflowPlan = generateWorkflowPlan({ ...context, ...detection, ui: flowUi });
  logger.info('Prepared workflow plan', workflowPlan);

  observer = observePageChanges((event) => {
    logger.debug('Page changed', event.type);
    notifyBackground('PAGE_SIGNAL', { url: window.location.href, event }).catch((error) => {
      logger.error('Failed to notify background of page signal', error);
    });
  });

  await notifyBackground('CONTENT_READY', {
    lastUrl: window.location.href,
    workflowPlan,
    flowUi,
  });

  await notifyBackground('FLOW_UI_DETECTED', {
    lastUrl: window.location.href,
    flowUi,
  });
}

window.addEventListener('beforeunload', () => {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      switch (message?.type) {
        case 'PING': {
          sendResponse({ ok: true, page: window.location.href, detected: isFlowPilotPage() });
          break;
        }
        case 'RUN_FLOW_TEST': {
          const result = await runFlowAutomation({
            prompt: message?.payload?.prompt ?? '',
            enableAutomation: Boolean(message?.payload?.enableAutomation),
          });
          sendResponse({ ok: true, result });
          break;
        }
        case 'GET_FLOW_STATE': {
          const flowUi = detectFlowUI(document);
          sendResponse({ ok: true, flowUi });
          break;
        }
        default: {
          sendResponse({ ok: false, message: 'Unsupported message.', received: message });
        }
      }
    } catch (error) {
      logger.error('Content script message handler failed', error);
      sendResponse({ ok: false, message: error?.message ?? 'Unknown error' });
    }
  })();

  return true;
});

if (document.readyState === 'complete' || document.readyState === 'interactive') {
  initializeContentScript().catch((error) => {
    logger.error('Failed to initialize content script', error);
  });
} else {
  window.addEventListener('load', () => {
    initializeContentScript().catch((error) => {
      logger.error('Failed to initialize content script', error);
    });
  });
}
