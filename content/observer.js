import { logger } from '../utils/logger.js';

const INITIAL_REGISTRY = {
  buttons: [],
  dialogs: [],
  forms: [],
  images: [],
  inputs: [],
  textareas: [],
};

let observer = null;
let registry = { ...INITIAL_REGISTRY };

function sanitizeElement(element) {
  if (!element || !(element instanceof Element)) {
    return null;
  }

  const tagName = element.tagName?.toLowerCase();
  const attributes = {
    id: element.id || '',
    className: element.className || '',
    ariaLabel: element.getAttribute('aria-label') || '',
    placeholder: element.getAttribute('placeholder') || '',
    type: element.getAttribute('type') || '',
  };

  return {
    tagName,
    text: element.textContent?.trim() || '',
    attributes,
  };
}

function collectInteractiveElements(root = document.body) {
  if (!root) {
    return { ...INITIAL_REGISTRY };
  }

  const nextRegistry = { ...INITIAL_REGISTRY };

  const buttons = Array.from(root.querySelectorAll('button, [role="button"]'));
  const dialogs = Array.from(root.querySelectorAll('dialog, [role="dialog"]'));
  const forms = Array.from(root.querySelectorAll('form'));
  const images = Array.from(root.querySelectorAll('img'));
  const inputs = Array.from(root.querySelectorAll('input'));
  const textareas = Array.from(root.querySelectorAll('textarea'));

  nextRegistry.buttons = buttons.map(sanitizeElement).filter(Boolean);
  nextRegistry.dialogs = dialogs.map(sanitizeElement).filter(Boolean);
  nextRegistry.forms = forms.map(sanitizeElement).filter(Boolean);
  nextRegistry.images = images.map(sanitizeElement).filter(Boolean);
  nextRegistry.inputs = inputs.map(sanitizeElement).filter(Boolean);
  nextRegistry.textareas = textareas.map(sanitizeElement).filter(Boolean);

  return nextRegistry;
}

function updateRegistry(root = document.body) {
  const nextRegistry = collectInteractiveElements(root);
  registry = nextRegistry;
  return registry;
}

function logRegistryChange(addedCount, changedType) {
  logger.info(`Observed ${changedType} change`, {
    addedCount,
    registrySnapshot: registry,
  });
}

export function startObserver(root = document.body) {
  if (observer) {
    return observer;
  }

  if (!root || typeof MutationObserver === 'undefined') {
    logger.warn('MutationObserver is unavailable in this environment');
    return null;
  }

  observer = new MutationObserver((mutations) => {
    if (!mutations?.length) {
      return;
    }

    const changedTypes = new Set();
    for (const mutation of mutations) {
      if (mutation.addedNodes?.length) {
        changedTypes.add('added-nodes');
      }
      if (mutation.type === 'attributes') {
        changedTypes.add('attributes');
      }
    }

    const previousRegistry = registry;
    const nextRegistry = updateRegistry(root);
    const diff = {
      buttons: nextRegistry.buttons.length - previousRegistry.buttons.length,
      dialogs: nextRegistry.dialogs.length - previousRegistry.dialogs.length,
      forms: nextRegistry.forms.length - previousRegistry.forms.length,
      images: nextRegistry.images.length - previousRegistry.images.length,
      inputs: nextRegistry.inputs.length - previousRegistry.inputs.length,
      textareas: nextRegistry.textareas.length - previousRegistry.textareas.length,
    };

    const totalAdded = Object.values(diff).reduce((sum, value) => sum + Math.max(value, 0), 0);
    if (totalAdded > 0) {
      logger.info('Observed UI change', {
        changes: [...changedTypes],
        diff,
        registry,
      });
    }
  });

  observer.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    characterData: false,
    attributeFilter: ['aria-label', 'class', 'placeholder', 'role', 'type', 'data-testid', 'data-state'],
  });

  updateRegistry(root);
  logger.info('Mutation observer started for Flow page');
  return observer;
}

export function stopObserver() {
  if (!observer) {
    return;
  }

  observer.disconnect();
  observer = null;
  logger.info('Mutation observer stopped');
}

export function getRegistry() {
  return { ...registry };
}
