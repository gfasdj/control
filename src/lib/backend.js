import { localBackend } from './backend-local.js';
import { makeCloudBackend } from './backend-cloud.js';
import { getCloudConfig, getMode } from './config.js';

let current = null;
export function getBackend() {
  if (current) return current;
  const cfg = getCloudConfig();
  current = getMode() === 'cloud' && cfg ? makeCloudBackend(cfg) : localBackend;
  return current;
}
export function resetBackend() { current = null; }
