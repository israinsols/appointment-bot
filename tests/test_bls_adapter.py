import os
from playwright.sync_api import sync_playwright

BLS_STYLE_HTML = """
<!DOCTYPE html>
<html>
<head><title>Pakistan Spain Visa Test</title></head>
<body>
  <div class="form-group">
    <label for="rand_loc_99">Location</label>
    <input type="text" id="decoy_1" name="decoy_1" class="form-control entry-disabled" style="display:none;" />
    <div class="choices" id="choices_loc">
      <div class="choices__inner">Select Location</div>
      <div class="choices__list--dropdown">
        <div class="choices__item--choice">Islamabad</div>
        <div class="choices__item--choice">Lahore</div>
        <div class="choices__item--choice">Karachi</div>
      </div>
    </div>
  </div>

  <div class="form-group">
    <label for="rand_vtype">Visa Type</label>
    <div class="choices" id="choices_vtype">
      <div class="choices__inner">Select Visa Type</div>
      <div class="choices__list--dropdown">
        <div class="choices__item--choice">Schengen Visa / short-term</div>
        <div class="choices__item--choice">National Visa / Long-term Visa</div>
      </div>
    </div>
  </div>

  <div class="form-group">
    <label for="rand_vsub">Visa Sub Type</label>
    <div class="choices" id="choices_vsub">
      <div class="choices__inner">Select Visa Sub Type</div>
      <div class="choices__list--dropdown">
        <div class="choices__item--choice">Tourist Visa</div>
        <div class="choices__item--choice">Work Permit Visa</div>
      </div>
    </div>
  </div>

  <div class="form-group">
    <label for="rand_cat">Category</label>
    <div class="choices" id="choices_cat">
      <div class="choices__inner">Select Category</div>
      <div class="choices__list--dropdown">
        <div class="choices__item--choice">Normal</div>
        <div class="choices__item--choice">Premium</div>
      </div>
    </div>
  </div>

  <div class="form-group">
    <label for="rand_pass_42">Passport Number</label>
    <input type="text" id="decoy_pass" class="entry-disabled" style="display:none;" />
    <input type="text" id="rand_pass_42" name="xkz_981" class="form-control" />
  </div>

  <!-- BLS ManageApplicant Member Form Fields -->
  <div id="manageApplicantMock">
    <div class="form-group">
      <label for="ma_rel">Relationship With Primary Applicant *</label>
      <select id="ma_rel"><option value="">--Select--</option><option value="Self">Self</option><option value="Spouse">Spouse</option></select>
    </div>
    <div class="form-group">
      <label for="ma_fn">First Name(Given Name) *</label>
      <input type="text" id="ma_fn" />
    </div>
    <div class="form-group">
      <label for="ma_sur">Surname (Family Name) *</label>
      <input type="text" id="ma_sur" />
    </div>
    <div class="form-group">
      <label for="ma_sur_birth">Surname At Birth *</label>
      <input type="text" id="ma_sur_birth" />
    </div>
    <div class="form-group">
      <label for="ma_pob">Place Of Birth *</label>
      <input type="text" id="ma_pob" />
    </div>
    <div class="form-group">
      <label for="ma_cob">Country Of Birth *</label>
      <select id="ma_cob"><option value="">--Select--</option><option value="Pakistan">Pakistan</option></select>
    </div>
    <div class="form-group">
      <label for="ma_gender">Gender *</label>
      <select id="ma_gender"><option value="">--Select--</option><option value="Male">Male</option><option value="Female">Female</option></select>
    </div>
    <div class="form-group">
      <label for="ma_marital">Marital Status *</label>
      <select id="ma_marital"><option value="">--Select--</option><option value="Single">Single</option><option value="Married">Married</option></select>
    </div>
  </div>

  <!-- Hidden decoy / invisible captcha (must NOT trigger false-positive verification) -->
  <div id="captcha" style="display: none;"></div>
  <div class="grecaptcha-badge"><iframe src="https://www.google.com/recaptcha/api2/anchor?size=invisible" width="256" height="60"></iframe></div>

  <!-- Flatpickr Calendar Structure -->
  <div class="flatpickr-calendar">
    <div class="flatpickr-months">
      <span class="flatpickr-prev-month">Prev</span>
      <div class="flatpickr-current-month">
        <span class="cur-month">November</span>
        <input class="cur-year" type="number" value="2026" />
      </div>
      <span class="flatpickr-next-month">Next</span>
    </div>
    <div class="flatpickr-days">
      <span class="flatpickr-day flatpickr-disabled" aria-label="November 10, 2026">10</span>
      <span class="flatpickr-day" aria-label="November 18, 2026">18</span>
      <span class="flatpickr-day" aria-label="November 26, 2026">26</span>
    </div>
  </div>
</body>
</html>
"""

