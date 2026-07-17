const STORAGE_NAMESPACE = 'flowpilot';

function getStorageKey(key) {
  return `${STORAGE_NAMESPACE}:${key}`;
}

export async function getStoredValue(key, fallback = null) {
  const storageKey = getStorageKey(key);
  const result = await chrome.storage.local.get(storageKey);
  return result[storageKey] ?? fallback;
}

export async function setStoredValue(key, value) {
  const storageKey = getStorageKey(key);
  await chrome.storage.local.set({ [storageKey]: value });
  return value;
}

export async function removeStoredValue(key) {
  const storageKey = getStorageKey(key);
  await chrome.storage.local.remove(storageKey);
}

export async function getStoredState(key, fallback = {}) {
  const stored = await getStoredValue(key, fallback);
  return {
    ...fallback,
    ...stored,
  };
}

export async function setStoredState(key, state) {
  return setStoredValue(key, state);
}
