/**
 * Configurable Portal Adapter for BLS Spain (appointment.thespainvisa.com) & Mock Portal
 *
 * BLS Spain uses ASP.NET MVC, Bootstrap 5, Kendo UI, Flatpickr, and Choices.js,
 * and dynamically randomizes field IDs/names with hidden decoy inputs (.entry-disabled).
 * This adapter pairs fallback CSS selectors with visibility checks and label-based resolution.
 */

export const DefaultSelectors = {
  // BLS Loader / Overlays
  loadingOverlay: '#global-overlay, #global-loader, .k-loading-mask, .k-loading-image, .preloader, .spinner-overlay, .spinner-border, .spinner-grow, .loading-spinner, .loader-overlay, .loading-overlay, [aria-busy="true"]',

  // Filters / Pre-selection
  centreSelect: 'select[name*="centre" i], select[name*="center" i], select[name*="location" i], #centreId, #Location, #centre',
  categorySelect: 'select[name*="visa_type" i], select[name*="visatype" i], #VisaType, #category',
  subCategorySelect: 'select[name*="subtype" i], select[name*="sub_type" i], select[name*="subcategory" i], #VisaSubType, #subCategory',
  apptTypeSelect: 'select[name*="appointment_type" i], select[name*="appointmentfor" i], select[name*="category" i], #AppointmentType',
  submitParamsBtn: 'button[id*="btnSubmit" i], button[type="submit"], input[type="submit"], .btn-check-availability, #btnCheckAvailability',

  // Availability & Slots
  slotAvailableBadge: '.slot-available, .badge-available, [data-slot-available="true"], .available-slot, .slot-open',
  noSlotAlert: '.no-slots, #noSlotMsg, .no-availability, .validation-summary, #validation-summary',

  // Calendar (Flatpickr, Kendo Calendar, jQuery UI, and Mock Calendar)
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

  // Applicant Details Form
  firstNameInput: 'input[name*="firstname" i], input[name*="first_name" i], #FirstName, #firstName',
  lastNameInput: 'input[name*="lastname" i], input[name*="last_name" i], #LastName, #lastName',
  passportInput: 'input[name*="passport" i], #PassportNo, #passport_number, #passport',
  dobInput: 'input[name*="dob" i], input[name*="birth" i], #DateOfBirth, #dob',
  nationalityInput: 'select[name*="nationality" i], input[name*="nationality" i], #Nationality',
  emailInput: 'input[name*="email" i], #Email, #email',
  phoneInput: 'input[name*="phone" i], input[name*="mobile" i], #Phone, #Mobile, #phone',
  submitDetailsBtn: 'button[id*="submitDetails" i], button[name*="submitDetails" i], #btnSaveApplicant, #btnNextStep',

  // Document Upload
  fileInput: 'input[type="file"]',
  uploadSubmitBtn: '#btnUpload, button[name*="upload" i]',

  // Verification & Security (BLS CAPTCHA, Turnstile, OTP)
  captchaFrame: 'iframe[src*="recaptcha" i], iframe[src*="turnstile" i], iframe[src*="hcaptcha" i], #captcha, .g-recaptcha, .cf-turnstile, #btnVerify, .captcha-box',
  otpContainer: '.otp-section, #otpModal, input[name*="otp" i], #emailOtp, #smsOtp, #EmailOtp, #MobileOtp',

  // Payment
  paymentSection: '#paymentContainer, .payment-gateway, form[action*="pay" i], .checkout-container, #btnMakePayment, #paymentForm',

  // Confirmation
  confirmationBox: '.booking-confirmation, .appointment-success, #bookingReference, .ref-number, #confirmationCard, .appointment-letter'
};

