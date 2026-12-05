import { BotState, MessageTypes, StorageKeys, DefaultSettings, PortalConfig } from '../utils/constants.js';
import { appendLog } from '../utils/logger.js';

class BotStateMachine {
  constructor() {
    this.state = BotState.IDLE;
    this.currentStage = 'INIT';
    this.activeProfile = null;
    this.queue = [];
    this.settings = { ...DefaultSettings };
    this.pollTimer = null;
    this.backoffTimer = null;
    this.retryCount = 0;
    this.selectedCentre = null;
    this.selectedDate = null;
    this.selectedTime = null;
    this.lastCheckTimestamp = null;
    this.workflowStartTime = null;
    this.lastError = null;
    this.lastConfirmation = null;
    this.accountStatuses = {};
    this.activeTabId = null;
    this.connectedTabTitle = null;
    this.confirmedBookings = [];
    this.excludedSlots = [];
    this.alertTitle = null;
    this.alertMessage = null;
  }

  async init() {
    await this.loadSettings();

    if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
      chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(err => {
        console.warn('sidePanel.setPanelBehavior error:', err);
      });
    }

    const saved = await chrome.storage.local.get([StorageKeys.STATE, 'visa_bot_confirmed_bookings']);
    if (saved['visa_bot_confirmed_bookings']) {
      this.confirmedBookings = saved['visa_bot_confirmed_bookings'];
    }
    if (saved[StorageKeys.STATE]) {
      const s = saved[StorageKeys.STATE];
      if (s.state && s.state !== BotState.RUNNING && s.state !== BotState.CHECKING) {
        this.state = s.state;
        this.currentStage = s.currentStage || 'INIT';
        this.activeProfile = s.activeProfile || null;
        this.selectedDate = s.selectedDate || null;
        this.selectedTime = s.selectedTime || null;
      }
    }

