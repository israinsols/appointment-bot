import { BotState, MessageTypes, StorageKeys, DefaultSettings, PortalConfig } from '../utils/constants.js';

let currentProfiles = [];
let currentSettings = { ...DefaultSettings };
let activeWorkflowState = {
  state: BotState.IDLE,
  currentStage: 'INIT',
  activeProfileId: null,
  activeProfileName: null,
  selectedCentre: null,
  selectedDate: null,
  lastCheckTimestamp: null,
  queue: []
};

// Web Audio API Synth Alert Sound
function playAlertTone(type = 'alert') {
  if (!currentSettings.alertSoundEnabled) return;
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'slot') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
      osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.4);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.4, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.3);
    }
  } catch (err) {
    console.warn('Audio alert not supported or user gesture required:', err);
  }
}

// Tab Switching
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    const target = document.getElementById(btn.dataset.tab);
    if (target) {
      target.classList.add('active');
      if (btn.dataset.tab === 'tab-logs') {
        loadLogs();
      }
    }
  });
});

// UI Elements
const globalBadge = document.getElementById('globalStateBadge');
const stepperAccountName = document.getElementById('stepperAccountName');
const metricAccount = document.getElementById('metricAccount');
const metricCentre = document.getElementById('metricCentre');
const metricDate = document.getElementById('metricDate');
const metricLastCheck = document.getElementById('metricLastCheck');
const verificationAlertBanner = document.getElementById('verificationAlertBanner');
const queueList = document.getElementById('queueList');
const profileCountBadge = document.getElementById('profileCountBadge');
const profilesContainer = document.getElementById('profilesContainer');
const logsContainer = document.getElementById('logsContainer');

// Buttons
const btnStart = document.getElementById('btnStart');
const btnPause = document.getElementById('btnPause');
const btnResume = document.getElementById('btnResume');
const btnStop = document.getElementById('btnStop');
const btnRetry = document.getElementById('btnRetry');
const btnReset = document.getElementById('btnReset');
const btnBannerResume = document.getElementById('btnBannerResume');

// Profile Modal Elements
const profileModal = document.getElementById('profileModal');
const profileForm = document.getElementById('profileForm');
const btnOpenAddProfileModal = document.getElementById('btnOpenAddProfileModal');
const btnCloseModal = document.getElementById('btnCloseModal');
const btnCancelProfile = document.getElementById('btnCancelProfile');
const btnExportProfiles = document.getElementById('btnExportProfiles');
const btnImportProfiles = document.getElementById('btnImportProfiles');
const importFileInput = document.getElementById('importFileInput');
const btnClearLogs = document.getElementById('btnClearLogs');
const settingsForm = document.getElementById('settingsForm');

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
  await loadSettings();
  await loadProfiles();
  await loadLogs();
  await refreshStateFromBackground();

  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === MessageTypes.STATUS_UPDATE) {
      applyStateUpdate(message.payload);
    } else if (message.type === MessageTypes.LOG_ENTRY) {
      renderLogEntry(message.payload, true);
    } else if (message.type === MessageTypes.NOTIFICATION) {
      handleNotification(message.payload);
    }
  });

  setupEventListeners();
});

