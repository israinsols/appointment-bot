# Visa Appointment Assistant — User & Developer Manual

> **Software Version:** 2.0.0  
> **Architecture:** Chrome Extension (Manifest V3) + Deterministic State Machine  
> **Reference Document:** [bot updated version scope.docx](./bot%20updated%20version%20scope.docx)

---

## 📖 Table of Contents
1. [Overview & Features](#1-overview--features)
2. [Installation in Google Chrome](#2-installation-in-google-chrome)
3. [Running Local Test Simulation (Mock Portal)](#3-running-local-test-simulation-mock-portal)
4. [Managing Applicant Profiles](#4-managing-applicant-profiles)
5. [Operator Guide for Manual Checkpoints](#5-operator-guide-for-manual-checkpoints)
6. [Adapting Selectors to Live Visa Portals](#6-adapting-selectors-to-live-visa-portals)
7. [Compliance & Security Guarantee](#7-compliance--security-guarantee)

---

## 1. Overview & Features

The Visa Appointment Assistant is a compliant, modular browser extension designed to eliminate repetitive manual checking while keeping the human operator in complete control:

* **Isolated Multi-Account Management:** Add and manage profiles from a single panel. Account switching is strictly sandboxed; data and sessions never leak across profiles.
* **Deterministic State Machine:** Tracks each stage clearly (`Idle` → `Checking` → `Slot Detected` → `Calendar Selection` → `Verification Required` → `Payment Pending` → `Completed`).
* **Controlled Date Navigation ("Forced Calendar"):** Navigates calendar months forward and backward to detect open slots and selects only valid dates offered by the official interface.
* **Safe Rate-Limit Backoff:** Compliant polling with exponential backoff on HTTP 429 to protect accounts from IP bans.
* **Security Checkpoints:** Automatically pauses and emits audible/visual alerts on CAPTCHA, SMS/Email OTP, and payment gates.

---

## 2. Installation in Google Chrome

Follow these 4 simple steps to install the assistant:

1. Open **Google Chrome**.
2. In the URL address bar, enter:  
   ```
   chrome://extensions/
   ```
3. In the top-right corner, switch the **Developer mode** toggle to **ON**.
4. In the top-left corner, click **Load unpacked**, browse to this directory:
   ```
   the project root folder
   ```
   and click **Select Folder**.

The extension icon **"Visa Appointment Assistant"** will now appear in your browser extensions bar. Click it to open the Side Panel.

---

## 3. Running Local Test Simulation (Mock Portal)

Before running on live visa portals, test every scenario safely offline:

1. In Chrome, open the mock portal file:
   ```
   `tests/mock-portal/mock_portal.html`
   ```
   *(You can drag and drop this file directly into an open Chrome tab)*.
2. Open the Visa Assistant Side Panel.
3. Switch to the **Profiles** tab in the side panel, click **Import**, and select:
   ```
   `tests/sample_profiles.json`
   ```
4. Return to the **Dashboard** tab and click **▶ Start**.
5. Watch the bot automatically:
   * Read the selected profile
   * Choose centre and category
   * Detect the available date on the calendar (e.g. October 14)
   * Advance to the applicant details form and autofill details.
6. Use the yellow simulation buttons at the top of the mock portal to test:
   * **Trigger OTP/CAPTCHA:** Watch the bot pause with the "Verification Required" banner and sound an alert. Solve it on the page and click **Resume**.
   * **Trigger Rate Limit 429:** Watch the bot enter cooling-down state and schedule a safe retry.
   * **Proceed to Payment:** Watch the bot stop at the payment screen without attempting to charge.

---

## 4. Managing Applicant Profiles

* **Add Profile:** Click **+ Add Profile** in the Profiles tab. Enter the applicant's name, passport number, date of birth, contact details, target centre, and preferred dates.
* **Enable / Disable:** Toggle profiles ON or OFF so you can selectively queue specific applicants.
* **Export / Backup:** Click **Export** to save all configured profiles to a `.json` backup file.
* **Import:** Click **Import** to load profiles onto any workstation.

---

## 5. Operator Guide for Manual Checkpoints

| Checkpoint | What Happens | What You Must Do |
|---|---|---|
| **Appointment Slot Review** | Bot displays prominent blue review card above applicant form with selected Date, Time Slot, and Centre. | Review the chosen appointment slot. If you want a different time or date, click **✏️ Change Date / Time** to jump back to the calendar before submitting. |
| **OTP / 2FA Challenge** | Bot detects SMS/Email OTP field, pauses automation, and sets state to `Verification Required`. | Check your phone/email for the code, type it directly into the visa page input, click verify on the page, then click **Resume** on the bot panel. |
| **CAPTCHA Challenge** | Bot detects Turnstile, reCAPTCHA, or puzzle challenge and pauses. | Solve the puzzle manually on the portal page, then click **Resume**. |
| **Payment Screen** | Bot sets status to `Payment Pending` and halts all form submissions. | Review the booking fee and enter your card details directly on the bank payment gateway. |
| **Session Expired** | Portal logs out due to inactivity; bot sets status to `User Action Required`. | Re-enter your portal password on the website, then click **Resume**. |

---

## 6. Live Portal Usage (BLS Spain Pakistan — `appointment.thespainvisa.com`)

The assistant is pre-configured for **`https://appointment.thespainvisa.com/Global/account/login`**:

1. Click **🌐 Open Portal** in the Side Panel Dashboard (or open `https://appointment.thespainvisa.com/Global/account/login` manually).
2. **Manual Login Checkpoint:** Enter your credentials on the BLS Spain website and complete the image CAPTCHA / OTP verification manually.
3. Click **Book New Appointment** (`/Global/appointment/newappointment`).
4. In the Extension Side Panel, select or enable your applicant profile(s):
   * **Karachi Test Preset:** Location `Karachi`, Visa Type `Schengen Visa/short-term`, Visa Sub Type `tourist visa`, Category `Normal`.
   * **Islamabad Target Preset:** Location `Islamabad`, Visa Type `National Visa/Long-term Visa`, Visa Sub Type `work permit visa`, Category `Normal`.
5. Set your Target Month & Deadlines and click **▶ Start** (or click **▶** on an individual profile card to run just that account).
6. **Recommended Safe Settings:** Keep Poll Interval at **25 seconds or higher** and Backoff at **90 seconds** to avoid triggering BLS `HTTP 429 Too Many Requests`.

### Adapting Selectors
All website DOM selectors and label-matching keywords are isolated in:
[src/adapters/portal_adapter.js](./src/adapters/portal_adapter.js) and [src/content/content_script.js](./src/content/content_script.js).

Because BLS Spain uses dynamic randomized input IDs (`entry-disabled` decoy fields), **Choices.js**, **Kendo UI**, and **Flatpickr**, the adapter resolves visible inputs via `<label>` matching first and falls back to CSS selectors.

---

## 7. Compliance & Security Guarantee

* **No Credential Storage:** The extension does not record passwords, CVV codes, or bank tokens.
* **Audit Trail:** All events are recorded in local storage under the **Audit Logs** tab with sensitive fields automatically redacted.
* **Rate-Limit Respect:** The bot complies with HTTP 429 and server back-off signals, preventing IP blacklisting.
