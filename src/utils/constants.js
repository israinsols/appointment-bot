/**
 * Shared Constants and Enums for Visa Appointment Booking Assistant
 */

export const PortalConfig = {
  NAME: 'BLS Spain Visa (Pakistan)',
  BASE_URL: 'https://appointment.thespainvisa.com',
  HOST_PATTERN: 'appointment.thespainvisa.com',
  ROUTES: {
    HOME: 'https://appointment.thespainvisa.com/Global/home/index',
    LOGIN: 'https://appointment.thespainvisa.com/Global/account/login',
    NEW_APPOINTMENT: 'https://appointment.thespainvisa.com/Global/appointment/newappointment',
    MY_APPOINTMENTS: 'https://appointment.thespainvisa.com/Global/appointmentdata/MyAppointments',
    APPLICATION_STATUS: 'https://appointment.thespainvisa.com/Global/bls/VisaApplicationStatus'
  },
  PRESET_CENTRES: ['Islamabad', 'Lahore', 'Karachi'],
  PRESET_VISA_TYPES: [
    'Schengen Visa/short-term',
    'National Visa/Long-term Visa'
  ],
  PRESET_VISA_SUB_TYPES: [
    'tourist visa',
    'work permit visa',
    'business visa',
    'family visit visa',
    'study visa'
  ],
  PRESET_APPT_TYPES: ['Normal', 'Premium', 'Prime Time']
};

export const BotState = {
  IDLE: 'Idle',
  READY: 'Ready',
  RUNNING: 'Running',
  CHECKING: 'Checking',
  SLOT_DETECTED: 'Slot Detected',
  CALENDAR_SELECTION: 'Calendar Selection',
  VERIFICATION_REQUIRED: 'Verification Required',
  USER_ACTION_REQUIRED: 'User Action Required',
  PAYMENT_PENDING: 'Payment Pending',
  COMPLETED: 'Completed',
  PAUSED: 'Paused',
  RATE_LIMITED: 'Rate Limited',
  FAILED: 'Failed',
  NEEDS_REVIEW: 'Needs Review'
};

export const MessageTypes = {
  // Panel -> Background
  START: 'START',
  PAUSE: 'PAUSE',
  RESUME: 'RESUME',
  STOP: 'STOP',
  RESET: 'RESET',
  RETRY: 'RETRY',
  GET_STATUS: 'GET_STATUS',
  SAVE_PROFILES: 'SAVE_PROFILES',
  GET_PROFILES: 'GET_PROFILES',
  SAVE_SETTINGS: 'SAVE_SETTINGS',
  GET_SETTINGS: 'GET_SETTINGS',
  CLEAR_LOGS: 'CLEAR_LOGS',
  AUTOFILL_FORM: 'AUTOFILL_FORM',

  // Background -> Panel / Content
  STATUS_UPDATE: 'STATUS_UPDATE',
  LOG_ENTRY: 'LOG_ENTRY',
  NOTIFICATION: 'NOTIFICATION',

  // Content -> Background
  PAGE_READY: 'PAGE_READY',
  PORTAL_DETECTED: 'PORTAL_DETECTED',
  SLOT_FOUND: 'SLOT_FOUND',
  NO_SLOTS: 'NO_SLOTS',
  NO_SLOTS_IN_DEADLINE: 'NO_SLOTS_IN_DEADLINE',
  CHANGE_SLOT_REQUESTED: 'CHANGE_SLOT_REQUESTED',
  CALENDAR_READY: 'CALENDAR_READY',
  DATE_SELECTED: 'DATE_SELECTED',
  SLOT_DISAPPEARED: 'SLOT_DISAPPEARED',
  VERIFICATION_TRIGGERED: 'VERIFICATION_TRIGGERED',
  DOCUMENT_UPLOAD_READY: 'DOCUMENT_UPLOAD_READY',
  PAYMENT_PAGE_DETECTED: 'PAYMENT_PAGE_DETECTED',
  BOOKING_CONFIRMED: 'BOOKING_CONFIRMED',
  RATE_LIMIT_DETECTED: 'RATE_LIMIT_DETECTED',
  SESSION_EXPIRED: 'SESSION_EXPIRED',
  ERROR_ENCOUNTERED: 'ERROR_ENCOUNTERED'
};

export const StorageKeys = {
  PROFILES: 'visa_bot_profiles_v2',
  ACTIVE_PROFILE_ID: 'visa_bot_active_profile_id',
  SETTINGS: 'visa_bot_settings_v2',
  STATE: 'visa_bot_state_v2',
  AUDIT_LOGS: 'visa_bot_logs_v2'
};

export const DefaultSettings = {
  pollIntervalSeconds: 25, // Compliant interval for live BLS portal (avoids HTTP 429)
  maxRetries: 3,
  backoffBaseSeconds: 90,  // Safe cooldown on HTTP 429 Too Many Requests
  autoNavigateCalendar: true,
  preferredDateEarliest: true,
  preferredDateRangeStart: '',
  preferredDateRangeEnd: '',
  alertSoundEnabled: true,
  requireManualPayment: true
};