function setupEventListeners() {
  btnStart.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: MessageTypes.START });
  });

  btnPause.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: MessageTypes.PAUSE });
  });

  btnResume.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: MessageTypes.RESUME });
  });

  btnBannerResume.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: MessageTypes.RESUME });
  });

  btnStop.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: MessageTypes.STOP });
    applyStateUpdate({
      state: BotState.IDLE,
      currentStage: 'INIT',
      activeProfileId: null,
      activeProfileName: null,
      selectedCentre: null,
      selectedDate: null,
      lastCheckTimestamp: null,
      queue: []
    });
  });

  btnRetry.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: MessageTypes.RETRY });
  });

  btnReset.addEventListener('click', () => {
    if (confirm('Are you sure you want to reset workflow states? This will stop any running accounts.')) {
      chrome.runtime.sendMessage({ type: MessageTypes.RESET });
      applyStateUpdate({
        state: BotState.IDLE,
        currentStage: 'INIT',
        activeProfileId: null,
        activeProfileName: null,
        selectedCentre: null,
        selectedDate: null,
        rawDate: null,
        selectedTime: null,
        lastCheckTimestamp: null,
        workflowStartTime: null,
        lastError: null,
        lastConfirmation: null,
        connectedTabTitle: null,
        queue: []
      });
    }
  });

  document.getElementById('btnSaveConfirmation')?.addEventListener('click', () => {
    const conf = activeWorkflowState.lastConfirmation;
    if (!conf) return;
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(conf, null, 2));
    const dl = document.createElement('a');
    dl.setAttribute('href', dataStr);
    dl.setAttribute('download', `bls_booking_confirmation_${conf.passport || 'receipt'}.json`);
    document.body.appendChild(dl);
    dl.click();
    dl.remove();
  });

  document.getElementById('btnPrintConfirmation')?.addEventListener('click', () => {
    window.print();
  });

  document.getElementById('btnOpenPortal')?.addEventListener('click', () => {
    chrome.tabs.create({ url: PortalConfig.ROUTES.LOGIN });
  });

  document.getElementById('btnAutofillForm')?.addEventListener('click', () => {
    const targetId = activeWorkflowState.activeProfileId || (currentProfiles.find(p => p.enabled) || currentProfiles[0])?.id;
    if (!targetId) {
      alert('Please add/enable an applicant profile first.');
      return;
    }
    chrome.runtime.sendMessage({ type: MessageTypes.AUTOFILL_FORM, payload: { profileId: targetId } });
  });

  // Update elapsed timer every second while workflow is active
  setInterval(() => {
    const el = document.getElementById('metricElapsed');
    if (el && activeWorkflowState.workflowStartTime && activeWorkflowState.state !== BotState.IDLE && activeWorkflowState.state !== BotState.COMPLETED) {
      const totalSec = Math.max(0, Math.floor((Date.now() - activeWorkflowState.workflowStartTime) / 1000));
      const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
      const secs = String(totalSec % 60).padStart(2, '0');
      el.textContent = `${mins}m ${secs}s`;
    }
  }, 1000);

  document.getElementById('btnPanelChangeSlot')?.addEventListener('click', () => {
    chrome.runtime.sendMessage({
      type: MessageTypes.CHANGE_SLOT_REQUESTED,
      payload: {
        currentDate: activeWorkflowState.rawDate,
        currentTime: activeWorkflowState.selectedTime
      }
    });
  });

  btnOpenAddProfileModal.addEventListener('click', () => {
    openProfileModal();
  });

  btnCloseModal.addEventListener('click', () => {
    profileModal.style.display = 'none';
  });

  btnCancelProfile.addEventListener('click', () => {
    profileModal.style.display = 'none';
  });

  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    await saveProfileFromForm();
  });

  btnExportProfiles.addEventListener('click', exportProfiles);
  btnImportProfiles.addEventListener('click', () => importFileInput.click());
  importFileInput.addEventListener('change', importProfiles);

  btnClearLogs.addEventListener('click', async () => {
    await chrome.storage.local.set({ [StorageKeys.AUDIT_LOGS]: [] });
    logsContainer.innerHTML = '<div class="empty-state">No logs recorded.</div>';
  });

  settingsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    await saveSettings();
  });
}

