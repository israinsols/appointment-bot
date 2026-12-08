import json
from playwright.sync_api import sync_playwright

# Exact DOM structure matching Screenshot 2026-12-03 155139.png:
# Kendo DatePicker "Appointment Date *" (hidden popup calendar until [📅] clicked)
# + "Appointment Slot *" <select> populated dynamically after date selection
# + amber "Submit" button.
BLS_APPT_SLOT_HTML = """
<!DOCTYPE html>
<html>
<body>
  <form id="slotForm">
    <div class="form-group">
      <label for="rand_appt_date">Appointment Date *</label>
      <span class="k-widget k-datepicker">
        <span class="k-picker-wrap">
          <input id="rand_appt_date" type="text" class="k-input" />
          <span id="cal_trigger_btn" class="k-select" role="button" onclick="openCal()">📅</span>
        </span>
      </span>
    </div>

    <div class="form-group">
      <label for="rand_appt_slot">Appointment Slot *</label>
      <div id="slotContainer"></div>
    </div>

    <button id="slotSubmitBtn" type="button" onclick="window.__submitted = !window.__slotLoading">Submit</button>
    <div id="slotLoader" class="spinner-border" style="display: none; width: 24px; height: 24px;"></div>
  </form>

  <!-- Hidden Kendo Calendar Popup until trigger clicked -->
  <div id="kendoCalPopup" class="k-calendar" style="display: none;">
    <div class="k-header">
      <a class="k-nav-prev" onclick="prevCalMonth()">Prev</a>
      <a class="k-nav-fast" id="calHeaderTitle">December 2026</a>
      <a class="k-nav-next">Next</a>
    </div>
    <table>
      <tbody>
        <tr>
          <td class="k-state-disabled"><a class="k-link" data-value="2026/11/10">10</a></td>
          <td><a class="k-link" data-value="2026/11/16" title="Wednesday, December 16, 2026" onclick="pickDate('2026-12-16')">16</a></td>
          <td><a class="k-link" data-value="2026/11/22" title="Tuesday, December 22, 2026" onclick="pickDate('2026-12-22')">22</a></td>
        </tr>
      </tbody>
    </table>
  </div>

  <script>
    window.__submitted = false;
    window.__slotLoading = false;
    function openCal() {
      document.getElementById('kendoCalPopup').style.display = 'block';
    }
    function pickDate(dStr) {
      document.getElementById('rand_appt_date').value = dStr;
      // Simulate BLS AJAX delay populating Appointment Slot * dropdown
      const slotContainer = document.getElementById('slotContainer');
      slotContainer.innerHTML = '';
      setTimeout(() => {
        const newSelect = document.createElement('select');
        newSelect.id = 'rand_appt_slot';
        newSelect.innerHTML = '<option value="">--Select--</option><option value="10:00">10:00 AM - 10:30 AM</option><option value="11:00">11:00 AM - 11:30 AM</option>';
        newSelect.addEventListener('change', () => {
          window.__slotLoading = true;
          document.getElementById('slotLoader').style.display = 'block';
          setTimeout(() => {
            window.__slotLoading = false;
            document.getElementById('slotLoader').style.display = 'none';
          }, 400);
        });
        slotContainer.appendChild(newSelect);
      }, 3200);
    }
  </script>
</body>
</html>
"""

