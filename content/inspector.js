import { logger } from '../utils/logger.js';

const TARGET_SELECTORS = [
  'button',
  'input',
  'textarea',
  'dialog',
  'form',
  'img',
  'canvas',
  'svg',
];

function normalizeText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function serializeDataset(element) {
  const dataset = {};
  for (const [key, value] of Object.entries(element?.dataset || {})) {
    dataset[key] = value;
  }
  return dataset;
}

function getBoundingRect(element) {
  if (!element || typeof element.getBoundingClientRect !== 'function') {
    return null;
  }

  const rect = element.getBoundingClientRect();
  return {
    x: Number(rect.x || 0),
    y: Number(rect.y || 0),
    width: Number(rect.width || 0),
    height: Number(rect.height || 0),
    top: Number(rect.top || 0),
    left: Number(rect.left || 0),
    bottom: Number(rect.bottom || 0),
    right: Number(rect.right || 0),
  };
}

function getVisibility(element) {
  if (!element || typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return {
      visible: true,
      display: 'unknown',
      visibility: 'unknown',
    };
  }

  const style = window.getComputedStyle(element);
  const rect = getBoundingRect(element);
  const visible = style.display !== 'none' && style.visibility !== 'hidden' && (!rect || (rect.width > 0 && rect.height > 0));

  return {
    visible,
    display: style.display,
    visibility: style.visibility,
  };
}

function buildElementSnapshot(element) {
  return {
    tagName: element.tagName?.toLowerCase() || '',
    innerText: normalizeText(element.innerText || element.textContent || ''),
    ariaLabel: normalizeText(element.getAttribute('aria-label') || ''),
    role: normalizeText(element.getAttribute('role') || ''),
    id: element.id || '',
    className: normalizeText(element.className || ''),
    placeholder: normalizeText(element.getAttribute('placeholder') || ''),
    dataset: serializeDataset(element),
    visibility: getVisibility(element),
    boundingClientRect: getBoundingRect(element),
  };
}

function collectElements(root = document) {
  if (!root || typeof root.querySelectorAll !== 'function') {
    return {
      buttons: [],
      inputs: [],
      textareas: [],
      dialogs: [],
      forms: [],
      images: [],
      canvas: [],
      svg: [],
    };
  }

  const snapshot = {
    buttons: [],
    inputs: [],
    textareas: [],
    dialogs: [],
    forms: [],
    images: [],
    canvas: [],
    svg: [],
  };

  const elements = root.querySelectorAll(TARGET_SELECTORS.join(','));
  elements.forEach((element) => {
    const item = buildElementSnapshot(element);
    const tagName = item.tagName;

    if (tagName === 'button') {
      snapshot.buttons.push(item);
    } else if (tagName === 'input') {
      snapshot.inputs.push(item);
    } else if (tagName === 'textarea') {
      snapshot.textareas.push(item);
    } else if (tagName === 'dialog') {
      snapshot.dialogs.push(item);
    } else if (tagName === 'form') {
      snapshot.forms.push(item);
    } else if (tagName === 'img') {
      snapshot.images.push(item);
    } else if (tagName === 'canvas') {
      snapshot.canvas.push(item);
    } else if (tagName === 'svg') {
      snapshot.svg.push(item);
    }
  });

  return snapshot;
}

export function inspectFlow(root = document) {
  const snapshot = collectElements(root);

  if (typeof console !== 'undefined') {
    console.log('Flow snapshot', snapshot);

    if (typeof console.table === 'function') {
      const tableRows = [
        ...snapshot.buttons.map((item) => ({ type: 'button', ...item })),
        ...snapshot.inputs.map((item) => ({ type: 'input', ...item })),
        ...snapshot.textareas.map((item) => ({ type: 'textarea', ...item })),
        ...snapshot.dialogs.map((item) => ({ type: 'dialog', ...item })),
        ...snapshot.forms.map((item) => ({ type: 'form', ...item })),
        ...snapshot.images.map((item) => ({ type: 'img', ...item })),
        ...snapshot.canvas.map((item) => ({ type: 'canvas', ...item })),
        ...snapshot.svg.map((item) => ({ type: 'svg', ...item })),
      ];

      console.table(tableRows);
    }
  }

  logger.info('Flow inspection complete', snapshot);
  return snapshot;
}