def test_bls_adapter_dom():
    print("==================================================")
    print("RUNNING BLS SPAIN ADAPTER & DOM VERIFICATION")
    print("==================================================")

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        page.set_content(BLS_STYLE_HTML)

        with open("src/adapters/portal_adapter.js", "r", encoding="utf-8") as f:
            adapter_src = f.read().replace("export const ", "const ").replace("export class ", "class ")
        with open("src/adapters/calendar_engine.js", "r", encoding="utf-8") as f:
            cal_src = f.read().replace("export function ", "function ").replace("export class ", "class ")

        result = page.evaluate(f"""async () => {{
            {adapter_src}
            {cal_src}

            const adapter = new PortalAdapter();
            const cal = new CalendarEngine(adapter);

            const selected = {{}};
            document.querySelectorAll('.choices').forEach(wrap => {{
                wrap.querySelectorAll('.choices__item--choice').forEach(c => {{
                    c.addEventListener('click', () => {{ selected[wrap.id] = c.innerText; }});
                }});
            }});

            // 1. Test Islamabad National Work Permit Normal flow
            await adapter.selectDropdownValue(adapter.findVisibleFieldByLabel(LabelKeywordMap.centre), 'Islamabad');
            await adapter.selectDropdownValue(adapter.findVisibleFieldByLabel(LabelKeywordMap.category), 'National Visa/Long-term Visa');
            await adapter.selectDropdownValue(adapter.findVisibleFieldByLabel(LabelKeywordMap.subCategory), 'work permit visa');
            await adapter.selectDropdownValue(adapter.findVisibleFieldByLabel(LabelKeywordMap.apptType), 'Normal');

            // 2. Label-based resolution with decoy hidden inputs
            const passField = adapter.findVisibleFieldByLabel(LabelKeywordMap.passport);
            if (!passField || passField.id !== 'rand_pass_42') {{
                throw new Error('Failed to resolve visible passport field, got: ' + (passField ? passField.id : null));
            }}
            await adapter.setInputValue(passField, 'PK887766');

            // 3. Flatpickr month & deadline-filtered selection (deadline 2026-11-20)
            const monthText = await cal.getCurrentCalendarMonth();
            const selRes = await cal.selectBestAvailableDate({{
                targetMonth: '2026-11',
                dateMin: '2026-11-01',
                dateMax: '2026-11-20'
            }});

            // 4. Hidden/invisible captcha must NOT trigger false positive
            const falseCaptcha = adapter.detectVerificationRequired();

            // 5. ManageApplicant Member Form field resolution & autofill
            await adapter.selectDropdownValue(adapter.findVisibleFieldByLabel(LabelKeywordMap.relationship), 'Self');
            await adapter.setInputValue(adapter.findVisibleFieldByLabel(LabelKeywordMap.firstName), 'Ahmed');
            await adapter.setInputValue(adapter.findVisibleFieldByLabel(LabelKeywordMap.surname), 'Khan');
            await adapter.setInputValue(adapter.findVisibleFieldByLabel(LabelKeywordMap.surnameAtBirth), 'Khan');
            await adapter.setInputValue(adapter.findVisibleFieldByLabel(LabelKeywordMap.placeOfBirth), 'Islamabad');
            await adapter.selectDropdownValue(adapter.findVisibleFieldByLabel(LabelKeywordMap.countryOfBirth), 'Pakistan');
            await adapter.selectDropdownValue(adapter.findVisibleFieldByLabel(LabelKeywordMap.gender), 'Male');
            await adapter.selectDropdownValue(adapter.findVisibleFieldByLabel(LabelKeywordMap.maritalStatus), 'Married');

            const maValues = {{
                rel: document.getElementById('ma_rel').value,
                fn: document.getElementById('ma_fn').value,
                sur: document.getElementById('ma_sur').value,
                surBirth: document.getElementById('ma_sur_birth').value,
                pob: document.getElementById('ma_pob').value,
                cob: document.getElementById('ma_cob').value,
                gender: document.getElementById('ma_gender').value,
                marital: document.getElementById('ma_marital').value
            }};

            return {{
                selected,
                passportVal: passField.value,
                monthText,
                selRes,
                falseCaptcha,
                maValues
            }};
        }}""")

        assert result["selected"]["choices_loc"] == "Islamabad"
        assert result["selected"]["choices_vtype"] == "National Visa / Long-term Visa"
        assert result["selected"]["choices_vsub"] == "Work Permit Visa"
        assert result["selected"]["choices_cat"] == "Normal"
        assert result["passportVal"] == "PK887766"
        assert "November" in result["monthText"] and "2026" in result["monthText"]
        assert result["selRes"]["success"] is True
        assert result["selRes"]["selectedDate"] == "2026-11-18"
        assert result["falseCaptcha"] is False
        assert result["maValues"] == {
            "rel": "Self",
            "fn": "Ahmed",
            "sur": "Khan",
            "surBirth": "Khan",
            "pob": "Islamabad",
            "cob": "Pakistan",
            "gender": "Male",
            "marital": "Married",
        }

        print("1. [PASS] 4-step BLS Spain dropdowns resolved & selected accurately (Islamabad -> National Visa -> Work Permit -> Normal).")
        print("2. [PASS] Visible label resolution skipped BLS hidden decoy input (.entry-disabled).")
        print("3. [PASS] Flatpickr calendar parsed aria-label & selected 2026-11-18 within deadline.")
        print("4. [PASS] Hidden/invisible reCAPTCHA badge did not trigger false-positive CAPTCHA pause.")
        print("5. [PASS] BLS ManageApplicant Member Form fields mapped & autofilled accurately.")

        browser.close()

    print("==================================================")
    print("ALL BLS SPAIN ADAPTER TESTS PASSED (100%)")
    print("==================================================")

if __name__ == "__main__":
    test_bls_adapter_dom()
