# Visa Appointment Booking Assistant — Master Implementation Plan & Checklist

> **Reference Document:** [bot updated version scope.docx](./bot%20updated%20version%20scope.docx)  
> **Status:** All Phases (1-6) Implemented & Verified — Ready for Live Deployment  
> **Target Architecture:** Chrome Extension (Manifest V3) with Side Panel UI, Background Service Worker, Content Script Injected Automation Engine, and Deterministic State Machine.

---

## 📌 Agent Execution Instructions
1. **Rule of Checkpoints:** Before starting any phase or task, read this file to determine what has been completed and what is currently in progress.
2. **State Updates:** Update the checkboxes (`[x]`) and state badges as tasks and phases are completed.
3. **Manual Gate Rule:** When hitting a task marked `[MANUAL ACTION REQUIRED]`, stop automated execution, document the exact manual action in the chat, update the status to `WAITING_USER_INPUT`, and provide clear instructions to the user.

---

## 🏗️ Architectural Overview & Technical Stack

```
+-----------------------------------------------------------------------------------+
|                            Side Panel UI / Dashboard                              |
|   - Profile CRUD (Storage)      - Multi-account Switcher   - Live Status Board    |
|   - Workflow Controls (Start/Pause/Resume/Stop/Retry/Reset) - Diagnostic Logs     |
+-----------------------------------------------------------------------------------+
                                        | (Chrome Runtime Messaging)
                                        v
+-----------------------------------------------------------------------------------+
|                        Background Service Worker & State Machine                  |
|   - Deterministic State Tracker   - Account Queue Engine     - Rate-Limit Watcher |
|   - Checkpoint & Session Memory   - Notification Dispatcher                       |
+-----------------------------------------------------------------------------------+
                                        | (Tabs Script Injection / Messaging)
                                        v
+-----------------------------------------------------------------------------------+
|                       Content Script Portal Adapter Layer                         |
|   +---------------------+   +---------------------+   +------------------------+  |
|   | Availability Check  |   | Forced Calendar Nav |   | Form Autofill & Upload |  |
|   +---------------------+   +---------------------+   +------------------------+  |
|   +---------------------+   +---------------------+                               |
|   | OTP/CAPTCHA Detector|   | Payment Hand-off    |                               |
|   +---------------------+   +---------------------+                               |
+-----------------------------------------------------------------------------------+
                                        | (DOM Events & Portal Interaction)
                                        v
+-----------------------------------------------------------------------------------+
|                         Official Visa Appointment Portal                          |
+-----------------------------------------------------------------------------------+
```

---

## 🚀 Phases and Implementation Checklist

### Phase 1: Project Scaffolding & Manifest Setup
- [x] **Task 1.1:** Initialize Chrome Extension Manifest V3 (`manifest.json`) with side panel, storage, tabs, script injection permissions.
- [x] **Task 1.2:** Set up directory structure (`/src/panel`, `/src/background`, `/src/content`, `/src/adapters`, `/src/utils`).
- [x] **Task 1.3:** Create shared types, state definitions, and event constants (`types.js` / `constants.js`).

---

### Phase 2: Multi-Account Management & UI Control Panel
- [x] **Task 2.1:** Build Side Panel HTML/CSS layout (compact, high-contrast, clean status badges, action buttons: Start, Pause, Resume, Stop, Reset).
- [x] **Task 2.2:** Implement Multi-Account Profile Store (`chrome.storage.local` with isolated schemas per profile).
- [x] **Task 2.3:** Implement Profile Manager UI (Add, Edit, Enable/Disable, Remove, and Import/Export profiles).
- [x] **Task 2.4:** Build Live Status & Audit Log Panel (displays active account, current stage, last check time, rate-limit status, error codes).

---

### Phase 3: Core State Machine & Session Engine
- [x] **Task 3.1:** Implement the Finite State Machine (FSM) in Background Service Worker:
  - States: `IDLE`, `READY`, `RUNNING`, `CHECKING`, `SLOT_DETECTED`, `CALENDAR_SELECTION`, `VERIFICATION_REQUIRED`, `USER_ACTION_REQUIRED`, `PAYMENT_PENDING`, `COMPLETED`, `PAUSED`, `RATE_LIMITED`, `FAILED`, `NEEDS_REVIEW`.