function applyStateUpdate(state) {
  activeWorkflowState = { ...activeWorkflowState, ...state };

  // Update Global Badge
  globalBadge.textContent = activeWorkflowState.state;
  globalBadge.className = 'badge';
  switch (activeWorkflowState.state) {
    case BotState.IDLE: globalBadge.classList.add('badge-idle'); break;
    case BotState.READY: globalBadge.classList.add('badge-ready'); break;
    case BotState.RUNNING: globalBadge.classList.add('badge-running'); break;
    case BotState.CHECKING: globalBadge.classList.add('badge-checking'); break;
    case BotState.SLOT_DETECTED:
    case BotState.CALENDAR_SELECTION: globalBadge.classList.add('badge-slot'); break;
    case BotState.VERIFICATION_REQUIRED:
    case BotState.USER_ACTION_REQUIRED: globalBadge.classList.add('badge-verification'); break;
    case BotState.PAYMENT_PENDING: globalBadge.classList.add('badge-payment'); break;
    case BotState.COMPLETED: globalBadge.classList.add('badge-completed'); break;
    case BotState.RATE_LIMITED: globalBadge.classList.add('badge-rate-limited'); break;
    case BotState.FAILED: globalBadge.classList.add('badge-failed'); break;
    default: globalBadge.classList.add('badge-idle');
  }

  // Update Buttons
  const isRunning = [BotState.RUNNING, BotState.CHECKING, BotState.CALENDAR_SELECTION].includes(activeWorkflowState.state);
  const isPaused = [BotState.PAUSED, BotState.VERIFICATION_REQUIRED, BotState.USER_ACTION_REQUIRED, BotState.RATE_LIMITED].includes(activeWorkflowState.state);

  btnStart.disabled = isRunning || isPaused;
  btnPause.disabled = !isRunning;
  btnResume.disabled = !isPaused;
  btnStop.disabled = activeWorkflowState.state === BotState.IDLE;
  btnRetry.disabled = activeWorkflowState.state !== BotState.FAILED;

  // Update Metrics
  metricAccount.textContent = activeWorkflowState.activeProfileName || 'None';
  stepperAccountName.textContent = activeWorkflowState.activeProfileName ? `Active: ${activeWorkflowState.activeProfileName}` : 'No account running';
  metricCentre.textContent = activeWorkflowState.selectedCentre || '-';
  metricDate.textContent = activeWorkflowState.selectedDate || '-';
  metricLastCheck.textContent = activeWorkflowState.lastCheckTimestamp ? new Date(activeWorkflowState.lastCheckTimestamp).toLocaleTimeString() : 'Never';
  const metricTab = document.getElementById('metricTab');
  if (metricTab) metricTab.textContent = activeWorkflowState.connectedTabTitle || 'Active Browser Tab';

  const metricElapsed = document.getElementById('metricElapsed');
  if (metricElapsed) {
    if (activeWorkflowState.workflowStartTime && activeWorkflowState.state !== BotState.IDLE) {
      const totalSec = Math.max(0, Math.floor((Date.now() - activeWorkflowState.workflowStartTime) / 1000));
      const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
      const secs = String(totalSec % 60).padStart(2, '0');
      metricElapsed.textContent = `${mins}m ${secs}s`;
    } else {
      metricElapsed.textContent = '00m 00s';
    }
  }

  const metricError = document.getElementById('metricError');
  if (metricError) {
    metricError.textContent = activeWorkflowState.lastError || 'None';
    metricError.style.color = activeWorkflowState.lastError ? 'var(--danger)' : 'var(--text-main)';
  }

  const confCard = document.getElementById('confirmationSummaryCard');
  const confBody = document.getElementById('confirmationSummaryBody');
  if (confCard && confBody) {
    if (activeWorkflowState.lastConfirmation) {
      const c = activeWorkflowState.lastConfirmation;
      confCard.style.display = 'block';
      confBody.innerHTML = `
        <div><strong>Reference:</strong> ${escapeHtml(c.reference)}</div>
        <div><strong>Applicant:</strong> ${escapeHtml(c.name)} (${escapeHtml(c.passport)})</div>
        <div><strong>Slot:</strong> ${escapeHtml(c.date || '-')} @ ${escapeHtml(c.time || '-')} (${escapeHtml(c.centre || '-')})</div>
      `;
    } else {
      confCard.style.display = 'none';
    }
  }

  // Slot Review Card
  const slotReviewCard = document.getElementById('slotReviewCard');
  const slotReviewDate = document.getElementById('slotReviewDate');
  const slotReviewTime = document.getElementById('slotReviewTime');
  if (slotReviewCard && (activeWorkflowState.rawDate || activeWorkflowState.selectedDate)) {
    slotReviewCard.style.display = 'block';
    slotReviewDate.textContent = activeWorkflowState.rawDate || activeWorkflowState.selectedDate;
    slotReviewTime.textContent = activeWorkflowState.selectedTime || '09:00 AM';
  } else if (slotReviewCard) {
    slotReviewCard.style.display = 'none';
  }

  // Update Stepper
  updateStepper(activeWorkflowState.currentStage);

  // Update Verification Alert Banner
  if (activeWorkflowState.state === BotState.VERIFICATION_REQUIRED || activeWorkflowState.state === BotState.USER_ACTION_REQUIRED) {
    const alertTitleEl = document.getElementById('alertTitle');
    const alertMsgEl = document.getElementById('alertMessage');
    if (alertTitleEl) alertTitleEl.textContent = activeWorkflowState.alertTitle || 'Human Action Required!';
    if (alertMsgEl) alertMsgEl.textContent = activeWorkflowState.alertMessage || 'Please complete the required verification or login on the active visa page, then click Resume.';
    verificationAlertBanner.style.display = 'flex';
  } else {
    verificationAlertBanner.style.display = 'none';
  }

  // Render Queue & refresh profile live statuses
  renderQueue(activeWorkflowState.queue || []);
  renderProfilesList();
}

