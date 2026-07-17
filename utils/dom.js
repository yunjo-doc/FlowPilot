export function isElementVisible(element) {
  if (!element || !(element instanceof HTMLElement)) {
    return false;
  }

  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);

  return (
    style.display !== 'none' &&
    style.visibility !== 'hidden' &&
    rect.width > 0 &&
    rect.height > 0
  );
}

export function getTextContent(node) {
  if (!node) {
    return '';
  }

  if (typeof node.textContent === 'string') {
    return node.textContent.replace(/\s+/g, ' ').trim();
  }

  return '';
}

export function waitForElement(selector, root = document, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();

    const tryFind = () => {
      const element = root.querySelector(selector);

      if (element) {
        resolve(element);
        return;
      }

      if (Date.now() - start > timeout) {
        reject(new Error(`Unable to find selector: ${selector}`));
        return;
      }

      window.requestAnimationFrame(tryFind);
    };

    tryFind();
  });
}
