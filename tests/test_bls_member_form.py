import json
from playwright.sync_api import sync_playwright

BLS_MEMBER_FORM_HTML = """
<!DOCTYPE html>
<html>
<body>
  <div class="section-bar">1. Personal Details</div>
  <div class="row">
    <div class="col-md-4"><div class="lbl"><label>Relationship With Primary Applicant*</label></div><div><select id="rel"><option>--Select--</option><option>Spouse</option><option>Child</option></select></div></div>
    <div class="col-md-4"><div class="lbl"><label>First Name(Given Name)*</label></div><div><input id="fn" type="text" /></div></div>
    <div class="col-md-4"><div class="lbl"><label>Surname (Family Name)*</label></div><div><input id="sur" type="text" /></div></div>
    <div class="col-md-4"><div class="lbl"><label>Surname At Birth*</label></div><div><input id="sur_birth" type="text" /></div></div>
    <div class="col-md-4"><div class="lbl"><label>Gender*</label></div><div><select id="gender"><option>--Select--</option><option>Female</option><option>Male</option></select></div></div>
    <div class="col-md-4"><div class="lbl"><label>Current Nationality*</label></div><div><select id="nat"><option>--Select--</option><option>India</option><option>Pakistan</option></select></div></div>
    <div class="col-md-4"><div class="lbl"><label>Marital Status*</label></div><div><select id="marital"><option>--Select--</option><option>Single</option><option>Married</option></select></div></div>
  </div>

  <div class="section-bar">3. Passport Details</div>
  <div class="row">
    <div class="col-md-4"><label>Passport Type*</label><select id="ptype"><option>--Select--</option><option>Ordinary</option></select></div>
    <div class="col-md-4"><label>Passport No*</label><input id="pno" type="text" /></div>
    <div class="col-md-4"><label>Issue Country*</label><select id="pcountry"><option>--Select--</option><option>Pakistan</option></select></div>
  </div>

  <div class="section-bar">4. Address & Contact Details</div>
  <div class="row">
    <div class="col-md-4"><label>Home Address Line1*</label><input id="addr1" type="text" /></div>
    <div class="col-md-4"><label>Country*</label><select id="addr_country"><option>--Select--</option><option>Pakistan</option><option>Spain</option></select></div>
    <div class="col-md-4"><label>City*</label><input id="addr_city" type="text" /></div>
    <div class="col-md-4"><label>Postal Code*</label><input id="postal" type="text" /></div>
    <div class="col-md-4"><label>Contact Number*</label><input id="app_phone" type="text" /></div>
  </div>

  <div class="section-bar">6. Employer Details. For Students, details of educational establishment</div>
  <div class="row">
    <div class="col-md-4"><label>Name*</label><input id="emp_name" type="text" /></div>
    <div class="col-md-4"><label>Contact Number*</label><input id="emp_phone" type="text" /></div>
    <div class="col-md-4"><label>Address*</label><input id="emp_addr" type="text" /></div>
    <div class="col-md-4"><label>Occupation*</label><select id="emp_occ"><option>--Select--</option><option>Employee</option></select></div>
  </div>

  <div class="section-bar">7. Travel Information</div>
  <div class="row">
    <div class="col-md-4"><label>Purpose Of Journey*</label><select id="purpose"><option>--Select--</option><option>Tourism</option><option>Work</option></select></div>
    <div class="col-md-4"><label>Number Of Entries Requested*</label><select id="entries"><option>--Select--</option><option>Single entry</option><option>Multiple entries</option></select></div>
    <div class="col-md-4"><label>Intended Stay Duration*</label><input id="stay" type="text" /></div>
  </div>

  <div class="section-bar">9. Fingerprints collected previously for the purpose of applying for a schengen visa</div>
  <div class="row">
    <div><label><input type="radio" id="fp_59" name="fp" /> Fingerprints taken in last 59 months for Schengen visa applications</label></div>
    <div class="col-md-4"><label>Previous Finger Print Date *</label><input id="fp_date" type="text" /></div>
  </div>

  <div class="section-bar">10. Entry Permit for the final country of destination, where applicable</div>
  <div class="row">
    <div class="col-md-4"><label>Final Destination Issued By Country</label><select id="fd_country"><option>--Select--</option><option>Spain</option></select></div>
    <div class="col-md-4"><label>Final Destination Valid From Date</label><input id="fd_from" type="text" /></div>
    <div class="col-md-4"><label>Final Destination Valid To Date</label><input id="fd_to" type="text" /></div>
  </div>

  <div class="section-bar">11. Details of the inviting person(s) in the member state(s).</div>
  <div><label><input type="radio" id="rad_hotel" name="inv" /> Hotel(s) or temporary accommodation(s) in the member state(s)</label></div>
  <div class="section-bar">Inviting Company/Organization/Hotel Details</div>
  <div class="row">
    <div class="col-md-4"><label>Name*</label><input id="inv_name" type="text" /></div>
    <div class="col-md-4"><label>Country*</label><select id="inv_country"><option>--Select--</option><option>Pakistan</option><option>Spain</option></select></div>
    <div class="col-md-4"><label>City*</label><input id="inv_city" type="text" /></div>
    <div class="col-md-4"><label>Address*</label><input id="inv_addr" type="text" /></div>
    <div class="col-md-4"><label>Email*</label><input id="inv_email" type="text" /></div>
    <div class="col-md-4"><label>Contact Number*</label><input id="inv_phone" type="text" /></div>
    <div class="col-md-4"><label>Fax No Text</label><input id="inv_fax" type="text" /></div>
  </div>

  <div class="section-bar">Contact Person Details</div>
  <div class="row">
    <div class="col-md-4"><label>Name*</label><input id="cp_name" type="text" /></div>
    <div class="col-md-4"><label>Surname (Family Name)*</label><input id="cp_sur" type="text" /></div>
    <div class="col-md-4"><label>Country*</label><select id="cp_country"><option>--Select--</option><option>Pakistan</option><option>Spain</option></select></div>
    <div class="col-md-4"><label>City*</label><input id="cp_city" type="text" /></div>
    <div class="col-md-4"><label>Zip Code*</label><input id="cp_zip" type="text" /></div>
    <div class="col-md-4"><label>Address*</label><input id="cp_addr" type="text" /></div>
    <div class="col-md-4"><label>Contact Number*</label><input id="cp_phone" type="text" /></div>
    <div class="col-md-4"><label>Email*</label><input id="cp_email" type="text" /></div>
    <div class="col-md-4"><label>Fax No Text</label><input id="cp_fax" type="text" /></div>
  </div>

  <div class="section-bar">12. Cost of travelling and living during the applicant's stay is covered</div>
  <div class="row">
    <div class="col-md-4"><label>Cost Covered By *</label><select id="cost_by"><option>--Select--</option><option>By the applicant himself/herself</option></select></div>
    <div class="col-md-4"><label>Means Of Support*</label><select id="means"><option>--Select--</option><option>Cash</option></select></div>
  </div>

  <div class="section-bar">13. Personal data of the family member who is an EU, EEA or CH citizen</div>
  <div class="row">
    <div class="col-md-4"><label>Surname (Family Name)</label><input id="eu_sur" type="text" /></div>
    <div class="col-md-4"><label>First Name(Given Name)</label><input id="eu_fn" type="text" /></div>
    <div class="col-md-4"><label>Date of Birth</label><input id="eu_dob" type="text" /></div>
    <div class="col-md-4"><label>Nationality</label><select id="eu_nat"><option>--Select--</option><option>Spain</option></select></div>
    <div class="col-md-4"><label>Document Number</label><input id="eu_doc" type="text" /></div>
  </div>

  <div class="section-bar">14. Family relationship with an EU, EEA or CH citizen</div>
  <div class="row">
    <div class="col-md-4"><label>Relationship</label><select id="eu_rel"><option>--Select--</option><option>Spouse</option></select></div>
  </div>
</body>
</html>
"""