function updateStepper(currentStage) {
  const stageOrder = ['INIT', 'CONFIG', 'AVAILABILITY', 'CALENDAR', 'VERIFICATION', 'DETAILS', 'UPLOAD', 'PAYMENT', 'CONFIRMED'];
  const currentIndex = stageOrder.indexOf(currentStage);

  document.querySelectorAll('.step-item').forEach(item => {
    const stepName = item.dataset.step;
    const stepIndex = stageOrder.indexOf(stepName);
    item.classList.remove('active', 'completed');
    if (currentIndex <= 0) {
      if (stepIndex === 0) item.classList.add('active');
    } else if (stepIndex < currentIndex) {
      item.classList.add('completed');
    } else if (stepIndex === currentIndex) {
      item.classList.add('active');
    }
  });
}

function handleNotification(notification) {
  if (notification.type === 'slot') {
    playAlertTone('slot');
  } else if (notification.type === 'verification' || notification.type === 'rate_limit') {
    playAlertTone('alert');
  }
}

function renderQueue(queue) {
  if (!queue || queue.length === 0) {
    queueList.innerHTML = '<div class="empty-state">No accounts currently active or queued.</div>';
    return;
  }

  queueList.innerHTML = queue.map((item, idx) => `
    <div class="profile-card">
      <div class="profile-info">
        <h4>${idx === 0 ? '▶ ' : '⏳ '}${escapeHtml(item.name)}</h4>
        <div class="profile-details">Centre: ${escapeHtml(item.centre)} | Category: ${escapeHtml(item.category)}</div>
      </div>
      <div>
        <span class="badge ${idx === 0 ? 'badge-running' : 'badge-idle'}">${escapeHtml(item.status || 'Queued')}</span>
      </div>
    </div>
  `).join('');
}

// Profile CRUD
async function loadProfiles() {
  const result = await chrome.storage.local.get(StorageKeys.PROFILES);
  currentProfiles = result[StorageKeys.PROFILES] || [];
  profileCountBadge.textContent = currentProfiles.length;
  renderProfilesList();
}