export const LabelKeywordMap = {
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

export class PortalAdapter {
  constructor(customSelectors = {}) {
    this.selectors = { ...DefaultSelectors, ...customSelectors };
  }

  /**
   * Checks whether an element is genuinely visible to the user,
   * filtering out BLS hidden decoy fields (.entry-disabled, display:none).
   */
  isElementVisible(el) {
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

  find(selectorKey, visibleOnly = false) {
    const sel = this.selectors[selectorKey];
    if (!sel) return null;
    const all = Array.from(document.querySelectorAll(sel));
    const visible = all.find(el => this.isElementVisible(el));
    if (visible) return visible;
    return visibleOnly ? null : (all[0] || null);
  }

  findAll(selectorKey) {
    const sel = this.selectors[selectorKey];
    if (!sel) return [];
    return Array.from(document.querySelectorAll(sel)).filter(el => this.isElementVisible(el));
  }

  /**
   * Resolves a visible form input/select/dropdown by matching its associated <label> text.
   * Essential for BLS Spain pages where IDs/names are randomized per request.
   */
  findVisibleFieldByLabel(keywords = []) {
    if (!keywords || keywords.length === 0) return null;
    const labels = Array.from(document.querySelectorAll('label'));

    const resolveControl = (label) => {
      const forId = label.getAttribute('for');
      if (forId) {
        const target = document.getElementById(forId);
        if (target && (this.isElementVisible(target) || target.closest('.choices') || target.closest('.k-widget'))) {
          return target;
        }
      }
      const container = label.closest('.form-group, .mb-3, .col, [class*="col-"]');
      const searchIn = (node) => {
        if (!node) return null;
        const candidates = Array.from(node.querySelectorAll('input:not([type="hidden"]), select, textarea, .choices, .k-dropdown, .k-dropdownlist'));
        return candidates.find(el => this.isElementVisible(el) || el.closest('.choices, .k-widget, .k-dropdown')) || null;
      };
      const direct = searchIn(container);
      if (direct) return direct;

      let parent = label.parentElement;
      for (let i = 0; i < 4 && parent; i++) {
        const found = searchIn(parent);
        if (found) return found;
        parent = parent.parentElement;
      }
      return null;
    };

    const normLabel = s => (s || '').toLowerCase().replace(/[*:\s]+/g, ' ').trim();

    // Pass 1: Exact label text match (e.g. "Category" vs "Visa Category")
    for (const label of labels) {
      if (!this.isElementVisible(label)) continue;
      const text = normLabel(label.innerText);
      if (keywords.some(kw => text === kw.toLowerCase())) {
        const ctrl = resolveControl(label);
        if (ctrl) return ctrl;
      }
    }

    // Pass 2: Substring keyword match
    for (const label of labels) {
      if (!this.isElementVisible(label)) continue;
      const text = normLabel(label.innerText);
      if (!text) continue;

      const matched = keywords.some(kw => text.includes(kw.toLowerCase()));
      if (!matched) continue;

      const ctrl = resolveControl(label);
      if (ctrl) return ctrl;
    }
    return null;
  }

  hasElement(selectorKey) {
    const el = this.find(selectorKey, true);
    return !!(el && this.isElementVisible(el));
  }

  async setInputValue(element, value) {
    if (!element || value === undefined || value === null) return;
    element.focus();
    element.value = value;
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
    element.blur();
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
      spain: ['spain', 'spanish']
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

  async selectDropdownValue(element, value) {
    if (!element || !value) return;

    // Case 1: Choices.js wrapper
    const choicesWrap = element.classList.contains('choices') ? element : element.closest('.choices');
    if (choicesWrap) {
      const inner = choicesWrap.querySelector('.choices__inner');
      if (inner) inner.click();
      await new Promise(r => setTimeout(r, 150));
      const items = Array.from(choicesWrap.querySelectorAll('.choices__item--choice'));
      const choice = this.findBestOption(items, i => i.innerText, value);
      if (choice) {
        choice.click();
        return;
      }
    }

    // Case 2: Kendo UI DropDownList
    const kendoWrap = element.classList.contains('k-dropdown') || element.classList.contains('k-dropdownlist')
      ? element
      : element.closest('.k-dropdown, .k-dropdownlist');
    if (kendoWrap) {
      kendoWrap.click();
      await new Promise(r => setTimeout(r, 200));
      const popups = Array.from(document.querySelectorAll('.k-animation-container .k-item, .k-list-container .k-item, .k-list-item'));
      const visibleItems = popups.filter(i => this.isElementVisible(i));
      const item = this.findBestOption(visibleItems, i => i.innerText, value);
      if (item) {
        item.click();
        return;
      }
    }

    // Case 3: Standard HTML <select>
    if (element.options) {
      const options = Array.from(element.options);
      const match = this.findBestOption(options, o => o.text, value) ||
                    this.findBestOption(options, o => o.value, value);
      if (match) {
        element.value = match.value;
        element.selectedIndex = options.indexOf(match);
        element.dispatchEvent(new Event('input', { bubbles: true }));
        element.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
  }

  isBlsLoginPage() {
    const url = window.location.href.toLowerCase();
    return url.includes('/account/login') || url.includes('/vas/account/login');
  }

  detectRateLimit() {
    const title = (document.title || '').toLowerCase();
    const bodyText = (document.body ? document.body.innerText : '').toLowerCase();
    return (
      title.includes('too many requests') ||
      bodyText.includes('429 too many requests') ||
      bodyText.includes('too many requests') ||
      bodyText.includes('rate limit exceeded') ||
      this.hasElement('rateLimitIndicator')
    );
  }

  detectSessionExpired() {
    const url = window.location.href.toLowerCase();
    const bodyText = (document.body ? document.body.innerText : '').toLowerCase();
    return (
      url.includes('se=true') ||
      url.includes('returnurl=') ||
      bodyText.includes('session expired') ||
      bodyText.includes('please log in again')
    );
  }

  detectVerificationRequired() {
    const captchas = this.findAll('captchaFrame').filter(el => {
      const src = (el.getAttribute('src') || '').toLowerCase();
      if (src.includes('size=invisible') || src.includes('recaptcha/api2/anchor') && el.getBoundingClientRect().width <= 80) {
        return false;
      }
      if (el.getAttribute('data-size') === 'invisible') return false;
      const rect = el.getBoundingClientRect();
      return rect.width >= 40 && rect.height >= 30;
    });
    if (captchas.length > 0) return true;

    const otpEls = this.findAll('otpContainer');
    if (otpEls.length > 0) return true;
    const otpInput = document.querySelector('input[name*="otp" i], #otp');
    return !!(otpInput && this.isElementVisible(otpInput));
  }

  detectPaymentGateway() {
    if (this.hasElement('paymentSection')) return true;
    const url = window.location.href.toLowerCase();
    return url.includes('/payment') || url.includes('/checkout') || url.includes('/gateway');
  }

  detectBookingConfirmation() {
    const el = this.find('confirmationBox');
    if (el && this.isElementVisible(el)) {
      return {
        confirmed: true,
        reference: el.innerText.trim()
      };
    }
    const bodyText = document.body ? document.body.innerText : '';
    const match = bodyText.match(/(?:Appointment Reference|Booking ID|Reference Number|Application Number)\s*[:#-]?\s*([A-Z0-9-]{6,20})/i);
    if (match) {
      return {
        confirmed: true,
        reference: match[1]
      };
    }
    return null;
  }
}
