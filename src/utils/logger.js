import { StorageKeys } from './constants.js';

const SENSITIVE_PATTERNS = [
  /password[s]?/i,
  /pin/i,
  /cvv/i,
  /card_number/i,
  /otp/i,
  /token/i,
  /secret/i
];

export function sanitizeData(data) {
  if (!data) return data;
  if (typeof data === 'string') {
    return data;
  }
  if (typeof data !== 'object') return data;

  const sanitized = Array.isArray(data) ? [] : {};
  for (const [key, value] of Object.entries(data)) {
    const isSensitive = SENSITIVE_PATTERNS.some(pattern => pattern.test(key));
    if (isSensitive) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizeData(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

export async function appendLog(entry) {
  const timestamp = new Date().toISOString();
  const logItem = {
    id: 'log_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
    timestamp,
    stage: entry.stage || 'GENERAL',
    profileId: entry.profileId || null,
    profileName: entry.profileName || 'Global',
    level: entry.level || 'INFO', // INFO, WARN, ERROR, SUCCESS
    message: entry.message,
    details: sanitizeData(entry.details || null)
  };

  try {
    const result = await chrome.storage.local.get(StorageKeys.AUDIT_LOGS);
    const logs = result[StorageKeys.AUDIT_LOGS] || [];
    logs.unshift(logItem);
    // Keep max 200 logs to prevent bloat
    if (logs.length > 200) {
      logs.length = 200;
    }
    await chrome.storage.local.set({ [StorageKeys.AUDIT_LOGS]: logs });
  } catch (err) {
    console.error('Failed to persist audit log:', err);
  }

  try {
    chrome.runtime.sendMessage({
      type: 'LOG_ENTRY',
      payload: logItem
    }).catch(() => {});
  } catch (e) {}

  return logItem;
}