function renderProfilesList() {
  if (currentProfiles.length === 0) {
    profilesContainer.innerHTML = '<div class="empty-state">No profiles yet. Click "+ Add Profile" to create one.</div>';
    return;
  }

  const statuses = activeWorkflowState.accountStatuses || {};
  profilesContainer.innerHTML = currentProfiles.map(p => {
    const st = statuses[p.id] || {};
    const checkedStr = st.lastChecked ? new Date(st.lastChecked).toLocaleTimeString() : 'Never';
    const statusLine = st.step
      ? `Step: ${escapeHtml(st.step)} • ${escapeHtml(st.availability || st.state || 'Idle')} • Checked: ${checkedStr}${st.error ? ' • Err: ' + escapeHtml(st.error) : ''}`
      : `Pref: ${escapeHtml(p.dateMin || 'Any')} to ${escapeHtml(p.dateMax || p.targetMonth || 'Any')}`;

    return `
    <div class="profile-card">
      <div class="profile-info">
        <h4>
          ${p.enabled ? '🟢' : '⚪'} ${escapeHtml(p.label)}
          <span class="badge badge-idle" style="font-size: 9px; padding: 2px 6px;">${escapeHtml(p.passport)}</span>
        </h4>
        <div class="profile-details">
          ${escapeHtml(p.centre)} • ${escapeHtml(p.category)}${p.subCategory ? ' / ' + escapeHtml(p.subCategory) : ''} • ${escapeHtml(p.apptType || 'Normal')}
        </div>
        <div class="profile-details" style="font-size: 10px; color: var(--info);">
          ${statusLine}
        </div>
      </div>
      <div class="profile-actions">
        <button class="btn btn-sm btn-primary btn-run-prof" data-id="${p.id}" title="Run only this profile">▶</button>
        <button class="btn btn-sm btn-outline btn-fill-prof" data-id="${p.id}" title="Autofill open form with this profile">📝</button>
        <button class="btn btn-sm btn-outline btn-toggle-prof" data-id="${p.id}">
          ${p.enabled ? 'Disable' : 'Enable'}
        </button>
        <button class="btn btn-sm btn-outline btn-edit-prof" data-id="${p.id}">Edit</button>
        <button class="btn btn-sm btn-danger btn-delete-prof" data-id="${p.id}">✕</button>
      </div>
    </div>
  `;
  }).join('');

  profilesContainer.querySelectorAll('.btn-run-prof').forEach(b => {
    b.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: MessageTypes.START, payload: { profileId: b.dataset.id } });
      document.querySelector('.tab-btn[data-tab="tab-dashboard"]')?.click();
    });
  });
  profilesContainer.querySelectorAll('.btn-fill-prof').forEach(b => {
    b.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: MessageTypes.AUTOFILL_FORM, payload: { profileId: b.dataset.id } });
    });
  });
  profilesContainer.querySelectorAll('.btn-toggle-prof').forEach(b => {
    b.addEventListener('click', () => toggleProfile(b.dataset.id));
  });
  profilesContainer.querySelectorAll('.btn-edit-prof').forEach(b => {
    b.addEventListener('click', () => editProfile(b.dataset.id));
  });
  profilesContainer.querySelectorAll('.btn-delete-prof').forEach(b => {
    b.addEventListener('click', () => deleteProfile(b.dataset.id));
  });
}

