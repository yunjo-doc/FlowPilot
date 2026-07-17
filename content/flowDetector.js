import { logger } from '../utils/logger.js';

const DETECTION_CONFIG = {
  promptInput: {
    keywords: ['prompt', 'describe', 'write', 'ask', 'idea', 'instruction'],
    expectedTags: ['textarea', 'input'],
    roles: ['textbox', 'combobox'],
    hints: ['placeholder', 'aria-label', 'role'],
  },
  generateButton: {
    keywords: ['generate', 'create', 'run', 'start', 'go', 'submit', 'continue'],
    expectedTags: ['button'],
    roles: ['button'],
    hints: ['aria-label', 'title', 'text'],
  },
  characterSelector: {
    keywords: ['character', 'avatar', 'persona', 'style', 'profile', 'face', 'cast', 'model'],
    expectedTags: ['button', 'div', 'section', 'fieldset', 'ul', 'li'],
    roles: ['button', 'group', 'radiogroup'],
    hints: ['aria-label', 'text', 'img'],
  },
  generationComplete: {
    keywords: ['complete', 'done', 'finished', 'generated', 'ready', 'success', 'created'],
    expectedTags: ['div', 'span', 'p', 'status', 'strong'],
    roles: ['status', 'alert'],
    hints: ['aria-live', 'role', 'text'],
  },
};

function normalizeText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function getTextContent(element) {
  if (!element) {
    return '';
  }
  return normalizeText(
    element.getAttribute?.('aria-label') ||
      element.getAttribute?.('title') ||
      element.getAttribute?.('placeholder') ||
      element.textContent ||
      element.innerText ||
      ''
  );
}

function getElementContext(element) {
  if (!element) {
    return '';
  }

  const tagName = String(element.tagName || '').toLowerCase();
  const role = normalizeText(element.getAttribute?.('role') || '').toLowerCase();
  const id = normalizeText(element.id || '').toLowerCase();
  const className = normalizeText(element.className || '').toLowerCase();
  const aria = normalizeText(element.getAttribute?.('aria-label') || '').toLowerCase();
  const placeholder = normalizeText(element.getAttribute?.('placeholder') || '').toLowerCase();
  const title = normalizeText(element.getAttribute?.('title') || '').toLowerCase();
  const text = normalizeText(element.textContent || element.innerText || '').toLowerCase();
  return [tagName, role, id, className, aria, placeholder, title, text].join(' ');
}

function hasAncestorText(element, keywords) {
  let current = element?.parentElement;
  let depth = 0;

  while (current && depth < 6) {
    const context = getElementContext(current).toLowerCase();
    if (keywords.some((keyword) => context.includes(keyword))) {
      return true;
    }
    current = current.parentElement;
    depth += 1;
  }

  return false;
}

function scoreElement(element, type) {
  if (!element) {
    return { score: 0, matchedKeywords: [], reason: 'no-element' };
  }

  const config = DETECTION_CONFIG[type];
  const context = getElementContext(element).toLowerCase();
  const text = getTextContent(element).toLowerCase();
  const tagName = String(element.tagName || '').toLowerCase();
  const role = normalizeText(element.getAttribute?.('role') || '').toLowerCase();
  const matchedKeywords = config.keywords.filter((keyword) => context.includes(keyword) || text.includes(keyword));

  let score = 0;
  const reasons = [];

  if (matchedKeywords.length) {
    score += matchedKeywords.length * 7;
    reasons.push(`keywords:${matchedKeywords.join(',')}`);
  }

  if (config.expectedTags.includes(tagName)) {
    score += 6;
    reasons.push(`tag:${tagName}`);
  }

  if (config.roles.includes(role)) {
    score += 6;
    reasons.push(`role:${role}`);
  }

  if (config.hints.includes('placeholder') && element.getAttribute?.('placeholder')) {
    score += 4;
    reasons.push('placeholder');
  }

  if (config.hints.includes('aria-label') && element.getAttribute?.('aria-label')) {
    score += 4;
    reasons.push('aria-label');
  }

  if (config.hints.includes('title') && element.getAttribute?.('title')) {
    score += 2;
    reasons.push('title');
  }

  if (type === 'promptInput') {
    if (['textarea', 'input'].includes(tagName) || role === 'textbox') {
      score += 8;
      reasons.push('prompt-structure');
    }
    if (element.closest?.('form, section, div')) {
      score += 2;
      reasons.push('contained-in-form-like-container');
    }
  }

  if (type === 'generateButton') {
    if (tagName === 'button' || role === 'button') {
      score += 8;
      reasons.push('button-structure');
    }
    if (element.closest?.('form, section')) {
      score += 2;
      reasons.push('contained-in-action-container');
    }
  }

  if (type === 'characterSelector') {
    const hasInteractiveChild = !!element.querySelector?.('img, button, svg, canvas');
    if (hasInteractiveChild) {
      score += 5;
      reasons.push('contains-media-or-button');
    }
    if (hasAncestorText(element, config.keywords)) {
      score += 4;
      reasons.push('ancestor-hint');
    }
  }

  if (type === 'generationComplete') {
    if (role === 'status' || role === 'alert' || element.getAttribute?.('aria-live')) {
      score += 9;
      reasons.push('status-role');
    }
    if (hasAncestorText(element, config.keywords)) {
      score += 3;
      reasons.push('ancestor-status-hint');
    }
  }

  return {
    score,
    matchedKeywords,
    reason: reasons.join(' | ') || 'fallback',
  };
}

function collectCandidates(root) {
  if (!root || typeof root.querySelectorAll !== 'function') {
    return [];
  }

  const allElements = Array.from(root.querySelectorAll('*'));
  if (root.nodeType === 1) {
    allElements.unshift(root);
  }

  return allElements.filter(Boolean);
}

function pickBestCandidate(root, type) {
  const candidates = collectCandidates(root);
  let bestCandidate = null;
  let bestScore = -Infinity;
  let bestMeta = null;

  for (const element of candidates) {
    const meta = scoreElement(element, type);
    if (meta.score > bestScore) {
      bestCandidate = element;
      bestScore = meta.score;
      bestMeta = meta;
    }
  }

  if (!bestCandidate || bestScore <= 0) {
    return null;
  }

  return {
    element: bestCandidate,
    score: bestScore,
    matchedKeywords: bestMeta?.matchedKeywords || [],
    reason: bestMeta?.reason || '',
  };
}

export function detectFlowUI(root = document) {
  const result = {
    promptInput: pickBestCandidate(root, 'promptInput'),
    generateButton: pickBestCandidate(root, 'generateButton'),
    characterSelector: pickBestCandidate(root, 'characterSelector'),
    generationComplete: pickBestCandidate(root, 'generationComplete'),
  };

  logger.info('Flow UI detection complete', result);
  return result;
}