    this.broadcastState();
  }

  async loadSettings() {
    const res = await chrome.storage.local.get(StorageKeys.SETTINGS);
    this.settings = { ...DefaultSettings, ...(res[StorageKeys.SETTINGS] || {}) };
  }

  getStatePayload() {
    const dateFormatted = this.selectedDate 
      ? (this.selectedTime ? `${this.selectedDate} @ ${this.selectedTime}` : this.selectedDate)
      : null;

    return {
      state: this.state,
      currentStage: this.currentStage,
      activeProfileId: this.activeProfile ? this.activeProfile.id : null,
      activeProfileName: this.activeProfile ? this.activeProfile.label : null,
      selectedCentre: this.selectedCentre,
      selectedDate: dateFormatted,
      rawDate: this.selectedDate,
      selectedTime: this.selectedTime,
      lastCheckTimestamp: this.lastCheckTimestamp,
      workflowStartTime: this.workflowStartTime,
      lastError: this.lastError,
      lastConfirmation: this.lastConfirmation,
      accountStatuses: this.accountStatuses,
      connectedTabTitle: this.connectedTabTitle,
      alertTitle: this.alertTitle,
      alertMessage: this.alertMessage,
      queue: this.queue.map(p => ({
        id: p.id,
        name: p.label,
        centre: p.centre,
        category: p.category,
        status: p.status || 'Queued'
      }))
    };
  }

  updateActiveAccountStatus(statusPatch = {}) {
    if (!this.activeProfile) return;
    const prev = this.accountStatuses[this.activeProfile.id] || {};
    this.accountStatuses[this.activeProfile.id] = {
      ...prev,
      step: this.currentStage,
      state: this.state,
      ...statusPatch
    };
  }

  async broadcastState() {
    this.updateActiveAccountStatus();
    const payload = this.getStatePayload();
    await chrome.storage.local.set({ [StorageKeys.STATE]: payload });
    try {
      chrome.runtime.sendMessage({
        type: MessageTypes.STATUS_UPDATE,
        payload
      }).catch(() => {});
    } catch (e) {}
  }

  async notify(type, title, message) {
    await appendLog({
      stage: this.currentStage,
      profileId: this.activeProfile?.id,
      profileName: this.activeProfile?.label,
      level: type === 'error' ? 'ERROR' : (type === 'slot' ? 'SUCCESS' : 'WARN'),
      message: `${title}: ${message}`
    });

    try {
      chrome.runtime.sendMessage({
        type: MessageTypes.NOTIFICATION,
        payload: { type, title, message }
      }).catch(() => {});
    } catch (e) {}

    try {
      if (chrome.notifications) {
        chrome.notifications.create({
          type: 'basic',
          iconUrl: 'icons/icon48.png',
          title: `Visa Bot: ${title}`,
          message
        });
      }
    } catch (e) {}
  }

  async startWorkflow(targetProfileId = null) {
    if (this.state === BotState.RUNNING || this.state === BotState.CHECKING) return;

    await this.loadSettings();
    const result = await chrome.storage.local.get(StorageKeys.PROFILES);
    const allProfiles = result[StorageKeys.PROFILES] || [];
    const profiles = targetProfileId
      ? allProfiles.filter(p => p.id === targetProfileId)
      : allProfiles.filter(p => p.enabled);

    if (profiles.length === 0) {
      await this.notify('warn', 'No Profiles', targetProfileId ? 'Selected profile not found.' : 'No enabled applicant profiles found. Please create or enable a profile first.');
      return;
    }

    this.queue = [...profiles];
    this.excludedSlots = [];
    this.workflowStartTime = Date.now();
    this.lastError = null;
    this.state = BotState.RUNNING;
    this.broadcastState();

    await appendLog({
      stage: 'INIT',
      level: 'INFO',
      message: `Workflow started with ${this.queue.length} account(s) in queue.`
    });

    await this.processNextInQueue();
  }

  async processNextInQueue() {
    if (this.queue.length === 0) {
      this.state = BotState.COMPLETED;
      this.currentStage = 'CONFIRMED';
      this.activeProfile = null;
      await this.broadcastState();
      await this.notify('slot', 'All Done', 'All accounts in queue processed.');
      return;
    }

    this.activeProfile = this.queue.shift();
    this.activeProfile.status = 'In Progress';
    this.selectedCentre = this.activeProfile.centre;
    this.selectedDate = null;
    this.selectedTime = null;
    this.excludedSlots = [];
    this.retryCount = 0;
    this.currentStage = 'CONFIG';
    this.state = BotState.CHECKING;
    await this.broadcastState();

    await appendLog({
      stage: 'CONFIG',
      profileId: this.activeProfile.id,
      profileName: this.activeProfile.label,
      level: 'INFO',
      message: `Switched context to account: ${this.activeProfile.label} (${this.activeProfile.passport})`
    });

    await this.findTargetTabAndRun();
  }

  async findTargetTabAndRun() {
    const isEligible = (t) => t && t.url &&
      !t.url.startsWith('chrome://') &&
      !t.url.startsWith('chrome-extension://') &&
      !t.url.startsWith('edge://') &&
      !t.url.startsWith('about:');

    // 1. Always prefer the currently active tab in the focused window if it's a valid web/file page
    const focusedActive = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    let targetTab = focusedActive.find(isEligible) || null;

    if (!targetTab) {
      const allTabs = await chrome.tabs.query({});
      const eligibleTabs = allTabs.filter(isEligible);

      if (eligibleTabs.length === 0) {
        this.state = BotState.USER_ACTION_REQUIRED;
        this.alertTitle = 'No Portal Tab Found';
        this.alertMessage = 'Please open the BLS Spain portal or mock portal in a browser tab.';
        await this.broadcastState();
        await this.notify('warn', 'No Tab Found', this.alertMessage);
        return;
      }

      targetTab = eligibleTabs.find(t => t.url.includes(PortalConfig.HOST_PATTERN) && t.url.includes('/appointment')) ||
                  eligibleTabs.find(t => t.url.includes(PortalConfig.HOST_PATTERN)) ||
                  eligibleTabs.find(t => t.url.includes('mock_portal') || t.url.includes('localhost')) ||
                  eligibleTabs.find(t => t.active) ||
                  eligibleTabs[0];
    }

    this.activeTabId = targetTab.id;
    this.connectedTabTitle = targetTab.title || targetTab.url;
    this.alertTitle = null;
    this.alertMessage = null;

    this.currentStage = 'AVAILABILITY';
    await this.broadcastState();

    await this.dispatchToTab('START_NEW_APPLICATION');
  }

  async dispatchToTab(action, extraPayload = {}) {
    if (!this.activeTabId) return;

    try {
      await chrome.tabs.sendMessage(this.activeTabId, {
        action,
        profile: this.activeProfile,
        settings: this.settings,
        ...extraPayload
      });
    } catch (err) {
      console.warn('Direct messaging failed, attempting content script injection...', err);
      try {
        await chrome.scripting.executeScript({
          target: { tabId: this.activeTabId, allFrames: true },
          files: ['src/content/content_script.js']
        });
        
        await new Promise(r => setTimeout(r, 200));

        await chrome.tabs.sendMessage(this.activeTabId, {
          action,
          profile: this.activeProfile,
          settings: this.settings,
          ...extraPayload
        });
      } catch (injErr) {
        console.error('Injection failed:', injErr);

        this.state = BotState.FAILED;
        await this.broadcastState();
        await this.notify('error', 'Connection Error', `Tab communication failed: ${injErr.message}. Ensure you are on the visa portal tab.`);
      }
    }
  }

  scheduleNextCheck() {
    if (this.state !== BotState.CHECKING && this.state !== BotState.RUNNING) return;

    if (this.pollTimer) clearTimeout(this.pollTimer);
    const intervalSec = this.settings.pollIntervalSeconds || 15;

    this.pollTimer = setTimeout(async () => {
      this.lastCheckTimestamp = Date.now();
      await this.broadcastState();
      await this.dispatchToTab('CHECK_AVAILABILITY');
    }, intervalSec * 1000);
  }

  async handleSlotFound(data) {
    if (this.state === BotState.IDLE || this.state === BotState.PAUSED) return;
    if (this.state === BotState.SLOT_DETECTED || this.state === BotState.CALENDAR_SELECTION) return;

    if (this.pollTimer) clearTimeout(this.pollTimer);

    this.state = BotState.SLOT_DETECTED;
    this.currentStage = 'CALENDAR';
    this.selectedDate = data.date || 'Available';
    await this.broadcastState();

    await this.notify('slot', 'Slot Detected!', `Appointment availability detected for ${this.activeProfile?.centre || ''}. Matching user deadlines...`);

    this.state = BotState.CALENDAR_SELECTION;
    await this.broadcastState();
    await this.dispatchToTab('EXECUTE_CALENDAR_SELECTION', {
      profile: this.activeProfile,
      excludedSlots: this.excludedSlots
    });
  }

  async handleNoSlots(data) {
    if (this.state === BotState.IDLE || this.state === BotState.PAUSED) return;

    this.lastCheckTimestamp = Date.now();
    this.updateActiveAccountStatus({ availability: 'No Slots', lastChecked: this.lastCheckTimestamp, error: null });
    await appendLog({
      stage: 'AVAILABILITY',
      profileId: this.activeProfile?.id,
      profileName: this.activeProfile?.label,
      level: 'INFO',
      message: `No slots currently available. Next check in ${this.settings.pollIntervalSeconds}s.`
    });
    this.scheduleNextCheck();
  }

  async handleNoSlotsInDeadline(data) {
    this.state = BotState.USER_ACTION_REQUIRED;
    this.currentStage = 'CALENDAR';
    this.alertTitle = 'No Slots Within Deadlines';
    this.alertMessage = data.message || `No appointment slots found within your configured deadline (${data.dateMin || 'Start'} to ${data.dateMax || data.targetMonth}).`;
    await this.broadcastState();

    await this.notify(
      'warn',
      'No Slots in Deadline',
      this.alertMessage
    );
  }

  async handleDateSelected(data) {
    if (this.state === BotState.IDLE || this.state === BotState.PAUSED) return;

    this.selectedDate = data.date;
    this.selectedTime = data.time || '09:00 AM';

    // Duplicate Booking Check against confirmed bookings
    const isDuplicate = this.confirmedBookings.some(b => 
      b.passport === this.activeProfile?.passport && 
      b.date === data.date && 
      b.time === this.selectedTime
    );

    if (isDuplicate) {
      await appendLog({
        stage: 'CALENDAR',
        level: 'WARN',
        message: `Duplicate slot (${data.date} @ ${this.selectedTime}) detected for applicant ${this.activeProfile?.label}. Auto-configuring next suitable slot within user deadlines...`
      });

      this.excludedSlots.push({ date: data.date, time: this.selectedTime });
      await this.dispatchToTab('SELECT_NEXT_SUITABLE_SLOT', {
        profile: this.activeProfile,
        excludedSlots: this.excludedSlots
      });
      return;
    }

    this.currentStage = 'DETAILS';
    await this.broadcastState();

    await appendLog({
      stage: 'CALENDAR',
      profileId: this.activeProfile?.id,
      profileName: this.activeProfile?.label,
      level: 'SUCCESS',
      message: `Appointment selected: ${data.date} at ${this.selectedTime}. Proceeding to review & details.`
    });

    await this.dispatchToTab('FILL_APPLICANT_DETAILS', {
      profile: this.activeProfile,
      slotData: { date: data.date, time: this.selectedTime }
    });
  }

  async handleSlotChangeRequested(data) {
    if (data && data.currentDate) {
      this.excludedSlots.push({ date: data.currentDate, time: data.currentTime || '09:00 AM' });
    } else if (this.selectedDate) {
      this.excludedSlots.push({ date: this.selectedDate, time: this.selectedTime || '09:00 AM' });
    }

    this.state = BotState.CALENDAR_SELECTION;
    this.currentStage = 'CALENDAR';
    await this.broadcastState();

    await appendLog({
      stage: 'CALENDAR',
      level: 'INFO',
      message: `Slot change requested. Auto-navigating to next suitable slot within user deadlines...`
    });

    await this.dispatchToTab('SELECT_NEXT_SUITABLE_SLOT', {
      profile: this.activeProfile,
      excludedSlots: this.excludedSlots
    });
  }

  async handleSlotDisappeared(data) {
    if (this.pollTimer) clearTimeout(this.pollTimer);
    this.state = BotState.NEEDS_REVIEW;
    this.currentStage = 'CALENDAR';
    await this.broadcastState();

    await this.notify('error', 'Slot Disappeared', data.error || 'The selected appointment slot disappeared before submission. Returning to safe state.');
  }

  async handleVerificationTriggered(data) {
    if (this.state === BotState.IDLE || this.state === BotState.PAUSED) return;
    if (this.state === BotState.VERIFICATION_REQUIRED) return;

    if (this.pollTimer) clearTimeout(this.pollTimer);
    this.state = BotState.VERIFICATION_REQUIRED;
    this.currentStage = 'VERIFICATION';
    this.alertTitle = 'Human Verification Required';
    this.alertMessage = data.message || 'Please solve the OTP / CAPTCHA on the portal page, then click Resume.';
    await this.broadcastState();

    await this.notify('verification', 'Human Verification Required', this.alertMessage);
  }

  async handleDocumentUploadReady(data) {
    if (this.state === BotState.IDLE || this.state === BotState.PAUSED) return;
    this.currentStage = 'UPLOAD';
    this.alertTitle = 'Document Upload Step';
    this.alertMessage = `Please select and review your document/photo (${data?.accept || 'required format'}) on the portal, then proceed.`;
    await this.broadcastState();

    await appendLog({
      stage: 'UPLOAD',
      profileId: this.activeProfile?.id,
      profileName: this.activeProfile?.label,
      level: 'INFO',
      message: this.alertMessage
    });
  }

  async handlePaymentPageDetected(data) {
    if (this.state === BotState.IDLE || this.state === BotState.PAUSED) return;
    if (this.state === BotState.PAYMENT_PENDING) return;

    if (this.pollTimer) clearTimeout(this.pollTimer);
    this.state = BotState.PAYMENT_PENDING;
    this.currentStage = 'PAYMENT';
    await this.broadcastState();

    await this.notify('warn', 'Payment Gate Reached', 'Portal reached payment stage. Automation safely paused. Please review and complete payment manually on the official gateway.');
  }

  async handleBookingConfirmed(data) {
    if (this.state === BotState.IDLE || this.state === BotState.COMPLETED) return;

    const rawRef = data && data.reference ? String(data.reference).trim() : '';
    if (!rawRef) {
      this.state = BotState.NEEDS_REVIEW;
      this.currentStage = 'CONFIRMED';
      this.lastError = 'Confirmation unverified';
      this.updateActiveAccountStatus({ availability: 'Needs Review', error: 'Missing official reference' });
      await this.broadcastState();
      await this.notify('warn', 'Needs Review', 'Booking confirmation screen appeared without a verifiable reference number. Please verify manually on the portal.');
      return;
    }

    this.state = BotState.COMPLETED;
    this.currentStage = 'CONFIRMED';
    this.lastError = null;

    if (this.activeProfile) {
      const bookingRecord = {
        passport: this.activeProfile.passport,
        name: this.activeProfile.label,
        date: this.selectedDate,
        time: this.selectedTime,
        centre: this.selectedCentre,
        category: this.activeProfile.category,
        subCategory: this.activeProfile.subCategory || '',
        reference: rawRef,
        timestamp: new Date().toISOString()
      };
      this.lastConfirmation = bookingRecord;
      this.confirmedBookings.push(bookingRecord);
      this.updateActiveAccountStatus({ availability: 'Confirmed', error: null, reference: rawRef });
      await chrome.storage.local.set({ 'visa_bot_confirmed_bookings': this.confirmedBookings });
    }

    await this.broadcastState();

    await this.notify('slot', 'Booking Confirmed!', `Appointment successfully confirmed! Reference: ${rawRef}`);

    setTimeout(() => {
      this.processNextInQueue();
    }, 2000);
  }

  async handleRateLimited(data) {
    if (this.state === BotState.IDLE) return;
    if (this.pollTimer) clearTimeout(this.pollTimer);
    this.state = BotState.RATE_LIMITED;
    this.lastError = 'HTTP 429 Rate Limited';
    this.updateActiveAccountStatus({ error: 'HTTP 429' });
    await this.broadcastState();

    const backoffSec = (this.settings.backoffBaseSeconds || 60) + Math.floor(Math.random() * 10);
    await this.notify('rate_limit', 'Rate Limited (HTTP 429)', `Cooling down for ${backoffSec}s to respect portal limits.`);

    this.backoffTimer = setTimeout(() => {
      if (this.state === BotState.RATE_LIMITED) {
        this.state = BotState.CHECKING;
        this.broadcastState();
        this.scheduleNextCheck();
      }
    }, backoffSec * 1000);
  }

  async handleSessionExpired(data) {
    if (this.state === BotState.IDLE) return;
    if (this.pollTimer) clearTimeout(this.pollTimer);
    this.state = BotState.USER_ACTION_REQUIRED;
    this.alertTitle = 'Login / Session Action Required';
    this.alertMessage = data?.error || 'Please log in manually on the official portal (complete CAPTCHA/OTP), then click Resume.';
    await this.broadcastState();

    await this.notify('warn', 'Session / Login Required', this.alertMessage);
  }

  async pauseWorkflow() {
    if (this.pollTimer) clearTimeout(this.pollTimer);
    if (this.backoffTimer) clearTimeout(this.backoffTimer);
    this.state = BotState.PAUSED;
    this.alertTitle = null;
    this.alertMessage = null;
    await this.broadcastState();
    await appendLog({
      stage: this.currentStage,
      level: 'WARN',
      message: 'Workflow paused by user.'
    });
  }

  async resumeWorkflow() {
    this.state = BotState.CHECKING;
    this.alertTitle = null;
    this.alertMessage = null;
    await this.broadcastState();
    await appendLog({
      stage: this.currentStage,
      level: 'INFO',
      message: 'Workflow resumed. Checking portal status.'
    });
    await this.findTargetTabAndRun();
  }

  async stopWorkflow() {
    if (this.pollTimer) clearTimeout(this.pollTimer);
    if (this.backoffTimer) clearTimeout(this.backoffTimer);
    this.state = BotState.IDLE;
    this.currentStage = 'INIT';
    this.activeProfile = null;
    this.queue = [];
    this.excludedSlots = [];

    if (this.activeTabId) {
      chrome.tabs.sendMessage(this.activeTabId, { action: 'STOP' }).catch(() => {});
    }

    await this.broadcastState();
    await appendLog({
      stage: 'INIT',
      level: 'INFO',
      message: 'Workflow stopped. Automation halted.'
    });
  }

  async resetWorkflow() {
    if (this.pollTimer) clearTimeout(this.pollTimer);
    if (this.backoffTimer) clearTimeout(this.backoffTimer);
    this.state = BotState.IDLE;
    this.currentStage = 'INIT';
    this.activeProfile = null;
    this.queue = [];
    this.excludedSlots = [];
    this.selectedCentre = null;
    this.selectedDate = null;
    this.selectedTime = null;
    this.lastCheckTimestamp = null;
    this.workflowStartTime = null;
    this.lastError = null;
    this.lastConfirmation = null;
    this.alertTitle = null;
    this.alertMessage = null;

    if (this.activeTabId) {
      chrome.tabs.sendMessage(this.activeTabId, { action: 'RESET' }).catch(() => {});
    }

    await this.broadcastState();
    await appendLog({
      stage: 'INIT',
      level: 'INFO',
      message: 'Workflow states completely reset.'
    });
  }

  async autofillOpenForm(profileId) {
    const res = await chrome.storage.local.get(StorageKeys.PROFILES);
    const profiles = res[StorageKeys.PROFILES] || [];
    const targetProfile = (profileId && profiles.find(p => p.id === profileId)) ||
                          this.activeProfile ||
                          profiles.find(p => p.enabled) ||
                          profiles[0];

    if (!targetProfile) {
      await this.notify('warn', 'No Profile', 'No applicant profile found to autofill.');
      return;
    }

    const isEligible = (t) => t && t.url &&
      !t.url.startsWith('chrome://') &&
      !t.url.startsWith('chrome-extension://') &&
      !t.url.startsWith('edge://') &&
      !t.url.startsWith('about:');

    const focusedActive = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    let targetTab = focusedActive.find(isEligible) || null;
    if (!targetTab) {
      const allTabs = await chrome.tabs.query({});
      const eligible = allTabs.filter(isEligible);
      targetTab = eligible.find(t => t.url.includes(PortalConfig.HOST_PATTERN)) || eligible[0];
    }

    if (!targetTab) {
      await this.notify('warn', 'No Tab Found', 'Open the BLS portal tab with the applicant form before clicking Autofill.');
      return;
    }

    this.activeTabId = targetTab.id;
    this.connectedTabTitle = targetTab.title || targetTab.url;
    await this.broadcastState();

    // Ensure content script is injected in all frames (including Kendo ManageApplicant iframe)
    try {
      await chrome.scripting.executeScript({
        target: { tabId: targetTab.id, allFrames: true },
        files: ['src/content/content_script.js']
      });
    } catch (e) {}

    await chrome.tabs.sendMessage(targetTab.id, {
      action: 'AUTOFILL_CURRENT_FORM',
      profile: targetProfile
    }).catch(() => {});

    await appendLog({
      stage: 'DETAILS',
      profileId: targetProfile.id,
      profileName: targetProfile.label,
      level: 'INFO',
      message: `Dispatched form autofill for ${targetProfile.label} (including iframes). Review fields before saving.`
    });
  }
}