const EXTENDED_PROFILE_FIELDS = [
  ['profNationalId', 'nationalId'],
  ['profPassportType', 'passportType'],
  ['profPassportIssueCountry', 'passportIssueCountry'],
  ['profTravelDate', 'travelDate'],
  ['profAddressLine1', 'addressLine1'],
  ['profAddressLine2', 'addressLine2'],
  ['profAddressCountry', 'addressCountry'],
  ['profAddressCity', 'addressCity'],
  ['profPostalCode', 'postalCode'],
  ['profEmployerName', 'employerName'],
  ['profEmployerPhone', 'employerPhone'],
  ['profEmployerAddress', 'employerAddress'],
  ['profOccupation', 'occupation'],
  ['profPurposeOfJourney', 'purposeOfJourney'],
  ['profDestinationCountry', 'destinationCountry'],
  ['profSecondDestination', 'secondDestination'],
  ['profFirstEntryCountry', 'firstEntryCountry'],
  ['profEntriesRequested', 'entriesRequested'],
  ['profStayDurationDays', 'stayDurationDays'],
  ['profFingerprintStatus', 'fingerprintStatus'],
  ['profPreviousFingerprintDate', 'previousFingerprintDate'],
  ['profFinalDestCountry', 'finalDestCountry'],
  ['profFinalDestFrom', 'finalDestFrom'],
  ['profFinalDestTo', 'finalDestTo'],
  ['profArrivalDate', 'arrivalDate'],
  ['profDepartureDate', 'departureDate'],
  ['profInvitingType', 'invitingType'],
  ['profInvitingName', 'invitingName'],
  ['profInvitingCountry', 'invitingCountry'],
  ['profInvitingCity', 'invitingCity'],
  ['profInvitingZip', 'invitingZip'],
  ['profInvitingAddress', 'invitingAddress'],
  ['profInvitingEmail', 'invitingEmail'],
  ['profInvitingPhone', 'invitingPhone'],
  ['profInvitingFax', 'invitingFax'],
  ['profContactPersonName', 'contactPersonName'],
  ['profContactPersonSurname', 'contactPersonSurname'],
  ['profContactPersonCountry', 'contactPersonCountry'],
  ['profContactPersonCity', 'contactPersonCity'],
  ['profContactPersonZip', 'contactPersonZip'],
  ['profContactPersonAddress', 'contactPersonAddress'],
  ['profContactPersonPhone', 'contactPersonPhone'],
  ['profContactPersonEmail', 'contactPersonEmail'],
  ['profContactPersonFax', 'contactPersonFax'],
  ['profCostCoveredBy', 'costCoveredBy'],
  ['profMeansOfSupport', 'meansOfSupport'],
  ['profEuFamilyFirstName', 'euFamilyFirstName'],
  ['profEuFamilySurname', 'euFamilySurname'],
  ['profEuFamilyDob', 'euFamilyDob'],
  ['profEuFamilyNationality', 'euFamilyNationality'],
  ['profEuFamilyDocNo', 'euFamilyDocNo'],
  ['profEuFamilyRelationship', 'euFamilyRelationship']
];

function openProfileModal(profile = null) {
  document.getElementById('modalTitle').textContent = profile ? 'Edit Applicant Profile' : 'Add Applicant Profile';
  document.getElementById('profileId').value = profile ? profile.id : '';
  document.getElementById('profLabel').value = profile ? profile.label : '';
  document.getElementById('profPassport').value = profile ? profile.passport : '';
  document.getElementById('profFirstName').value = profile ? profile.firstName : '';
  document.getElementById('profLastName').value = profile ? profile.lastName : '';
  document.getElementById('profDob').value = profile ? profile.dob : '';
  document.getElementById('profNationality').value = profile ? profile.nationality : '';
  document.getElementById('profEmail').value = profile ? profile.email : '';
  document.getElementById('profPhone').value = profile ? profile.phone : '';
  document.getElementById('profRelationship').value = profile ? (profile.relationship || '') : '';
  document.getElementById('profSurnameAtBirth').value = profile ? (profile.surnameAtBirth || '') : '';
  document.getElementById('profPlaceOfBirth').value = profile ? (profile.placeOfBirth || '') : '';
  document.getElementById('profCountryOfBirth').value = profile ? (profile.countryOfBirth || '') : '';
  document.getElementById('profNationalityAtBirth').value = profile ? (profile.nationalityAtBirth || '') : '';
  document.getElementById('profGender').value = profile ? (profile.gender || '') : '';
  document.getElementById('profMaritalStatus').value = profile ? (profile.maritalStatus || '') : '';
  document.getElementById('profPassportIssuePlace').value = profile ? (profile.passportIssuePlace || '') : '';
  document.getElementById('profPassportIssueDate').value = profile ? (profile.passportIssueDate || '') : '';
  document.getElementById('profPassportExpiryDate').value = profile ? (profile.passportExpiryDate || '') : '';
  for (const [elId, prop] of EXTENDED_PROFILE_FIELDS) {
    const el = document.getElementById(elId);
    if (el) el.value = profile ? (profile[prop] || '') : '';
  }
  document.getElementById('profCentre').value = profile ? profile.centre : '';
  document.getElementById('profCategory').value = profile ? profile.category : '';
  document.getElementById('profSubCategory').value = profile ? (profile.subCategory || '') : '';
  document.getElementById('profApptType').value = profile ? (profile.apptType || 'Normal') : 'Normal';
  document.getElementById('profTargetMonth').value = profile ? (profile.targetMonth || '') : '';
  document.getElementById('profDateMin').value = profile ? (profile.dateMin || '') : '';
  document.getElementById('profDateMax').value = profile ? (profile.dateMax || '') : '';

  profileModal.style.display = 'flex';
}