def test_member_form_autofill():
    print("==================================================")
    print("RUNNING 14-SECTION BLS MEMBER FORM AUTOFILL TEST")
    print("==================================================")

    with open("tests/sample_profiles.json", "r", encoding="utf-8") as f:
        profile = json.load(f)[0]

    with open("src/content/content_script.js", "r", encoding="utf-8") as f:
        cs_src = f.read()

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        page.set_content(BLS_MEMBER_FORM_HTML)

        # Stub minimal chrome.runtime.onMessage in browser context
        page.evaluate("""() => {
            window.__listeners = [];
            window.chrome = {
                runtime: {
                    id: 'test-ext',
                    onMessage: { addListener: (fn) => window.__listeners.push(fn) },
                    sendMessage: () => Promise.resolve()
                }
            };
        }""")
        page.evaluate(cs_src)
        page.evaluate("""async (profile) => {
            for (const fn of window.__listeners) {
                fn({ action: 'AUTOFILL_CURRENT_FORM', profile }, {}, () => {});
            }
            await new Promise(r => setTimeout(r, 400));
        }""", profile)

        vals = page.evaluate("""() => ({
            rel: document.getElementById('rel').value,
            fn: document.getElementById('fn').value,
            sur: document.getElementById('sur').value,
            sur_birth: document.getElementById('sur_birth').value,
            gender: document.getElementById('gender').value,
            nat: document.getElementById('nat').value,
            marital: document.getElementById('marital').value,
            ptype: document.getElementById('ptype').value,
            pno: document.getElementById('pno').value,
            pcountry: document.getElementById('pcountry').value,
            addr1: document.getElementById('addr1').value,
            addr_country: document.getElementById('addr_country').value,
            addr_city: document.getElementById('addr_city').value,
            postal: document.getElementById('postal').value,
            app_phone: document.getElementById('app_phone').value,
            emp_name: document.getElementById('emp_name').value,
            emp_phone: document.getElementById('emp_phone').value,
            emp_addr: document.getElementById('emp_addr').value,
            emp_occ: document.getElementById('emp_occ').value,
            purpose: document.getElementById('purpose').value,
            entries: document.getElementById('entries').value,
            stay: document.getElementById('stay').value,
            rad_hotel: document.getElementById('rad_hotel').checked,
            inv_name: document.getElementById('inv_name').value,
            inv_country: document.getElementById('inv_country').value,
            inv_city: document.getElementById('inv_city').value,
            inv_addr: document.getElementById('inv_addr').value,
            inv_email: document.getElementById('inv_email').value,
            inv_phone: document.getElementById('inv_phone').value,
            inv_fax: document.getElementById('inv_fax').value,
            cp_name: document.getElementById('cp_name').value,
            cp_sur: document.getElementById('cp_sur').value,
            cp_country: document.getElementById('cp_country').value,
            cp_city: document.getElementById('cp_city').value,
            cp_zip: document.getElementById('cp_zip').value,
            cp_addr: document.getElementById('cp_addr').value,
            cp_phone: document.getElementById('cp_phone').value,
            cp_email: document.getElementById('cp_email').value,
            cp_fax: document.getElementById('cp_fax').value,
            fn_color: document.getElementById('fn').style.color,
            cost_by: document.getElementById('cost_by').value,
            means: document.getElementById('means').value,
            fp_59: document.getElementById('fp_59').checked,
            fp_date: document.getElementById('fp_date').value,
            fd_country: document.getElementById('fd_country').value,
            fd_from: document.getElementById('fd_from').value,
            fd_to: document.getElementById('fd_to').value,
            eu_sur: document.getElementById('eu_sur').value,
            eu_fn: document.getElementById('eu_fn').value,
            eu_dob: document.getElementById('eu_dob').value,
            eu_nat: document.getElementById('eu_nat').value,
            eu_doc: document.getElementById('eu_doc').value,
            eu_rel: document.getElementById('eu_rel').value
        })""")

        assert vals["rel"] == "Spouse"
        assert vals["fn"] == "Test"
        assert vals["sur"] == "Applicant"
        assert vals["sur_birth"] == "Applicant"
        assert vals["gender"] == "Male", f"Expected Male, got {vals['gender']}"
        assert vals["nat"] == "Pakistan"
        assert vals["marital"] == "Single"
        assert vals["ptype"] == "Ordinary"
        assert vals["pno"] == "TEST-PASSPORT-001"
        assert vals["pcountry"] == "Pakistan"
        assert vals["addr1"] == "Test Address 1"
        assert vals["addr_country"] == "Pakistan"
        assert vals["addr_city"] == "Test City"
        assert vals["postal"] == "00000"
        assert vals["app_phone"] == "0000000000"
        assert vals["emp_name"] == "Example Employer"
        assert vals["emp_phone"] == "0000000000"
        assert vals["emp_addr"] == "Test Employer Address"
        assert vals["emp_occ"] == "Employee"
        assert vals["purpose"] == "Tourism"
        assert vals["entries"] == "Single entry"
        assert vals["stay"] == "15"
        assert vals["rad_hotel"] is True
        assert vals["inv_name"] == "Example Hotel"
        assert vals["inv_country"] == "Spain"
        assert vals["inv_city"] == "Example City"
        assert vals["inv_email"] == "hotel@example.invalid"
        assert vals["inv_phone"] == "0000000000"
        assert vals["inv_fax"] == "0000000000"
        assert vals["cp_name"] == "Example"
        assert vals["cp_sur"] == "Contact"
        assert vals["cp_country"] == "Spain"
        assert vals["cp_city"] == "Example City"
        assert vals["cp_zip"] == "00000"
        assert vals["cp_addr"] == "Example Address"
        assert vals["cp_phone"] == "0000000000"
        assert vals["cp_email"] == "contact@example.invalid"
        assert vals["cp_fax"] == "0000000000"
        assert vals["fn_color"] in ("rgb(15, 23, 42)", "#0f172a")
        assert vals["cost_by"] == "By the applicant himself/herself"
        assert vals["means"] == "Cash"
        assert vals["fp_59"] is True
        assert vals["fp_date"] == "2020-01-01"
        assert vals["fd_country"] == "Spain"
        assert vals["fd_from"] == "2027-01-15"
        assert vals["fd_to"] == "2027-01-30"
        assert vals["eu_sur"] == "Example"
        assert vals["eu_fn"] == "Person"
        assert vals["eu_dob"] == "1990-01-01"
        assert vals["eu_nat"] == "Spain"
        assert vals["eu_doc"] == "TEST-DOC-001"
        assert vals["eu_rel"] == "Spouse"

        print("1. [PASS] Section 1 Personal Details & Gender ('Male' != 'Female') + nested label divs filled.")
        print("2. [PASS] Section 3 & 4 Passport, Address, City, Country ('Pakistan'), Phone filled without collisions.")
        print("3. [PASS] Section 6 Employer Details isolated from Section 11 Hotel Details.")
        print("4. [PASS] Section 7, 11 & 12 Travel, Hotel radio/details & Cost/Means filled cleanly.")
        browser.close()

    print("==================================================")
    print("14-SECTION MEMBER FORM TEST PASSED (100%)")
    print("==================================================")

if __name__ == "__main__":
    test_member_form_autofill()