- [x] **Task 3.2:** Implement Sequential Account Queueing & concurrency control (prevents race conditions and portal overloading).
- [x] **Task 3.3:** Implement Rate-Limit (HTTP 429) back-off and retry logic with jitter.
- [x] **Task 3.4:** Implement Session expiry detection and safe checkpoint recovery.

---

### Phase 4: Portal Adapter & Automation Modules
- [x] **Task 4.1:** Build configurable `PortalAdapter` base class (DOM selectors, button handlers, dynamic page mutation observers).
- [x] **Task 4.2:** Implement `AvailabilityMonitor` module (checks location, visa category, slot availability at configurable safe intervals).
- [x] **Task 4.3:** Implement `CalendarEngine` ("Forced Calendar" date navigation):
  - Forward/backward month boundary navigation using official portal controls.
  - Identification of enabled/available vs disabled dates.
  - Preference matching (e.g. earliest date or date within target range).
  - Slot revalidation immediately before submission (handles slot disappearance gracefully).
  - Prominent Appointment Slot Review Banner (Date, Time, Centre, Category) with [Change Slot] action.
  - Duplicate booking prevention for previously confirmed applicants.
- [x] **Task 4.4:** Implement `FormAutofill` module (maps account profile data to portal input fields without fabricating data).
- [x] **Task 4.5:** Implement `DocumentHelper` module (validates file size/format and assists upload per profile).

---

### Phase 5: Verification & Safety Checkpoints
- [x] **Task 5.1:** Implement Verification Detector (detects CAPTCHA, Cloudflare challenges, SMS/Email OTP).
  - Automatically transitions state to `VERIFICATION_REQUIRED`.
  - Pauses automated actions, triggers audio/visual user notification.
- [x] **Task 5.2:** Implement User Resume Gate (waits for operator to solve CAPTCHA/OTP on portal tab, then validates session before proceeding).
- [x] **Task 5.3:** Implement Payment Hand-off Module:
  - Detects transition to official payment gateway.
  - Enforces `PAYMENT_PENDING` state; strictly blocks automated card submissions.
  - Requires explicit operator confirmation before completing application.
- [x] **Task 5.4:** Implement Confirmation Detector (detects official booking reference number; otherwise marks as `NEEDS_REVIEW`).

---

### Phase 6: Testing, Hardening & Documentation
- [x] **Task 6.1:** Run simulated mock-portal tests across all 14 scenarios listed in scope document Section 19.
- [x] **Task 6.2:** Verify data isolation across multiple profiles.
- [x] **Task 6.3:** Complete User Manual, Configuration Guide, and Selector Customization Guide (`USER_MANUAL.md`).

---

## 🛑 Manual Touchpoints (Current Action Required)

| Gate # | Trigger / Step | Why Manual Action is Required | Operator Action Guide |
|---|---|---|---|
| **Gate 1** | **Extension Installation in Chrome** | Chrome requires developer authorization to load unpacked extension files. | Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select this project folder. |
| **Gate 2** | **Test in Mock Portal** | Validate end-to-end flow safely before live portal testing. | Open `tests/mock-portal/mock_portal.html` in Chrome, open the Side Panel, import `tests/sample_profiles.json`, and click **▶ Start**. |
| **Gate 3** | **Live Portal Login & Verification (`appointment.thespainvisa.com`)** | BLS Spain requires manual login, image CAPTCHA, and OTP verification before accessing `/Global/appointment/newappointment`. | Click **🌐 Open Portal** in the panel, log in manually on `appointment.thespainvisa.com`, navigate to **Book New Appointment**, and click **▶ Start** (or **Resume**). |

---

## 📊 Status Tracking Table

| Milestone | Target State | Completed Date | Notes |
|---|---|---|---|
| M1: Architecture & Checklist | Done | 2026-11-30 | Implementation plan created & aligned with Scope v2.0 |
| M2: Core Extension & UI | Done | 2026-11-30 | Manifest V3 + Side Panel UI + Profile Store |
| M3: State Machine & Queue | Done | 2026-11-30 | Deterministic state transitions & safe rate-limiting |
| M4: Calendar & Automation | Done | 2026-11-30 | Date navigation & form assistance adapter |
| M5: Verification & Safety Gates | Done | 2026-11-30 | OTP/CAPTCHA pause & payment hand-off safety |
| M6: Delivery & Verification | Done | 2026-12-01 | Adapted & verified for `appointment.thespainvisa.com` (BLS Spain Pakistan) + E2E tests |