async function saveProfileFromForm() {
  const id = document.getElementById('profileId').value || 'prof_' + Date.now();
  const existingIdx = currentProfiles.findIndex(p => p.id === id);

  const profileData = {
    id,
    enabled: existingIdx >= 0 ? currentProfiles[existingIdx].enabled : true,
    label: document.getElementById('profLabel').value.trim(),
    passport: document.getElementById('profPassport').value.trim().toUpperCase(),
    firstName: document.getElementById('profFirstName').value.trim(),
    lastName: document.getElementById('profLastName').value.trim(),
    dob: document.getElementById('profDob').value,
    nationality: document.getElementById('profNationality').value.trim(),
    email: document.getElementById('profEmail').value.trim(),
    phone: document.getElementById('profPhone').value.trim(),
    relationship: document.getElementById('profRelationship').value.trim(),
    surnameAtBirth: document.getElementById('profSurnameAtBirth').value.trim(),
    placeOfBirth: document.getElementById('profPlaceOfBirth').value.trim(),
    countryOfBirth: document.getElementById('profCountryOfBirth').value.trim(),
    nationalityAtBirth: document.getElementById('profNationalityAtBirth').value.trim(),
    gender: document.getElementById('profGender').value,
    maritalStatus: document.getElementById('profMaritalStatus').value,
    passportIssuePlace: document.getElementById('profPassportIssuePlace').value.trim(),
    passportIssueDate: document.getElementById('profPassportIssueDate').value,
    passportExpiryDate: document.getElementById('profPassportExpiryDate').value,
    centre: document.getElementById('profCentre').value.trim(),
    category: document.getElementById('profCategory').value.trim(),
    subCategory: document.getElementById('profSubCategory').value.trim(),
    apptType: document.getElementById('profApptType').value,
    targetMonth: document.getElementById('profTargetMonth').value,
    dateMin: document.getElementById('profDateMin').value,
    dateMax: document.getElementById('profDateMax').value,
    lastUpdated: new Date().toISOString()
  };

  for (const [elId, prop] of EXTENDED_PROFILE_FIELDS) {
    const el = document.getElementById(elId);
    if (el) profileData[prop] = el.value.trim();
  }

  if (existingIdx >= 0) {
    currentProfiles[existingIdx] = profileData;
  } else {
    currentProfiles.push(profileData);
  }

  await chrome.storage.local.set({ [StorageKeys.PROFILES]: currentProfiles });
  profileModal.style.display = 'none';
  await loadProfiles();
}

async function toggleProfile(id) {
  const prof = currentProfiles.find(p => p.id === id);
  if (prof) {
    prof.enabled = !prof.enabled;
    await chrome.storage.local.set({ [StorageKeys.PROFILES]: currentProfiles });
    renderProfilesList();
  }
}

function editProfile(id) {
  const prof = currentProfiles.find(p => p.id === id);
  if (prof) openProfileModal(prof);
}