def test_appointment_date_and_slot_autofill():
    print("==================================================")
    print("RUNNING BLS APPOINTMENT DATE & SLOT SCREEN TEST")
    print("==================================================")

    with open("tests/sample_profiles.json", "r", encoding="utf-8") as f:
        profile = json.load(f)[0]

    with open("src/content/content_script.js", "r", encoding="utf-8") as f:
        cs_src = f.read()

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        page.set_content(BLS_APPT_SLOT_HTML)

        page.evaluate("""() => {
            window.__listeners = [];
            window.__sent = [];
            window.chrome = {
                runtime: {
                    id: 'test-ext',
                    onMessage: { addListener: (fn) => window.__listeners.push(fn) },
                    sendMessage: (msg) => { window.__sent.push(msg); return Promise.resolve(); }
                }
            };
        }""")
        page.evaluate(cs_src)

        # Test 1: Manual Autofill ("📝 Autofill Form") fills Appointment Date & Slot without submitting
        page.evaluate("""async (profile) => {
            for (const fn of window.__listeners) {
                fn({ action: 'AUTOFILL_CURRENT_FORM', profile }, {}, () => {});
            }
            await new Promise(r => setTimeout(r, 4500));
        }""", profile)

        res = page.evaluate("""() => ({
            dateVal: document.getElementById('rand_appt_date').value,
            slotVal: document.getElementById('rand_appt_slot')?.value || '',
            submitted: window.__submitted,
            sentTypes: window.__sent.map(m => m.type)
        })""")

        assert res["dateVal"] == "2026-12-16", f"Expected 2026-12-16, got {res['dateVal']}"
        assert res["slotVal"] == "10:00", f"Expected 10:00, got {res['slotVal']}"
        assert res["submitted"] is False, "Manual Autofill should not auto-click Submit"
        assert "DATE_SELECTED" in res["sentTypes"]
        print("1. [PASS] Opened Kendo DatePicker popup, skipped disabled day 10, picked 2026-12-16.")
        print("2. [PASS] Waited for AJAX slot load & selected '10:00 AM - 10:30 AM' in Appointment Slot *.")

        # Test 2: Automated workflow (EXECUTE_CALENDAR_SELECTION) excludes 10:00 AM slot & clicks Submit
        page.evaluate("""async (profile) => {
            for (const fn of window.__listeners) {
                fn({
                    action: 'EXECUTE_CALENDAR_SELECTION',
                    profile,
                    excludedSlots: [{ date: '2026-12-16', time: '10:00 AM - 10:30 AM' }]
                }, {}, () => {});
            }
            await new Promise(r => setTimeout(r, 4500));
        }""", profile)

        res2 = page.evaluate("""() => ({
            slotVal: document.getElementById('rand_appt_slot')?.value || '',
            submitted: window.__submitted
        })""")

        assert res2["slotVal"] == "11:00", f"Expected 11:00 (excluding 10:00), got {res2['slotVal']}"
        assert res2["submitted"] is True, "Automated selection should submit after valid slot selection"
        print("3. [PASS] Automated mode picked next non-excluded slot (11:00) and clicked Submit.")

        browser.close()

    print("==================================================")
    print("BLS APPOINTMENT DATE & SLOT SCREEN TEST PASSED!")
    print("==================================================")


def test_availability_check_does_not_reselect_unchanged_filters():
    html = """
    <form>
      <div class="form-group">
        <label for="centre">Location</label>
        <select id="centre"><option selected>Islamabad</option></select>
      </div>
      <div class="form-group">
        <label for="category">Visa Type</label>
        <select id="category"><option selected>National Visa/Long-term Visa</option></select>
      </div>
      <div class="form-group">
        <label for="subCategory">Visa Sub Type</label>
        <select id="subCategory"><option selected>work permit visa</option></select>
      </div>
      <div class="form-group">
        <label for="AppointmentType">Appointment Type</label>
        <select id="AppointmentType"><option selected>Normal</option></select>
      </div>
      <div class="form-group">
        <label for="AppointmentDate">Appointment Date</label>
        <input id="AppointmentDate" type="text">
      </div>
    </form>
    """

    with open("src/content/content_script.js", "r", encoding="utf-8") as f:
        cs_src = f.read()

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        page.set_content(html)
        page.evaluate("""() => {
            window.__listeners = [];
            window.__sent = [];
            window.__filterChanges = 0;
            document.querySelectorAll('select').forEach(el =>
                el.addEventListener('change', () => window.__filterChanges++)
            );
            window.chrome = {
                runtime: {
                    id: 'test-ext',
                    onMessage: { addListener: fn => window.__listeners.push(fn) },
                    sendMessage: msg => { window.__sent.push(msg); return Promise.resolve(); }
                }
            };
        }""")
        page.evaluate(cs_src)
        page.evaluate("""async () => {
            for (const fn of window.__listeners) {
                fn({
                    action: 'CHECK_AVAILABILITY',
                    profile: {
                        centre: 'Islamabad',
                        category: 'National Visa/Long-term Visa',
                        subCategory: 'work permit visa',
                        apptType: 'Normal'
                    }
                }, {}, () => {});
            }
            await new Promise(resolve => setTimeout(resolve, 700));
        }""")

        result = page.evaluate("""() => ({
            filterChanges: window.__filterChanges,
            sentTypes: window.__sent.map(message => message.type)
        })""")
        assert result["filterChanges"] == 0, "Unchanged Islamabad filters should not be reselected"
        assert "NO_SLOTS" in result["sentTypes"], "Availability check should complete normally"
        browser.close()


if __name__ == "__main__":
    test_appointment_date_and_slot_autofill()