const botFSM = new BotStateMachine();
botFSM.init();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case MessageTypes.START:
      botFSM.startWorkflow(message.payload?.profileId || null);
      sendResponse({ status: 'ok' });
      break;
    case MessageTypes.PAUSE:
      botFSM.pauseWorkflow();
      sendResponse({ status: 'ok' });
      break;
    case MessageTypes.RESUME:
      botFSM.resumeWorkflow();
      sendResponse({ status: 'ok' });
      break;
    case MessageTypes.STOP:
      botFSM.stopWorkflow();
      sendResponse({ status: 'ok' });
      break;
    case MessageTypes.RESET:
      botFSM.resetWorkflow();
      sendResponse({ status: 'ok' });
      break;
    case MessageTypes.RETRY:
      botFSM.resumeWorkflow();
      sendResponse({ status: 'ok' });
      break;
    case MessageTypes.GET_STATUS:
      sendResponse({ status: 'ok', payload: botFSM.getStatePayload() });
      break;
    case MessageTypes.AUTOFILL_FORM:
      botFSM.autofillOpenForm(message.payload?.profileId || null);
      sendResponse({ status: 'ok' });
      break;
    case 'NAVIGATE_TO_CALENDAR':
    case MessageTypes.CHANGE_SLOT_REQUESTED:
      botFSM.handleSlotChangeRequested(message.payload || {});
      sendResponse({ status: 'ok' });
      break;

    case MessageTypes.SLOT_FOUND:
      botFSM.handleSlotFound(message.payload);
      break;
    case MessageTypes.NO_SLOTS:
      botFSM.handleNoSlots(message.payload);
      break;
    case MessageTypes.NO_SLOTS_IN_DEADLINE:
      botFSM.handleNoSlotsInDeadline(message.payload);
      break;
    case MessageTypes.DATE_SELECTED:
      botFSM.handleDateSelected(message.payload);
      break;
    case MessageTypes.SLOT_DISAPPEARED:
      botFSM.handleSlotDisappeared(message.payload);
      break;
    case MessageTypes.VERIFICATION_TRIGGERED:
      botFSM.handleVerificationTriggered(message.payload);
      break;
    case MessageTypes.DOCUMENT_UPLOAD_READY:
      botFSM.handleDocumentUploadReady(message.payload);
      break;
    case MessageTypes.PAYMENT_PAGE_DETECTED:
      botFSM.handlePaymentPageDetected(message.payload);
      break;
    case MessageTypes.BOOKING_CONFIRMED:
      botFSM.handleBookingConfirmed(message.payload);
      break;
    case MessageTypes.RATE_LIMIT_DETECTED:
      botFSM.handleRateLimited(message.payload);
      break;
    case MessageTypes.SESSION_EXPIRED:
      botFSM.handleSessionExpired(message.payload);
      break;
    case MessageTypes.ERROR_ENCOUNTERED:
      botFSM.lastError = message.payload?.error || 'Portal error';
      botFSM.updateActiveAccountStatus({ error: botFSM.lastError });
      botFSM.broadcastState();
      appendLog({
        stage: botFSM.currentStage,
        level: 'ERROR',
        message: botFSM.lastError
      });
      break;
  }
  return true;
});
