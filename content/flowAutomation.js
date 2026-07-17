import { logger } from '../utils/logger.js';
import { detectFlowUI } from './flowDetector.js';

function normalizeText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function fireReactInputEvent(element, value) {
  if (!element || typeof element.dispatchEvent !== 'function') {
    return;
  }

  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement?.prototype, 'value')?.set
    || Object.getOwnPropertyDescriptor(window.HTMLInputElement?.prototype, 'value')?.set;

  if (nativeInputValueSetter) {
    nativeInputValueSetter.call(element, value);
  } else {
    element.value = value;
  }

  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));

  if (typeof element.oninput === 'function') {
    element.oninput({ target: element, bubbles: true });
  }
}

function clickElement(element) {
  if (!element || typeof element.dispatchEvent !== 'function') {
    return false;
  }

  element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  return true;
}

function getElementText(element) {
  return normalizeText(element?.textContent || element?.innerText || element?.getAttribute?.('aria-label') || '');
}

function findImageUrlFromElement(element) {
  if (!element) {
    return null;
  }

  const src = element.getAttribute?.('src') || element.getAttribute?.('data-src') || '';
  if (src) {
    return src;
  }

  const img = element.querySelector?.('img, source');
  if (img) {
    return img.getAttribute?.('src') || img.getAttribute?.('data-src') || null;
  }

  return null;
}

function waitForCondition(predicate, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now();
    const tick = () => {
      if (predicate()) {
        resolve(true);
        return;
      }
      if (Date.now() - startedAt > timeoutMs) {
        reject(new Error('Timed out waiting for condition'));
        return;
      }
      window.requestAnimationFrame(tick);
    };
    tick();
  });
}

function observeUntilCondition(predicate, timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now();
    const observer = new MutationObserver(() => {
      if (predicate()) {
        observer.disconnect();
        resolve(true);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: false,
      attributeFilter: ['src', 'aria-label', 'class', 'role', 'data-state'],
    });

    window.setTimeout(() => {
      observer.disconnect();
      if (predicate()) {
        resolve(true);
      } else {
        reject(new Error('Timed out waiting for generation completion'));
      }
    }, timeoutMs);
  });
}

export async function runFlowAutomation({
  prompt = '',
  enableAutomation = false,
} = {}) {
  if (!enableAutomation) {
    logger.info('Automation disabled; skipping Flow automation');
    return {
      ok: false,
      reason: 'automation-disabled',
      imageUrl: null,
    };
  }

  const detection = detectFlowUI(document);
  logger.info('Flow automation detection result', detection);

  const promptInput = detection?.promptInput?.element;
  const generateButton = detection?.generateButton?.element;

  if (!promptInput || !generateButton) {
    return {
      ok: false,
      reason: 'missing-ui-elements',
      imageUrl: null,
      detection,
    };
  }

  try {
    fireReactInputEvent(promptInput, prompt);
    logger.info('Prompt entered', { prompt });

    clickElement(generateButton);
    logger.info('Generate button clicked');

    await observeUntilCondition(() => {
      const completeState = getElementText(document.body).toLowerCase();
      return /complete|done|finished|ready|generated|success/i.test(completeState);
    }, 20000);

    await waitForCondition(() => {
      const imageCandidates = Array.from(document.querySelectorAll('img, canvas, [role="img"]'));
      return imageCandidates.some((candidate) => Boolean(findImageUrlFromElement(candidate)));
    }, 20000);

    const imageCandidates = Array.from(document.querySelectorAll('img, canvas, [role="img"]'));
    const firstImage = imageCandidates.find((candidate) => Boolean(findImageUrlFromElement(candidate)));

    return {
      ok: true,
      imageUrl: findImageUrlFromElement(firstImage),
      detection,
    };
  } catch (error) {
    logger.error('Flow automation failed', error);
    return {
      ok: false,
      reason: error?.message || 'automation-failed',
      imageUrl: null,
      detection,
    };
  }
}
