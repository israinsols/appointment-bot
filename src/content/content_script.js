/**
 * Content Script for Visa Appointment Assistant
 * Adapted for BLS Spain Pakistan (https://appointment.thespainvisa.com) & Mock Portal.
 * Supports visible-only DOM resolution, label-based matching (for randomized BLS IDs),
 * Choices.js / Kendo UI dropdowns, Flatpickr / Kendo calendars, and strict safety gates.
 */

(function () {
  if (window.__VISA_BOT_INTERVAL) {
    clearInterval(window.__VISA_BOT_INTERVAL);
    window.__VISA_BOT_INTERVAL = null;
  }

  function isExtensionValid() {
    try {
      return !!(typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id);
    } catch (e) {
      return false;
    }
  }

  function safeSendMessage(msg) {
    if (!isExtensionValid()) {
      if (window.__VISA_BOT_INTERVAL) {
        clearInterval(window.__VISA_BOT_INTERVAL);
        window.__VISA_BOT_INTERVAL = null;
      }
      return;
    }
    try {
      const p = chrome.runtime.sendMessage(msg);
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    } catch (err) {
      if (window.__VISA_BOT_INTERVAL) {
        clearInterval(window.__VISA_BOT_INTERVAL);
        window.__VISA_BOT_INTERVAL = null;
      }
    }
  }

  const IS_TOP_FRAME = (window === window.top);
  let isBotActive = false;
  let lastReportedState = null;
  let currentWorkflowStage = 'INIT';
  let activeSelectedDate = null;
  let activeSelectedTime = null;

  const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const MessageTypes = {
    SLOT_FOUND: 'SLOT_FOUND',
    NO_SLOTS: 'NO_SLOTS',
    NO_SLOTS_IN_DEADLINE: 'NO_SLOTS_IN_DEADLINE',
    DATE_SELECTED: 'DATE_SELECTED',
    SLOT_DISAPPEARED: 'SLOT_DISAPPEARED',
    VERIFICATION_TRIGGERED: 'VERIFICATION_TRIGGERED',
    DOCUMENT_UPLOAD_READY: 'DOCUMENT_UPLOAD_READY',
    PAYMENT_PAGE_DETECTED: 'PAYMENT_PAGE_DETECTED',
    BOOKING_CONFIRMED: 'BOOKING_CONFIRMED',
    RATE_LIMIT_DETECTED: 'RATE_LIMIT_DETECTED',
    SESSION_EXPIRED: 'SESSION_EXPIRED',
    ERROR_ENCOUNTERED: 'ERROR_ENCOUNTERED',
    CHANGE_SLOT_REQUESTED: 'CHANGE_SLOT_REQUESTED'
  };

  const Selectors = {
    loadingOverlay: '#global-overlay, #global-loader, .k-loading-mask, .k-loading-image, .preloader, .spinner-overlay, .spinner-border, .spinner-grow, .loading-spinner, .loader-overlay, .loading-overlay, [aria-busy="true"]',

    centreSelect: 'select[name*="centre" i], select[name*="center" i], select[name*="location" i], #centreId, #Location, #centre',
    categorySelect: 'select[name*="visa_type" i], select[name*="visatype" i], #VisaType, #category',
    subCategorySelect: 'select[name*="subtype" i], select[name*="sub_type" i], select[name*="subcategory" i], #VisaSubType, #subCategory',
    apptTypeSelect: 'select[name*="appointment_type" i], select[name*="appointmentfor" i], select[name*="category" i], #AppointmentType',
    submitParamsBtn: 'button[id*="btnSubmit" i], button[type="submit"], input[type="submit"], .btn-check-availability, #btnCheckAvailability',

    slotAvailableBadge: '.slot-available, .badge-available, [data-slot-available="true"], .available-slot, .slot-open',
    noSlotAlert: '.no-slots, #noSlotMsg, .no-availability, .validation-summary, #validation-summary',

    calendarContainer: '.flatpickr-calendar, .k-calendar, .datepicker, .calendar, #calendar, .ui-datepicker, .portal-calendar, #calendarSection',
    calendarMonthHeader: '.flatpickr-current-month, .k-header .k-nav-fast, .ui-datepicker-title, .month-header, .datepicker-switch, .cur-month, .cal-header-title, #calMonthTitle',
    calendarPrevBtn: '.flatpickr-prev-month, .k-nav-prev, .ui-datepicker-prev, .prev, .datepicker-prev, .cal-prev-btn, #calPrevBtn',
    calendarNextBtn: '.flatpickr-next-month, .k-nav-next, .ui-datepicker-next, .next, .datepicker-next, .cal-next-btn, #calNextBtn',
    availableDates: '.flatpickr-day:not(.flatpickr-disabled):not(.prevMonthDay):not(.nextMonthDay), .k-calendar td:not(.k-state-disabled):not(.k-disabled):not(.k-other-month) a.k-link, td.available:not(.disabled), td:not(.disabled):not(.ui-state-disabled) a, .day.available:not(.disabled), [data-date-available="true"], .cal-cell.available',
    disabledDates: '.flatpickr-day.flatpickr-disabled, .k-calendar td.k-state-disabled, .k-calendar td.k-disabled, td.disabled, td.ui-state-disabled, .day.disabled, [data-date-available="false"]',
    appointmentDateInput: 'input[name*="appointmentdate" i], input[id*="appointmentdate" i], #AppointmentDate',
    appointmentSlotSelect: 'select[name*="appointmentslot" i], select[name*="slot" i], select[id*="slot" i], #AppointmentSlot',
    timeSlotRadio: 'input[name="timeSlot"], input[name="time_slot"], input[name*="Slot" i]:not(select), .time-slot-btn, .time-slot-option, .slot-item:not(.disabled)',
    confirmSlotBtn: '#btnConfirmSlot, .btn-confirm-slot, button[id*="bookAppointment" i], button[id*="btnSubmit" i]',

    firstNameInput: 'input[name*="firstname" i], input[name*="first_name" i], #FirstName, #firstName',
    lastNameInput: 'input[name*="lastname" i], input[name*="last_name" i], #LastName, #lastName',
    passportInput: 'input[name*="passport" i], #PassportNo, #passport_number, #passport',
    dobInput: 'input[name*="dob" i], input[name*="birth" i], #DateOfBirth, #dob',
    nationalityInput: 'select[name*="nationality" i], input[name*="nationality" i], #Nationality',
    emailInput: 'input[name*="email" i], #Email, #email',
    phoneInput: 'input[name*="phone" i], input[name*="mobile" i], #Phone, #Mobile, #phone',
    submitDetailsBtn: 'button[id*="submitDetails" i], button[name*="submitDetails" i], #btnSaveApplicant, #btnNextStep',

    fileInput: 'input[type="file"]',
    captchaFrame: 'iframe[src*="recaptcha/api2/bframe" i], iframe[src*="turnstile" i], iframe[src*="hcaptcha" i], .g-recaptcha:not([data-size="invisible"]), .cf-turnstile, #captcha, .captcha-box, #btnVerify',
    otpContainer: '.otp-section, #otpModal, input[name*="otp" i], #emailOtp, #smsOtp, #EmailOtp, #MobileOtp',

    paymentSection: '#paymentContainer, .payment-gateway, form[action*="pay" i], .checkout-container, #btnMakePayment, #paymentForm',
    confirmationBox: '.booking-confirmation, .appointment-success, #bookingReference, .ref-number, #confirmationCard, .appointment-letter'
  };

  const LabelKeywords = {
    centre: ['location', 'centre', 'center', 'jurisdiction', 'application centre'],
    category: ['visa type', 'visa category'],
    subCategory: ['visa sub type', 'visa sub-type', 'sub type', 'subtype'],
    apptType: ['category', 'appointment type', 'appointment category', 'service type'],
    appointmentDate: ['appointment date'],
    appointmentSlot: ['appointment slot', 'time slot'],
    firstName: ['first name', 'given name'],
    surname: ['surname (family name)', 'surname'],
    lastName: ['last name'],
    surnameAtBirth: ['surname at birth'],
    relationship: ['relationship with primary applicant', 'relationship'],
    placeOfBirth: ['place of birth'],
    countryOfBirth: ['country of birth'],
    gender: ['gender', 'sex'],
    maritalStatus: ['marital status'],
    passport: ['passport number', 'passport no', 'passport'],
    passportIssuePlace: ['passport issue place', 'place of issue', 'issue country', 'issued by'],
    passportIssueDate: ['passport issue date', 'date of issue', 'issue date'],
    passportExpiryDate: ['passport expiry date', 'valid until', 'expiry date', 'date of expiry'],
    dob: ['date of birth', 'birth date', 'dob'],
    nationality: ['current nationality', 'nationality', 'citizenship'],
    nationalityAtBirth: ['nationality at birth'],
    email: ['email', 'e-mail'],
    phone: ['phone', 'mobile', 'contact number']
  };

  class ContentPortalAdapter {
    isVisible(el) {
      if (!el) return false;
      if (el.closest && el.closest('.d-none, .modal:not(.show), .grecaptcha-badge, [hidden]')) {
        return false;
      }
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) {
        return false;
      }
      if (el.offsetParent === null && style.position !== 'fixed') {
        return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    }

    find(key, visibleOnly = false) {
      const sel = Selectors[key];
      if (!sel) return null;
      const matches = Array.from(document.querySelectorAll(sel));
      const visible = matches.find(el => this.isVisible(el));
      if (visible) return visible;
      return visibleOnly ? null : (matches[0] || null);
    }

    findAll(key) {
      const sel = Selectors[key];
      if (!sel) return [];
      return Array.from(document.querySelectorAll(sel)).filter(el => this.isVisible(el));
    }

    findFieldByLabel(keywords = [], requiredSection = null) {
      const labels = Array.from(document.querySelectorAll('label'));
      const normLabel = s => (s || '').toLowerCase().replace(/[*:\s]+/g, ' ').trim();

      // Build section markers in DOM order when section-scoped lookup is requested
      let sectionMarkers = null;
      if (requiredSection) {
        const SECTION_PATTERNS = [
          ['personal', /^1\.\s*personal/i],
          ['minor', /^2\.\s*in the case/i],
          ['passport', /^3\.\s*passport/i],
          ['address', /^4\.\s*address/i],
          ['residence', /^5\.\s*residence/i],
          ['employer', /^6\.\s*employer/i],
          ['travel', /^7\.\s*travel/i],
          ['prev_visa', /^8\.\s*previous/i],
          ['fingerprint', /^9\.\s*fingerprints/i],
          ['entry', /^10\.\s*entry/i],
          ['inviting_header', /^11\.\s*details/i],
          ['inviting_org', /^inviting company\/organization/i],
          ['contact_person', /^contact person details/i],
          ['cost', /^12\.\s*cost/i],
          ['eu_family', /^13\.\s*personal data/i],
          ['eu_rel', /^14\.\s*family relationship/i]
        ];
        sectionMarkers = [];
        const nodes = document.querySelectorAll('h1, h2, h3, h4, h5, h6, div, span, p, label, legend');
        for (const node of nodes) {
          if (node.children.length > 4) continue;
          if (node.querySelector && node.querySelector('input, select, textarea')) continue;
          const txt = (node.innerText || '').trim();
          if (!txt || txt.length > 180) continue;
          for (const [key, rx] of SECTION_PATTERNS) {
            if (rx.test(txt)) {
              sectionMarkers.push({ key, el: node });
              break;
            }
          }
        }
      }

      const getSectionForLabel = (label) => {
        if (!sectionMarkers || sectionMarkers.length === 0) return null;
        let current = null;
        for (const m of sectionMarkers) {
          if (label === m.el) return m.key;
          const pos = label.compareDocumentPosition(m.el);
          if (pos & Node.DOCUMENT_POSITION_PRECEDING) {
            current = m.key;
          }
        }
        return current;
      };

      const resolveControl = (label) => {
        const forId = label.getAttribute('for');
        if (forId) {
          const el = document.getElementById(forId);
          if (el && (this.isVisible(el) || el.closest('.choices, .k-dropdown, .k-dropdownlist'))) {
            return el;
          }
        }
        const searchIn = (node) => {
          if (!node) return null;
          const candidates = Array.from(node.querySelectorAll('input:not([type="hidden"]), select, textarea, .choices, .k-dropdown, .k-dropdownlist'));
          return candidates.find(el => this.isVisible(el) || el.closest('.choices, .k-dropdown, .k-dropdownlist')) || null;
        };
        const direct = searchIn(label.closest('.form-group, .mb-3, .col, [class*="col-"]'));
        if (direct) return direct;

        let parent = label.parentElement;
        for (let i = 0; i < 4 && parent; i++) {
          const found = searchIn(parent);
          if (found) return found;
          parent = parent.parentElement;
        }
        return null;
      };

      for (const pass of ['exact', 'includes']) {
        for (const label of labels) {
          if (!this.isVisible(label)) continue;
          if (requiredSection && sectionMarkers.length > 0 && getSectionForLabel(label) !== requiredSection) {
            continue;
          }
          const text = normLabel(label.innerText);
          if (!text) continue;

          const matched = pass === 'exact'
            ? keywords.some(kw => text === kw.toLowerCase())
            : keywords.some(kw => text.includes(kw.toLowerCase()));
          if (!matched) continue;

          const ctrl = resolveControl(label);
          if (ctrl) return ctrl;
        }
      }
      return null;
    }

    findSmartField(selectorKey, labelKey, sectionKey = null) {
      if (labelKey && LabelKeywords[labelKey]) {
        const byLabel = this.findFieldByLabel(LabelKeywords[labelKey], sectionKey);
        if (byLabel) return byLabel;
      }
      return selectorKey ? this.find(selectorKey) : null;
    }

    async setInputValue(el, value) {
      if (!el || value === undefined || value === null || value === '') return;
      el.focus();
      let finalVal = String(value);

      // Convert ISO YYYY-MM-DD to DD/MM/YYYY or MM/DD/YYYY if a text datepicker asks for it
      if (el.type !== 'date' && /^\d{4}-\d{2}-\d{2}$/.test(finalVal)) {
        const ph = (el.getAttribute('placeholder') || el.getAttribute('data-format') || '').toLowerCase();
        const [y, m, d] = finalVal.split('-');
        if (ph.includes('dd/mm/yyyy')) finalVal = `${d}/${m}/${y}`;
        else if (ph.includes('dd-mm-yyyy')) finalVal = `${d}-${m}-${y}`;
        else if (ph.includes('mm/dd/yyyy')) finalVal = `${m}/${d}/${y}`;
      }

      el.value = finalVal;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      el.style.backgroundColor = '#ecfdf5';
      el.style.color = '#0f172a';
      el.style.border = '1.5px solid #10b981';
      el.blur();
    }

    async fillSmartField(selectorKey, labelKey, value, sectionKey = null, fallbackKeywords = null, allowUnscopedFallback = false) {
      if (value === undefined || value === null || String(value).trim() === '') return false;
      let el = null;
      if (fallbackKeywords) {
        el = this.findFieldByLabel(fallbackKeywords, sectionKey);
        if (!el && allowUnscopedFallback) {
          el = this.findFieldByLabel(fallbackKeywords, null);
        }
        if (!el && selectorKey) {
          el = this.find(selectorKey, true);
        }
      } else {
        el = this.findSmartField(selectorKey, labelKey, sectionKey);
      }
      if (!el) return false;
      if (el.tagName === 'SELECT' || el.classList?.contains('choices') || el.classList?.contains('k-dropdown') || el.classList?.contains('k-dropdownlist') || el.closest?.('.k-dropdown, .k-dropdownlist')) {
        await this.selectDropdownValue(el, value);
      } else {
        await this.setInputValue(el, value);
      }
      return true;
    }

    matchesOptionText(optionText, targetVal) {
      const norm = s => String(s || '').toLowerCase().replace(/[\/\-_]+/g, ' ').replace(/\s+/g, ' ').trim();
      const o = norm(optionText);
      const t = norm(targetVal);
      if (!o || !t || o === 'select' || o === 'please select') return false;
      if (o === t) return true;

      const aliases = {
        pakistani: ['pakistan', 'pakistani'],
        pakistan: ['pakistan', 'pakistani'],
        spanish: ['spain', 'spanish'],
        spain: ['spain', 'spanish'],
        male: ['male', 'm'],
        female: ['female', 'f'],
        single: ['single', 'unmarried'],
        ordinary: ['ordinary', 'ordinary passport', 'regular'],
        tourism: ['tourism', 'tourist'],
        applicant: ['by the applicant himself/herself', 'by the applicant', 'applicant', 'self']
      };
      const candidates = aliases[t] || [t];
      for (const c of candidates) {
        if (o === c) return true;
        const escaped = c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp(`\\b${escaped}\\b`, 'i').test(o)) return true;
      }
      const firstPart = t.split(' ')[0];
      return firstPart.length >= 5 && o.includes(firstPart);
    }

    findBestOption(items, getText, value) {
      const norm = s => String(s || '').toLowerCase().replace(/[\/\-_]+/g, ' ').replace(/\s+/g, ' ').trim();
      const t = norm(value);
      const exact = items.find(i => norm(getText(i)) === t);
      if (exact) return exact;
      return items.find(i => this.matchesOptionText(getText(i), value));
    }

    async selectDropdownValue(el, value) {
      if (!el || !value) return false;

      // Support Choices.js (used on appointment.thespainvisa.com)
      const choicesWrap = el.classList?.contains('choices') ? el : el.closest?.('.choices');
      if (choicesWrap) {
        const selectedChoice = choicesWrap.querySelector('.choices__item--selectable');
        if (selectedChoice && this.matchesOptionText(selectedChoice.innerText, value)) return false;
        const inner = choicesWrap.querySelector('.choices__inner');
        if (inner) inner.click();
        await new Promise(r => setTimeout(r, 150));
        const items = Array.from(choicesWrap.querySelectorAll('.choices__item--choice'));
        const choice = this.findBestOption(items, i => i.innerText, value);
        if (choice) {
          choice.click();
          return true;
        }
      }

      // Support Kendo UI DropDownList (used on BLS ASP.NET MVC)
      const kendoWrap = (el.classList?.contains('k-dropdown') || el.classList?.contains('k-dropdownlist'))
        ? el
        : el.closest?.('.k-dropdown, .k-dropdownlist');
      if (kendoWrap) {
        const selectedText = kendoWrap.querySelector('.k-input-value-text, .k-input-inner, .k-input');
        if (selectedText && this.matchesOptionText(selectedText.innerText, value)) return false;
        kendoWrap.click();
        await new Promise(r => setTimeout(r, 200));
        const popups = Array.from(document.querySelectorAll('.k-animation-container .k-item, .k-list-container .k-item, .k-list-item'));
        const visibleItems = popups.filter(i => this.isVisible(i));
        const item = this.findBestOption(visibleItems, i => i.innerText, value);
        if (item) {
          item.click();
          return true;
        }
      }

      // Standard <select>
      const selectEl = el.options ? el : (el.querySelector && el.querySelector('select'));
      if (selectEl && selectEl.options) {
        const options = Array.from(selectEl.options);
        const match = this.findBestOption(options, o => o.text, value) ||
                      this.findBestOption(options, o => o.value, value);
        if (match) {
          const current = options[selectEl.selectedIndex];
          if (current && (
            this.matchesOptionText(current.text, value) ||
            this.matchesOptionText(current.value, value)
          )) return false;
          selectEl.value = match.value;
          selectEl.selectedIndex = options.indexOf(match);
          selectEl.dispatchEvent(new Event('input', { bubbles: true }));
          selectEl.dispatchEvent(new Event('change', { bubbles: true }));
          selectEl.style.backgroundColor = '#ecfdf5';
          selectEl.style.color = '#0f172a';
          selectEl.style.border = '1.5px solid #10b981';
          return true;
        }
      }
      return false;
    }
  }

  const adapter = new ContentPortalAdapter();

  function extractCellDateISO(cell) {
    if (!cell) return null;

    const dataDate = cell.getAttribute('data-date');
    if (dataDate && /^\d{4}-\d{2}-\d{2}$/.test(dataDate.trim())) {
      return dataDate.trim();
    }

    // 2. Kendo Calendar data-value="YYYY/M/D" (0-indexed month)
    const dataValue = cell.getAttribute('data-value') || cell.closest?.('td')?.getAttribute('data-value');
    if (dataValue && /^\d{4}\/\d{1,2}\/\d{1,2}$/.test(dataValue.trim())) {
      const [y, monthZero, d] = dataValue.trim().split('/').map(Number);
      if (monthZero >= 0 && monthZero <= 11 && d >= 1 && d <= 31) {
        return `${y}-${String(monthZero + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      }
    }

    // 3. Flatpickr aria-label or Kendo link title (e.g. "Wednesday, December 16, 2026")
    const dateTitle = cell.getAttribute('aria-label') || cell.getAttribute('title');
    if (dateTitle) {
      const parsed = new Date(dateTitle);
      if (!isNaN(parsed.getTime())) {
        const y = parsed.getFullYear();
        const m = String(parsed.getMonth() + 1).padStart(2, '0');
        const d = String(parsed.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
      }
    }

    return cell.getAttribute('data-day') || cell.innerText.trim();
  }

  function areApplicantFieldsValid() {
    const fn = adapter.findSmartField('firstNameInput', 'firstName')?.value?.trim();
    const ln = adapter.findSmartField('lastNameInput', 'lastName')?.value?.trim();
    const pass = adapter.findSmartField('passportInput', 'passport')?.value?.trim();
    const dob = adapter.findSmartField('dobInput', 'dob')?.value?.trim();
    const email = adapter.findSmartField('emailInput', 'email')?.value?.trim();
    const phone = adapter.findSmartField('phoneInput', 'phone')?.value?.trim();

    return !!(
      activeSelectedDate &&
      activeSelectedTime &&
      fn &&
      ln &&
      pass && pass.length >= 5 &&
      dob &&
      email && email.includes('@') &&
      phone && phone.length >= 7
    );
  }

  function renderAppointmentSummaryBanner(date, time, centre, category) {
    let summaryBox = document.getElementById('visaBotAppointmentSummary');
    if (!summaryBox) {
      summaryBox = document.createElement('div');
      summaryBox.id = 'visaBotAppointmentSummary';
      summaryBox.className = 'visa-bot-summary-card';
      const firstInput = adapter.findSmartField('firstNameInput', 'firstName');
      const formSec = document.getElementById('applicantFormSection') ||
                      firstInput?.closest('form') ||
                      document.body;
      formSec.insertBefore(summaryBox, formSec.firstChild);
    }
    summaryBox.innerHTML = `
      <div style="background: #eff6ff; border: 2px solid #3b82f6; border-radius: 8px; padding: 14px 18px; margin-bottom: 20px; font-family: -apple-system, sans-serif;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
          <h4 style="margin: 0; color: #1e3a8a; font-size: 15px; display: flex; align-items: center; gap: 6px;">
            <span>📋</span> Selected Appointment Slot (Review Before Payment)
          </h4>
          <button id="btnBotChangeSlot" type="button" style="background: #ffffff; border: 1px solid #3b82f6; color: #1d4ed8; padding: 5px 12px; border-radius: 4px; cursor: pointer; font-size: 12px; font-weight: bold;">
            ✏️ Change Date / Time
          </button>
        </div>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; font-size: 13px; color: #1e293b;">
          <div><strong>📅 Date:</strong> <span style="color: #059669; font-weight: 700;">${date || 'Not Selected'}</span></div>
          <div><strong>⏰ Time Slot:</strong> <span style="color: #059669; font-weight: 700;">${time || 'Not Selected'}</span></div>
          <div><strong>📍 Visa Centre:</strong> <span>${centre || '-'}</span></div>
          <div><strong>🛂 Category:</strong> <span>${category || '-'}</span></div>
        </div>
      </div>
    `;

    document.getElementById('btnBotChangeSlot')?.addEventListener('click', () => {
      safeSendMessage({
        type: MessageTypes.CHANGE_SLOT_REQUESTED,
        payload: {
          currentDate: activeSelectedDate,
          currentTime: activeSelectedTime
        }
      });
    });
  }

  function renderDeadlineAlert(message) {
    let alertBox = document.getElementById('visaBotDeadlineAlert');
    if (!alertBox) {
      alertBox = document.createElement('div');
      alertBox.id = 'visaBotDeadlineAlert';
      alertBox.className = 'alert-danger';
      const formSec = document.getElementById('applicantFormSection') ||
                      adapter.find('calendarContainer') ||
                      document.body;
      formSec.insertBefore(alertBox, formSec.firstChild);
    }
    alertBox.innerHTML = `
      <div style="background: #fee2e2; border: 2px solid #ef4444; color: #991b1b; padding: 12px 16px; border-radius: 6px; margin: 12px 0;">
        <h4 style="margin: 0 0 4px 0; font-size: 14px;">⚠️ Availability Deadline Alert</h4>
        <p style="margin: 0; font-size: 12px;">${message}</p>
      </div>
    `;
    alertBox.style.display = 'block';
    alertBox.scrollIntoView({ behavior: 'smooth' });
  }

  function isBlsLoginRoute() {
    const url = window.location.href.toLowerCase();
    return url.includes('/account/login') || url.includes('/vas/account/login');
  }

  function checkSystemStatus() {
    if (!isExtensionValid()) {
      if (window.__VISA_BOT_INTERVAL) {
        clearInterval(window.__VISA_BOT_INTERVAL);
        window.__VISA_BOT_INTERVAL = null;
      }
      return false;
    }

    if (!isBotActive) return false;

    const title = (document.title || '').toLowerCase();
    const bodyText = (document.body ? document.body.innerText : '').toLowerCase();

    // 1. Rate Limit (HTTP 429 / Cloudflare / BLS Too Many Requests)
    if (title.includes('too many requests') || bodyText.includes('429 too many requests') || bodyText.includes('too many requests') || bodyText.includes('rate limit exceeded')) {
      if (lastReportedState !== 'RATE_LIMIT') {
        lastReportedState = 'RATE_LIMIT';
        safeSendMessage({
          type: MessageTypes.RATE_LIMIT_DETECTED,
          payload: { error: 'Rate limit (HTTP 429) detected on portal. Backing off automatically.' }
        });
      }
      return true;
    }

    // 2. BLS Login / Session Expired Gate (Must log in manually — never bypass CAPTCHA/login)
    if (isBlsLoginRoute() || window.location.href.toLowerCase().includes('se=true') || bodyText.includes('session expired') || bodyText.includes('please log in again')) {
      if (lastReportedState !== 'SESSION_EXPIRED') {
        lastReportedState = 'SESSION_EXPIRED';
        safeSendMessage({
          type: MessageTypes.SESSION_EXPIRED,
          payload: { error: 'Please log in manually on the BLS Spain portal (complete CAPTCHA/OTP), then click Resume.' }
        });
      }
      return true;
    }

    // 3. Verification Required (OTP / CAPTCHA — strictly visible & interactive only)
    const visibleCaptchas = adapter.findAll('captchaFrame').filter(el => {
      const src = (el.getAttribute('src') || '').toLowerCase();
      if (src.includes('size=invisible')) return false;
      if (el.getAttribute('data-size') === 'invisible') return false;
      const rect = el.getBoundingClientRect();
      return rect.width >= 40 && rect.height >= 30;
    });
    const hasCaptcha = visibleCaptchas.length > 0;
    const otpInput = adapter.find('otpContainer', true) || document.querySelector('input[name*="otp" i], #otp');
    const hasOtp = !!(otpInput && adapter.isVisible(otpInput));

    if (hasCaptcha || hasOtp) {
      if (lastReportedState !== 'VERIFICATION') {
        lastReportedState = 'VERIFICATION';
        safeSendMessage({
          type: MessageTypes.VERIFICATION_TRIGGERED,
          payload: {
            message: hasOtp ? 'OTP confirmation required on screen.' : 'CAPTCHA puzzle detected on screen.'
          }
        });
      }
      return true;
    }

    // 4. Document Upload Helper Detection
    const fileInput = adapter.find('fileInput');
    if (fileInput && adapter.isVisible(fileInput) && !fileInput.dataset.visaBotHighlighted) {
      fileInput.dataset.visaBotHighlighted = 'true';
      fileInput.style.outline = '2px solid #3b82f6';
      safeSendMessage({
        type: MessageTypes.DOCUMENT_UPLOAD_READY,
        payload: {
          accept: fileInput.getAttribute('accept') || 'portal-specified formats'
        }
      });
    }

    // 5. Payment Gateway (STRICT VALIDATION GATEWAY)
    const paymentEl = adapter.find('paymentSection');
    const isPaymentVisible = paymentEl && adapter.isVisible(paymentEl);
    if (isPaymentVisible || window.location.href.toLowerCase().includes('/payment')) {
      if (!areApplicantFieldsValid()) {
        console.warn('Blocked premature payment progression: Applicant details incomplete.');
        safeSendMessage({
          type: MessageTypes.ERROR_ENCOUNTERED,
          payload: { error: 'Validation Gateway: Cannot proceed to payment. Required applicant fields are missing or empty.' }
        });
        return true;
      }

      if (lastReportedState !== 'PAYMENT') {
        lastReportedState = 'PAYMENT';
        currentWorkflowStage = 'PAYMENT';
        safeSendMessage({
          type: MessageTypes.PAYMENT_PAGE_DETECTED,
          payload: {}
        });
      }
      return true;
    }

    // 6. Booking Confirmation (Only valid if we reached DETAILS or PAYMENT)
    const confBox = adapter.find('confirmationBox');
    const isConfVisible = confBox && adapter.isVisible(confBox);
    if (isConfVisible && (currentWorkflowStage === 'PAYMENT' || currentWorkflowStage === 'DETAILS')) {
      if (lastReportedState !== 'CONFIRMED') {
        lastReportedState = 'CONFIRMED';
        safeSendMessage({
          type: MessageTypes.BOOKING_CONFIRMED,
          payload: { reference: confBox.innerText.trim() }
        });
      }
      return true;
    }

    return false;
  }

  window.__VISA_BOT_INTERVAL = IS_TOP_FRAME ? setInterval(checkSystemStatus, 2000) : null;

  // Message Handler from Background Service Worker
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (!isExtensionValid()) return false;

    // Autofill commands work across ALL frames (including Kendo ManageApplicant iframes)
    if (request.action === 'AUTOFILL_CURRENT_FORM') {
      executeFormAutofill(request.profile, null, true);
      sendResponse({ status: 'autofilling_frame' });
      return false;
    }

    if (request.action === 'FILL_APPLICANT_DETAILS') {
      currentWorkflowStage = 'DETAILS';
      executeFormAutofill(request.profile, request.slotData, false);
      sendResponse({ status: 'autofilling' });
      return false;
    }

    // All workflow polling, state, and calendar commands run ONLY in the top frame
    if (!IS_TOP_FRAME) return false;

    if (request.action === 'STOP') {
      isBotActive = false;
      lastReportedState = null;
      currentWorkflowStage = 'INIT';
      sendResponse({ status: 'stopped' });
      return false;
    }

    if (request.action === 'RESET') {
      isBotActive = false;
      lastReportedState = null;
      currentWorkflowStage = 'INIT';
      activeSelectedDate = null;
      activeSelectedTime = null;
      const summaryEl = document.getElementById('visaBotAppointmentSummary');
      if (summaryEl) summaryEl.remove();
      const deadEl = document.getElementById('visaBotDeadlineAlert');
      if (deadEl) deadEl.remove();
      const btnResetMock = document.getElementById('btnResetMock');
      if (btnResetMock) btnResetMock.click();
      sendResponse({ status: 'reset' });
      return false;
    }

    if (request.action === 'NAVIGATE_TO_CALENDAR') {
      currentWorkflowStage = 'CALENDAR';
      const cal = adapter.find('calendarContainer');
      if (cal) cal.scrollIntoView({ behavior: 'smooth' });
      sendResponse({ status: 'navigated_to_calendar' });
      return false;
    }

    if (request.action === 'SELECT_NEXT_SUITABLE_SLOT') {
      currentWorkflowStage = 'CALENDAR';
      selectBestSlotMatchingDeadlines(request.profile, request.settings, request.excludedSlots || []);
      sendResponse({ status: 'selecting_next_slot' });
      return false;
    }

    if (request.action === 'START_NEW_APPLICATION' || request.action === 'CHECK_AVAILABILITY') {
      isBotActive = true;
      lastReportedState = null;
      currentWorkflowStage = 'AVAILABILITY';

      const summaryEl = document.getElementById('visaBotAppointmentSummary');
      if (summaryEl) summaryEl.remove();
      const deadEl = document.getElementById('visaBotDeadlineAlert');
      if (deadEl) deadEl.remove();

      const confCard = document.getElementById('confirmationCard');
      const payCard = document.getElementById('paymentContainer');
      if ((confCard && confCard.style.display !== 'none') || (payCard && payCard.style.display !== 'none')) {
        const btnResetMock = document.getElementById('btnResetMock');
        if (btnResetMock) btnResetMock.click();
      }

      if (checkSystemStatus()) {
        sendResponse({ status: 'intercepted_by_status' });
        return false;
      }

      executeAvailabilityCheck(request.profile, request.settings);
      sendResponse({ status: 'checking' });
      return false;
    }

    isBotActive = true;

    if (checkSystemStatus()) {
      sendResponse({ status: 'intercepted_by_status' });
      return false;
    }

    if (request.action === 'EXECUTE_CALENDAR_SELECTION') {
      currentWorkflowStage = 'CALENDAR';
      selectBestSlotMatchingDeadlines(request.profile, request.settings, request.excludedSlots || []);
      sendResponse({ status: 'calendar_selecting' });
      return false;
    } else if (request.action === 'FILL_APPLICANT_DETAILS') {
      currentWorkflowStage = 'DETAILS';
      executeFormAutofill(request.profile, request.slotData);
      sendResponse({ status: 'autofilling' });
      return false;
    }
    return false;
  });

  async function waitForLoaderClear(timeoutMs = 5000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const loader = adapter.find('loadingOverlay');
      if (!loader || !adapter.isVisible(loader)) return true;
      await new Promise(r => setTimeout(r, 250));
    }
    const loader = adapter.find('loadingOverlay');
    return !loader || !adapter.isVisible(loader);
  }

  async function executeAvailabilityCheck(profile, settings) {
    if (!profile) return;

    await waitForLoaderClear();

    // If on BLS home page, do not try to read dropdowns — inform user to open New Appointment after logging in
    if (window.location.pathname.toLowerCase().includes('/global/home')) {
      safeSendMessage({
        type: MessageTypes.SESSION_EXPIRED,
        payload: { error: 'You are on the BLS Home page. Please click Login / Book New Appointment on the portal, then click Resume.' }
      });
      return;
    }

    // Check if pre-filter dropdowns exist on this screen before clicking Submit
    let hadPreFilters = false;

    // Step 1: Location / Centre
    const centreEl = adapter.findSmartField('centreSelect', 'centre');
    if (centreEl && profile.centre) {
      hadPreFilters = true;
      const changed = await adapter.selectDropdownValue(centreEl, profile.centre);
      if (changed) {
        await new Promise(r => setTimeout(r, 450));
        await waitForLoaderClear();
      }
    }

    // Step 2: Visa Type (e.g. Schengen Visa/short-term or National Visa/Long-term Visa)
    const catEl = adapter.findSmartField('categorySelect', 'category');
    if (catEl && profile.category) {
      hadPreFilters = true;
      const changed = await adapter.selectDropdownValue(catEl, profile.category);
      if (changed) {
        await new Promise(r => setTimeout(r, 450));
        await waitForLoaderClear();
      }
    }

    // Step 3: Visa Sub Type (e.g. tourist visa or work permit visa)
    const subCatEl = adapter.findSmartField('subCategorySelect', 'subCategory');
    if (subCatEl && profile.subCategory) {
      hadPreFilters = true;
      const changed = await adapter.selectDropdownValue(subCatEl, profile.subCategory);
      if (changed) {
        await new Promise(r => setTimeout(r, 450));
        await waitForLoaderClear();
      }
    }

    // Step 4: Category / Appointment Type (Normal / Premium / Prime Time)
    const apptEl = adapter.findSmartField('apptTypeSelect', 'apptType');
    if (apptEl && profile.apptType) {
      hadPreFilters = true;
      const changed = await adapter.selectDropdownValue(apptEl, profile.apptType);
      if (changed) {
        await new Promise(r => setTimeout(r, 350));
        await waitForLoaderClear();
      }
    }

    const apptDateAlreadyVisible = !!adapter.findSmartField('appointmentDateInput', 'appointmentDate');
    if (hadPreFilters && !apptDateAlreadyVisible) {
      const submitBtn = adapter.find('submitParamsBtn');
      if (submitBtn && adapter.isVisible(submitBtn)) {
        submitBtn.click();
        await new Promise(r => setTimeout(r, 800));
        await waitForLoaderClear();
      }
    }

    // If BLS Appointment Date * picker is present (Screenshot 155139), open its calendar popup
    await openAppointmentDateCalendar();

    const availableDates = getTrulyAvailableDateCells();
    const slotBadge = adapter.find('slotAvailableBadge');

    if (availableDates.length > 0 || slotBadge) {
      safeSendMessage({
        type: MessageTypes.SLOT_FOUND,
        payload: {
          centre: profile.centre,
          date: availableDates.length > 0 ? (extractCellDateISO(availableDates[0]) || 'Available') : 'Available'
        }
      });
    } else {
      safeSendMessage({
        type: MessageTypes.NO_SLOTS,
        payload: { centre: profile.centre }
      });
    }
  }

  async function openAppointmentDateCalendar() {
    const existingCal = adapter.find('calendarContainer', true);
    if (existingCal && adapter.isVisible(existingCal)) return true;

    const dateEl = adapter.findSmartField('appointmentDateInput', 'appointmentDate');
    if (!dateEl) return false;

    const wrap = dateEl.closest('.k-datepicker, .k-picker-wrap, .input-group, .form-group, .mb-3, .col, [class*="col-"]') || dateEl.parentElement;
    const triggerBtn = wrap && wrap.querySelector('.k-select, .k-input-button, button, [role="button"], .input-group-text, .k-i-calendar');
    const hasTriggerBtn = !!(triggerBtn && adapter.isVisible(triggerBtn));
    if (hasTriggerBtn) {
      triggerBtn.click();
    } else {
      dateEl.focus();
      dateEl.click();
    }
    const deadline = Date.now() + (hasTriggerBtn ? 1000 : 500);
    while (Date.now() < deadline) {
      const calendar = adapter.find('calendarContainer', true);
      if (calendar && adapter.isVisible(calendar)) return true;
      await new Promise(r => setTimeout(r, 50));
    }
    return false;
  }

  function getTrulyAvailableDateCells() {
    return adapter.findAll('availableDates').filter(cell => {
      const td = cell.closest ? cell.closest('td') : null;
      if (td && (td.classList.contains('k-state-disabled') || td.classList.contains('k-disabled') || td.classList.contains('disabled') || td.getAttribute('aria-disabled') === 'true')) {
        return false;
      }
      if (cell.classList.contains('disabled') || cell.classList.contains('flatpickr-disabled') || cell.getAttribute('aria-disabled') === 'true') {
        return false;
      }
      const st = window.getComputedStyle(cell);
      if (st.pointerEvents === 'none' || st.cursor === 'not-allowed') return false;
      return true;
    });
  }

  async function pickFirstValidAppointmentSlot(dateStr, excludedSlots = []) {
    const isPlaceholder = (txt) => {
      const t = String(txt || '').toLowerCase().trim();
      return !t || t === '--select--' || t === 'select' || t === 'please select' || t.includes('loading') || t.includes('no slot');
    };

    // Case A: BLS "Appointment Slot *" dropdown
    const slotSelect = adapter.findSmartField('appointmentSlotSelect', 'appointmentSlot');
    const hasSlotLabel = Array.from(document.querySelectorAll('label')).some(label =>
      adapter.isVisible(label) &&
      LabelKeywords.appointmentSlot.some(keyword => (label.innerText || '').toLowerCase().includes(keyword))
    );
    if (slotSelect || hasSlotLabel) {
      const deadline = Date.now() + 15000;
      while (Date.now() < deadline) {
        await waitForLoaderClear(250);

        // Check Kendo / Choices / Native options
        const currentSlotSelect = adapter.findSmartField('appointmentSlotSelect', 'appointmentSlot');
        const selectEl = currentSlotSelect && (currentSlotSelect.options
          ? currentSlotSelect
          : (currentSlotSelect.querySelector && currentSlotSelect.querySelector('select')));
        if (selectEl && selectEl.options) {
          const validOpts = Array.from(selectEl.options).filter(o => !isPlaceholder(o.text) && !isPlaceholder(o.value));
          for (const opt of validOpts) {
            const tVal = opt.text.trim();
            const isExcluded = excludedSlots.some(ex => ex.date === dateStr && ex.time === tVal);
            if (!isExcluded) {
              selectEl.value = opt.value;
              selectEl.selectedIndex = Array.from(selectEl.options).indexOf(opt);
              selectEl.dispatchEvent(new Event('input', { bubbles: true }));
              selectEl.dispatchEvent(new Event('change', { bubbles: true }));
              selectEl.style.backgroundColor = '#ecfdf5';
              selectEl.style.color = '#0f172a';
              selectEl.style.border = '1.5px solid #10b981';

              // Also sync Kendo/Choices UI if wrapped
              if (currentSlotSelect !== selectEl || currentSlotSelect.closest?.('.k-dropdown, .k-dropdownlist, .choices')) {
                await adapter.selectDropdownValue(currentSlotSelect, tVal);
              }

              await new Promise(r => setTimeout(r, 150));
              if (!(await waitForLoaderClear(10000))) return null;

              const verifiedSlotField = adapter.findSmartField('appointmentSlotSelect', 'appointmentSlot');
              const verifiedSelect = verifiedSlotField && (verifiedSlotField.options
                ? verifiedSlotField
                : (verifiedSlotField.querySelector && verifiedSlotField.querySelector('select')));
              if (!verifiedSelect || verifiedSelect.value !== opt.value) continue;

              return tVal;
            }
          }
        }
        await new Promise(r => setTimeout(r, 250));
      }
      return null;
    }

    // Case B: Radio / button time slots (Mock portal / alternative layout)
    const radios = adapter.findAll('timeSlotRadio');
    if (radios.length > 0) {
      for (const slotRadio of radios) {
        const tVal = slotRadio.value || slotRadio.parentElement?.innerText?.trim() || '09:00 AM';
        const isExcluded = excludedSlots.some(ex => ex.date === dateStr && ex.time === tVal);
        if (!isExcluded) {
          slotRadio.click();
          return tVal;
        }
      }
      return null;
    }

    // Case C: Date-only booking (no separate time slot field)
    const isExcluded = excludedSlots.some(ex => ex.date === dateStr);
    return isExcluded ? null : 'Default';
  }

  async function selectBestSlotMatchingDeadlines(profile, settings, excludedSlots = [], autofillOnly = false) {
    if (!profile) return false;

    await openAppointmentDateCalendar();

    let minTime = 0;
    let maxTime = Infinity;

    if (profile.dateMin) {
      minTime = new Date(profile.dateMin + 'T00:00:00').getTime();
    } else if (profile.targetMonth) {
      minTime = new Date(profile.targetMonth + '-01T00:00:00').getTime();
    }

    if (profile.dateMax) {
      maxTime = new Date(profile.dateMax + 'T23:59:59').getTime();
    } else if (profile.targetMonth) {
      const [y, m] = profile.targetMonth.split('-').map(Number);
      const lastDay = new Date(y, m, 0).getDate();
      maxTime = new Date(`${profile.targetMonth}-${String(lastDay).padStart(2, '0')}T23:59:59`).getTime();
    }

    if (profile.targetMonth && /^\d{4}-\d{2}$/.test(profile.targetMonth)) {
      const [targetY, targetM] = profile.targetMonth.split('-').map(Number);
      const targetMonthName = MONTH_NAMES[targetM - 1];
      const targetIndex = targetY * 12 + targetM;

      const header = adapter.find('calendarMonthHeader');
      if (header && targetMonthName) {
        let navAttempts = 0;
        while (navAttempts < 12) {
          const yearInput = header.querySelector('.cur-year');
          const headerText = yearInput ? `${header.innerText} ${yearInput.value}` : header.innerText;
          if (headerText.toLowerCase().includes(targetMonthName.toLowerCase()) && headerText.includes(String(targetY))) {
            break;
          }

          const displayedMonthIdx = MONTH_NAMES.findIndex(m => headerText.toLowerCase().includes(m.toLowerCase()));
          const displayedYearMatch = headerText.match(/\b(20\d{2})\b/);
          const currentIndex = (displayedMonthIdx >= 0 && displayedYearMatch)
            ? parseInt(displayedYearMatch[1], 10) * 12 + (displayedMonthIdx + 1)
            : null;

          const navBtn = (currentIndex !== null && currentIndex > targetIndex)
            ? adapter.find('calendarPrevBtn')
            : adapter.find('calendarNextBtn');

          if (navBtn && !navBtn.disabled && !navBtn.classList.contains('disabled')) {
            navBtn.click();
            await new Promise(r => setTimeout(r, 500));
          } else {
            break;
          }
          navAttempts++;
        }
      }
    }

    const availableDates = getTrulyAvailableDateCells();
    const eligibleDateEntries = [];

    for (const cell of availableDates) {
      const dStr = extractCellDateISO(cell);
      const parsedTime = dStr && /^\d{4}-\d{2}-\d{2}$/.test(dStr)
        ? new Date(dStr + 'T12:00:00').getTime()
        : NaN;

      if (!isNaN(parsedTime)) {
        if (parsedTime >= minTime && parsedTime <= maxTime) {
          eligibleDateEntries.push({ cell, dateStr: dStr });
        }
      } else {
        eligibleDateEntries.push({ cell, dateStr: dStr });
      }
    }

    if (eligibleDateEntries.length === 0) {
      const deadlineMsg = `No appointment slots found within your configured deadline (${profile.dateMin || 'Start'} to ${profile.dateMax || profile.targetMonth || 'End'}). All dates are outside your target range.`;
      renderDeadlineAlert(deadlineMsg);
      safeSendMessage({
        type: MessageTypes.NO_SLOTS_IN_DEADLINE,
        payload: {
          centre: profile.centre,
          dateMin: profile.dateMin,
          dateMax: profile.dateMax,
          targetMonth: profile.targetMonth,
          message: deadlineMsg
        }
      });
      return;
    }

    let foundSlot = null;
    const hasSlotDropdown = !!adapter.findSmartField('appointmentSlotSelect', 'appointmentSlot') ||
      Array.from(document.querySelectorAll('label')).some(label =>
        adapter.isVisible(label) &&
        LabelKeywords.appointmentSlot.some(keyword => (label.innerText || '').toLowerCase().includes(keyword))
      );

    for (const entry of eligibleDateEntries) {
      entry.cell.click();
      if (!hasSlotDropdown) {
        await new Promise(r => setTimeout(r, 500));
      }

      // Also sync Appointment Date input directly if Kendo DatePicker didn't populate on mock/custom click
      const apptDateInput = adapter.findSmartField('appointmentDateInput', 'appointmentDate');
      if (apptDateInput && !apptDateInput.value && entry.dateStr) {
        await adapter.setInputValue(apptDateInput, entry.dateStr);
      }

      if (
        entry.cell.classList.contains('disabled') ||
        entry.cell.classList.contains('flatpickr-disabled') ||
        entry.cell.getAttribute('data-date-available') === 'false'
      ) {
        continue;
      }

      const chosenTime = await pickFirstValidAppointmentSlot(entry.dateStr, excludedSlots);
      if (chosenTime) {
        foundSlot = { date: entry.dateStr, time: chosenTime };
        break;
      }
    }

    if (!foundSlot) {
      const deadlineMsg = `All available slots within your deadline (${profile.dateMin || 'Start'} to ${profile.dateMax || profile.targetMonth}) have already been booked or tried.`;
      renderDeadlineAlert(deadlineMsg);
      safeSendMessage({
        type: MessageTypes.NO_SLOTS_IN_DEADLINE,
        payload: {
          centre: profile.centre,
          dateMin: profile.dateMin,
          dateMax: profile.dateMax,
          targetMonth: profile.targetMonth,
          message: deadlineMsg
        }
      });
      return false;
    }

    activeSelectedDate = foundSlot.date;
    activeSelectedTime = foundSlot.time;

    const deadEl = document.getElementById('visaBotDeadlineAlert');
    if (deadEl) deadEl.remove();

    renderAppointmentSummaryBanner(foundSlot.date, foundSlot.time, profile.centre, profile.category);

    // Find slot submit/confirm button (including BLS amber "Submit" button below Appointment Slot *)
    let confirmBtn = adapter.find('confirmSlotBtn', true);
    if (!confirmBtn) {
      const slotEl = adapter.findSmartField('appointmentSlotSelect', 'appointmentSlot');
      const formScope = slotEl ? (slotEl.closest('form') || document) : document;
      confirmBtn = Array.from(formScope.querySelectorAll('button, input[type="submit"]')).find(b =>
        adapter.isVisible(b) && /\bsubmit\b/i.test((b.innerText || b.value || '').trim())
      ) || null;
    }

    if (!autofillOnly && confirmBtn && adapter.isVisible(confirmBtn)) {
      confirmBtn.click();
    } else if (confirmBtn && adapter.isVisible(confirmBtn)) {
      confirmBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    safeSendMessage({
      type: MessageTypes.DATE_SELECTED,
      payload: {
        date: foundSlot.date,
        time: foundSlot.time,
        centre: profile.centre,
        category: profile.category
      }
    });
    return true;
  }

  async function clickChoiceControlByLabelText(keywords = []) {
    if (!keywords || keywords.length === 0) return false;
    const labels = Array.from(document.querySelectorAll('label, span'));
    for (const lbl of labels) {
      if (!adapter.isVisible(lbl)) continue;
      const txt = (lbl.innerText || '').toLowerCase().trim();
      if (!keywords.some(kw => txt.includes(kw.toLowerCase()))) continue;
      const forId = lbl.getAttribute('for');
      const input = (forId && document.getElementById(forId)) ||
                    lbl.querySelector('input[type="radio"], input[type="checkbox"]') ||
                    lbl.previousElementSibling;
      if (input && (input.type === 'radio' || input.type === 'checkbox')) {
        if (!input.checked) input.click();
        return true;
      }
    }
    return false;
  }

  async function executeFormAutofill(profile, slotData, isManualAutofill = false) {
    if (!profile) return;

    // If on the Appointment Date * + Appointment Slot * screen (Screenshot 155139), autofill it!
    const hasApptDateScreen = !!(
      adapter.findSmartField('appointmentDateInput', 'appointmentDate') ||
      adapter.findSmartField('appointmentSlotSelect', 'appointmentSlot')
    );
    if (isManualAutofill && hasApptDateScreen) {
      await selectBestSlotMatchingDeadlines(profile, null, [], true);
    }

    const hasFormHere = !!(
      adapter.findSmartField('firstNameInput', 'firstName') ||
      adapter.findFieldByLabel(LabelKeywords.surname) ||
      adapter.findFieldByLabel(LabelKeywords.relationship) ||
      adapter.findSmartField('passportInput', 'passport')
    );
    if (!hasFormHere) return;

    const dateToDisplay = (slotData && slotData.date) || activeSelectedDate;
    const timeToDisplay = (slotData && slotData.time) || activeSelectedTime;

    if (!isManualAutofill || dateToDisplay) {
      renderAppointmentSummaryBanner(dateToDisplay, timeToDisplay, profile.centre, profile.category);
    }

    // Check whether this page is the multi-section BLS ManageApplicant form
    const isBlsMemberForm = !!(
      adapter.findFieldByLabel(['relationship with primary applicant', 'surname at birth', 'purpose of journey'])
    );

    if (!isBlsMemberForm) {
      // Standard booking / mock portal form
      await adapter.fillSmartField('firstNameInput', 'firstName', profile.firstName);
      await adapter.fillSmartField('lastNameInput', 'lastName', profile.lastName);
      await adapter.fillSmartField('passportInput', 'passport', profile.passport);
      await adapter.fillSmartField('dobInput', 'dob', profile.dob);
      await adapter.fillSmartField('nationalityInput', 'nationality', profile.nationality);
      await adapter.fillSmartField('emailInput', 'email', profile.email);
      await adapter.fillSmartField('phoneInput', 'phone', profile.phone);
    } else {
      // 1. Personal Details
      await adapter.fillSmartField(null, null, profile.relationship, 'personal', ['relationship with primary applicant', 'relationship'], true);
      await adapter.fillSmartField('firstNameInput', null, profile.firstName, 'personal', ['first name(given name)', 'first name'], true);
      await adapter.fillSmartField(null, null, profile.lastName, 'personal', ['surname (family name)', 'surname'], false);
      await adapter.fillSmartField(null, null, profile.surnameAtBirth, 'personal', ['surname at birth', 'surname of birth', 'birth surname'], true);
      await adapter.fillSmartField('lastNameInput', null, profile.lastName, 'personal', ['last name'], true);
      await adapter.fillSmartField('dobInput', null, profile.dob, 'personal', ['date of birth'], true);
      await adapter.fillSmartField(null, null, profile.placeOfBirth, 'personal', ['place of birth'], true);
      await adapter.fillSmartField(null, null, profile.countryOfBirth, 'personal', ['country of birth'], true);
      await adapter.fillSmartField(null, null, profile.nationality, 'personal', ['current nationality'], true);
      await adapter.fillSmartField(null, null, profile.nationalityAtBirth, 'personal', ['nationality at birth'], true);
      await adapter.fillSmartField(null, null, profile.gender, 'personal', ['gender', 'sex'], true);
      await adapter.fillSmartField(null, null, profile.maritalStatus, 'personal', ['marital status'], true);

      // 3. Passport Details
      await adapter.fillSmartField(null, null, profile.nationalId, 'passport', ['national identity number'], true);
      await adapter.fillSmartField(null, null, profile.passportType, 'passport', ['passport type'], true);
      await adapter.fillSmartField('passportInput', null, profile.passport, 'passport', ['passport no', 'passport number'], true);
      await adapter.fillSmartField(null, null, profile.passportIssueDate, 'passport', ['issue date'], true);
      await adapter.fillSmartField(null, null, profile.passportExpiryDate, 'passport', ['expiry date'], true);
      await adapter.fillSmartField(null, null, profile.passportIssuePlace, 'passport', ['issue place'], true);
      await adapter.fillSmartField(null, null, profile.passportIssueCountry, 'passport', ['issue country'], true);
      await adapter.fillSmartField(null, null, profile.travelDate, 'passport', ['travel date'], true);

      // 4. Address & Contact Details
      await adapter.fillSmartField(null, null, profile.addressLine1, 'address', ['home address line1', 'address line1'], true);
      await adapter.fillSmartField(null, null, profile.addressLine2, 'address', ['home address line2', 'address line2'], true);
      await adapter.fillSmartField(null, null, profile.addressCountry, 'address', ['country'], false);
      await adapter.fillSmartField(null, null, profile.addressCity, 'address', ['city'], false);
      await adapter.fillSmartField(null, null, profile.postalCode, 'address', ['postal code'], true);
      await adapter.fillSmartField(null, null, profile.phone, 'address', ['contact number'], false);

      // 6. Employer / Educational Establishment Details
      await adapter.fillSmartField(null, null, profile.employerName, 'employer', ['name'], false);
      await adapter.fillSmartField(null, null, profile.employerPhone, 'employer', ['contact number'], false);
      await adapter.fillSmartField(null, null, profile.employerAddress, 'employer', ['address'], false);
      await adapter.fillSmartField(null, null, profile.occupation, 'employer', ['occupation'], true);

      // 7. Travel Information
      await adapter.fillSmartField(null, null, profile.purposeOfJourney, 'travel', ['purpose of journey'], true);
      await adapter.fillSmartField(null, null, profile.destinationCountry, 'travel', ['member state destination'], true);
      await adapter.fillSmartField(null, null, profile.secondDestination, 'travel', ['member state second destination'], true);
      await adapter.fillSmartField(null, null, profile.firstEntryCountry, 'travel', ['member state first entry'], true);
      await adapter.fillSmartField(null, null, profile.entriesRequested, 'travel', ['number of entries requested'], true);
      await adapter.fillSmartField(null, null, profile.stayDurationDays, 'travel', ['intended stay duration'], true);

      // 9. Fingerprints
      if (profile.fingerprintStatus === 'taken_59_months') {
        await clickChoiceControlByLabelText(['fingerprints taken in last 59 months']);
        await adapter.fillSmartField(null, null, profile.previousFingerprintDate, 'fingerprint', ['previous finger print date', 'previous fingerprint date'], true);
      } else if (profile.fingerprintStatus === 'under_12') {
        await clickChoiceControlByLabelText(['under 12 years old']);
      } else if (profile.fingerprintStatus === 'none') {
        await clickChoiceControlByLabelText(['no reason for exemption']);
      }

      // 10. Entry Permit & Intended Arrival/Departure
      await adapter.fillSmartField(null, null, profile.finalDestCountry, 'entry', ['final destination issued by country'], true);
      await adapter.fillSmartField(null, null, profile.finalDestFrom, 'entry', ['final destination valid from date'], true);
      await adapter.fillSmartField(null, null, profile.finalDestTo, 'entry', ['final destination valid to date'], true);
      await adapter.fillSmartField(null, null, profile.arrivalDate, 'entry', ['intended date of arrival'], true);
      await adapter.fillSmartField(null, null, profile.departureDate, 'entry', ['intended date of departure'], true);

      // 11. Inviting Company / Hotel / Person
      if (profile.invitingType === 'company') {
        await clickChoiceControlByLabelText(['inviting company/organization']);
      } else if (profile.invitingType === 'hotel') {
        await clickChoiceControlByLabelText(['hotel(s) or temporary accommodation']);
      } else if (profile.invitingType === 'person') {
        await clickChoiceControlByLabelText(['inviting person(s)']);
      }

      await adapter.fillSmartField(null, null, profile.invitingName, 'inviting_org', ['name'], false);
      await adapter.fillSmartField(null, null, profile.invitingCountry, 'inviting_org', ['country'], false);
      await adapter.fillSmartField(null, null, profile.invitingCity, 'inviting_org', ['city'], false);
      await adapter.fillSmartField(null, null, profile.invitingZip, 'inviting_org', ['zip code'], false);
      await adapter.fillSmartField(null, null, profile.invitingAddress, 'inviting_org', ['address'], false);
      await adapter.fillSmartField(null, null, profile.invitingEmail, 'inviting_org', ['email'], false);
      await adapter.fillSmartField(null, null, profile.invitingPhone, 'inviting_org', ['contact number'], false);
      await adapter.fillSmartField(null, null, profile.invitingFax, 'inviting_org', ['fax no text', 'fax'], false);

      // 11b. Contact Person Details
      await adapter.fillSmartField(null, null, profile.contactPersonName, 'contact_person', ['name'], false);
      await adapter.fillSmartField(null, null, profile.contactPersonSurname, 'contact_person', ['surname (family name)', 'surname'], false);
      await adapter.fillSmartField(null, null, profile.contactPersonCountry, 'contact_person', ['country'], false);
      await adapter.fillSmartField(null, null, profile.contactPersonCity, 'contact_person', ['city'], false);
      await adapter.fillSmartField(null, null, profile.contactPersonZip, 'contact_person', ['zip code'], false);
      await adapter.fillSmartField(null, null, profile.contactPersonAddress, 'contact_person', ['address'], false);
      await adapter.fillSmartField(null, null, profile.contactPersonPhone, 'contact_person', ['contact number'], false);
      await adapter.fillSmartField(null, null, profile.contactPersonEmail, 'contact_person', ['email'], false);
      await adapter.fillSmartField(null, null, profile.contactPersonFax, 'contact_person', ['fax no text', 'fax'], false);

      // 12. Cost Covered By & Means Of Support
      await adapter.fillSmartField(null, null, profile.costCoveredBy, 'cost', ['cost covered by'], true);
      await adapter.fillSmartField(null, null, profile.meansOfSupport, 'cost', ['means of support'], true);

      // 13 & 14. EU/EEA/CH Citizen Family Member (Only filled if profile specifies)
      await adapter.fillSmartField(null, null, profile.euFamilySurname, 'eu_family', ['surname (family name)', 'surname'], false);
      await adapter.fillSmartField(null, null, profile.euFamilyFirstName, 'eu_family', ['first name(given name)', 'first name'], false);
      await adapter.fillSmartField(null, null, profile.euFamilyDob, 'eu_family', ['date of birth'], false);
      await adapter.fillSmartField(null, null, profile.euFamilyNationality, 'eu_family', ['nationality'], false);
      await adapter.fillSmartField(null, null, profile.euFamilyDocNo, 'eu_family', ['document number'], false);
      await adapter.fillSmartField(null, null, profile.euFamilyRelationship, 'eu_rel', ['relationship'], false);
    }

    const submitBtn = adapter.find('submitDetailsBtn');
    if (submitBtn && adapter.isVisible(submitBtn)) {
      submitBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

})();
