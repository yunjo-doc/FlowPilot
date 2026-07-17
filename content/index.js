import { logger } from '../utils/logger.js';
import { announceDetection, detectFlow, isFlowPilotPage } from './detector.js';
import { observePageChanges } from './observer.js';
import { generateWorkflowPlan } from './generator.js';

let observer = null;

function notifyBackground(type, payload = {}) {
  return chrome.runtime.sendMessage({ type, payload });
}

function initializeContentScript() {
  const detection = detectFlow();
  logger.info('Flow detection summary', detection);

  if (!detection.isFlow) {
    return;
  }

  const context = announceDetection();
  if (!context) {
    return;
  }

  const workflowPlan = generateWorkflowPlan({ ...context, ...detection });
  logger.info('Prepared workflow plan', workflowPlan);

  observer = observePageChanges((event) => {
    logger.debug('Page changed', event.type);
    notifyBackground('PAGE_SIGNAL', { url: window.location.href, event });
  });

  notifyBackground('CONTENT_READY', {
    lastUrl: window.location.href,
    workflowPlan,
  });
}

window.addEventListener('load', initializeContentScript);
window.addEventListener('beforeunload', () => {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'PING') {
    sendResponse({ ok: true, page: window.location.href, detected: isFlowPilotPage() });
    return true;
  }

  return false;
});

initializeContentScript();
