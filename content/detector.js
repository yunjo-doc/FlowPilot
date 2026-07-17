import { logger } from '../utils/logger.js';

const currentWindow = typeof window !== 'undefined' ? window : globalThis;
const currentDocument = typeof document !== 'undefined' ? document : null;

function getCurrentUrl(defaultUrl = '') {
  if (typeof currentWindow?.location?.href === 'string' && currentWindow.location.href) {
    return currentWindow.location.href;
  }
  return defaultUrl;
}

function normalizeText(value = '') {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function isGoogleFlowUrl(url = getCurrentUrl()) {
  try {
    const parsed = new URL(url, getCurrentUrl());
    return parsed.hostname === 'labs.google' && parsed.pathname.startsWith('/fx/');
  } catch {
    return false;
  }
}

function extractProjectId(url = getCurrentUrl()) {
  try {
    const parsed = new URL(url, window.location.href);
    const candidates = [
      parsed.searchParams.get('projectId'),
      parsed.searchParams.get('project_id'),
      parsed.searchParams.get('id'),
    ];

    for (const candidate of candidates) {
      if (candidate) {
        return candidate;
      }
    }

    const pathMatch = parsed.pathname.match(/\/(?:project|projects)\/([^/?#]+)/i);
    if (pathMatch?.[1]) {
      return pathMatch[1];
    }
  } catch {
    // Ignore invalid URLs and fall back to DOM metadata.
  }

  if (!currentDocument) {
    return '';
  }

  const metaSelectors = [
    'meta[name="project-id"]',
    'meta[name="projectId"]',
    'meta[property="project-id"]',
    'meta[property="projectId"]',
    '[data-project-id]',
    '[data-projectId]',
  ];

  for (const selector of metaSelectors) {
    const element = currentDocument.querySelector(selector);
    const value = element?.getAttribute('content') ?? element?.getAttribute('data-project-id') ?? element?.getAttribute('data-projectId');
    if (value) {
      return value;
    }
  }

  return '';
}

function detectImageGeneratorInterface() {
  if (!currentDocument) {
    return false;
  }

  const selectors = [
    '[aria-label*="image" i]',
    '[placeholder*="image" i]',
    '[data-testid*="image" i]',
    '[title*="image" i]',
    '[aria-label*="generate" i]',
    '[placeholder*="prompt" i]',
    '[data-testid*="prompt" i]',
  ];

  const elements = Array.from(currentDocument.querySelectorAll(selectors.join(',')));
  const text = elements
    .map((element) => normalizeText(element.getAttribute('aria-label') ?? element.getAttribute('placeholder') ?? element.getAttribute('title') ?? element.textContent))
    .join(' ');

  const hasImageKeyword = /\bimage\b/i.test(text);
  const hasGenerationKeyword = /\b(generate|generator|prompt|model)\b/i.test(text);
  const hasPromptInput = !!currentDocument.querySelector('textarea, input[type="text"], input:not([type])');

  return (hasImageKeyword && hasGenerationKeyword) || (hasImageKeyword && hasPromptInput);
}

export function detectFlow() {
  const url = getCurrentUrl();
  const isFlow = isGoogleFlowUrl(url);
  const title = currentDocument
    ? normalizeText(currentDocument.title || currentDocument.querySelector('title')?.textContent || '')
    : '';

  const detection = {
    isFlow,
    projectId: isFlow ? extractProjectId(url) : '',
    url,
    title,
    hasImageGenerator: isFlow && detectImageGeneratorInterface(),
  };

  logger.info('Flow detection result', detection);
  return detection;
}

export function isFlowPilotPage(url = window.location.href) {
  return isGoogleFlowUrl(url);
}

export function detectPageContext() {
  if (!currentDocument) {
    return {
      url: getCurrentUrl(),
      title: '',
      heading: '',
      snippet: '',
      detectedAt: new Date().toISOString(),
    };
  }

  const heading = currentDocument.querySelector('h1, h2, [role="heading"]');
  const bodyText = currentDocument.body?.innerText?.slice(0, 220) ?? '';

  return {
    url: getCurrentUrl(),
    title: currentDocument.title,
    heading: heading?.textContent?.trim() ?? '',
    snippet: bodyText.replace(/\s+/g, ' ').trim(),
    detectedAt: new Date().toISOString(),
  };
}

export function announceDetection() {
  const detection = detectFlow();
  if (!detection.isFlow) {
    return null;
  }

  const context = detectPageContext();
  logger.info('Detected supported FlowPilot page', context);
  return context;
}