async function deleteProfile(id) {
  if (confirm('Delete this applicant profile?')) {
    currentProfiles = currentProfiles.filter(p => p.id !== id);
    await chrome.storage.local.set({ [StorageKeys.PROFILES]: currentProfiles });
    await loadProfiles();
  }
}

function exportProfiles() {
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(currentProfiles, null, 2));
  const dlAnchor = document.createElement('a');
  dlAnchor.setAttribute("href", dataStr);
  dlAnchor.setAttribute("download", `visa_assistant_profiles_${Date.now()}.json`);
  document.body.appendChild(dlAnchor);
  dlAnchor.click();
  dlAnchor.remove();
}

function importProfiles(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (!Array.isArray(parsed)) throw new Error('File must contain an array of profiles');
      currentProfiles = parsed;
      await chrome.storage.local.set({ [StorageKeys.PROFILES]: currentProfiles });
      await loadProfiles();
      alert(`Imported ${currentProfiles.length} profiles successfully!`);
    } catch (err) {
      alert('Failed to import profiles: ' + err.message);
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}

// Settings
async function loadSettings() {
  const result = await chrome.storage.local.get(StorageKeys.SETTINGS);
  currentSettings = { ...DefaultSettings, ...(result[StorageKeys.SETTINGS] || {}) };

  document.getElementById('settingPollInterval').value = currentSettings.pollIntervalSeconds;
  document.getElementById('settingBackoff').value = currentSettings.backoffBaseSeconds;
  document.getElementById('settingEarliestDate').checked = currentSettings.preferredDateEarliest;
  document.getElementById('settingRequireManualPayment').checked = currentSettings.requireManualPayment;
  document.getElementById('settingAlertSound').checked = currentSettings.alertSoundEnabled;
}

async function saveSettings() {
  currentSettings = {
    pollIntervalSeconds: parseInt(document.getElementById('settingPollInterval').value, 10) || 15,
    backoffBaseSeconds: parseInt(document.getElementById('settingBackoff').value, 10) || 60,
    preferredDateEarliest: document.getElementById('settingEarliestDate').checked,
    requireManualPayment: document.getElementById('settingRequireManualPayment').checked,
    alertSoundEnabled: document.getElementById('settingAlertSound').checked
  };

  await chrome.storage.local.set({ [StorageKeys.SETTINGS]: currentSettings });
  alert('Settings saved successfully!');
}

// Audit Logs
async function loadLogs() {
  const result = await chrome.storage.local.get(StorageKeys.AUDIT_LOGS);
  const logs = result[StorageKeys.AUDIT_LOGS] || [];
  if (logs.length === 0) {
    logsContainer.innerHTML = '<div class="empty-state">No logs recorded.</div>';
    return;
  }
  logsContainer.innerHTML = '';
  logs.forEach(log => renderLogEntry(log, false));
}

function renderLogEntry(log, prepend = true) {
  const emptyState = logsContainer.querySelector('.empty-state');
  if (emptyState) emptyState.remove();

  const row = document.createElement('div');
  row.className = `log-row log-${log.level || 'INFO'}`;
  const time = new Date(log.timestamp).toLocaleTimeString();
  row.innerHTML = `
    <span class="log-time">[${time}]</span>
    <span class="log-msg"><strong>[${escapeHtml(log.stage || 'GEN')}]</strong> ${escapeHtml(log.message)}</span>
  `;

  if (prepend && logsContainer.firstChild) {
    logsContainer.insertBefore(row, logsContainer.firstChild);
  } else {
    logsContainer.appendChild(row);
  }
}

async function refreshStateFromBackground() {
  try {
    const res = await chrome.runtime.sendMessage({ type: MessageTypes.GET_STATUS });
    if (res && res.payload) {
      applyStateUpdate(res.payload);
    }
  } catch (err) {
    console.debug('Background worker waking or not responding yet:', err);
  }
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
