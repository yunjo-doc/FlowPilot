import { logger } from '../utils/logger.js';

const INTERACTIVE_SELECTORS = [
  'button',
  'div[role="button"]',
  'input',
  'textarea',
  'select',
  'dialog',
  'img',
  'canvas',
  'svg',
  'form',
];

function normalizeText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function serializeDataset(element) {
  const dataset = {};
  for (const [key, value] of Object.entries(element.dataset || {})) {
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

function collectElementMetadata(element) {
  const tagName = element.tagName?.toLowerCase() || '';
  const text = normalizeText(element.textContent || '');
  const ariaLabel = normalizeText(element.getAttribute('aria-label') || '');
  const role = normalizeText(element.getAttribute('role') || '');
  const className = normalizeText(element.className || '');
  const dataset = serializeDataset(element);
  const boundingClientRect = getBoundingRect(element);
  const visibility = getVisibility(element);

  return {
    id: element.id || '',
    tagName,
    text,
    ariaLabel,
    role,
    className,
    dataset,
    boundingClientRect,
    visibility,
  };
}

export function scanDOM(root = document) {
  if (!root || typeof root.querySelectorAll !== 'function') {
    logger.warn('scanDOM received an invalid root');
    return {
      buttons: [],
      divButton: [],
      input: [],
      textarea: [],
      select: [],
      dialog: [],
      img: [],
      canvas: [],
      svg: [],
      form: [],
    };
  }

  const result = {
    buttons: [],
    divButton: [],
    input: [],
    textarea: [],
    select: [],
    dialog: [],
    img: [],
    canvas: [],
    svg: [],
    form: [],
  };

  const allElements = root.querySelectorAll(INTERACTIVE_SELECTORS.join(','));
  allElements.forEach((element) => {
    const metadata = collectElementMetadata(element);
    const tagName = metadata.tagName;
    if (tagName === 'button') {
      result.buttons.push(metadata);
    } else if (tagName === 'div' && metadata.role === 'button') {
      result.divButton.push(metadata);
    } else if (tagName === 'input') {
      result.input.push(metadata);
    } else if (tagName === 'textarea') {
      result.textarea.push(metadata);
    } else if (tagName === 'select') {
      result.select.push(metadata);
    } else if (tagName === 'dialog') {
      result.dialog.push(metadata);
    } else if (tagName === 'img') {
      result.img.push(metadata);
    } else if (tagName === 'canvas') {
      result.canvas.push(metadata);
    } else if (tagName === 'svg') {
      result.svg.push(metadata);
    } else if (tagName === 'form') {
      result.form.push(metadata);
    }
  });

  logger.info('DOM scan complete', { total: allElements.length, result });
  return result;
}
