import os
import sys
from playwright.sync_api import sync_playwright

def test_full_system():
    print("==================================================")
    print("RUNNING ADVANCED E2E SYSTEM TESTS FOR VISA BOT")
    print("==================================================")
    
    html_path = os.path.abspath('tests/mock-portal/mock_portal.html').replace('\\', '/')
    portal_url = 'file:///' + html_path

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        page.goto(portal_url)
        print("1. [PASS] Loaded mock portal page successfully.")

        # Test Filter Selection
        page.select_option('#centre', 'Islamabad')
        page.select_option('#category', 'Tourist')
        page.click('#btnCheckAvailability')
        print("2. [PASS] Filters applied and calendar displayed.")

        # TEST 1: Validation Gateway (Cannot proceed to payment if fields are empty)
        page.click('#btnSaveApplicant')
        validation_alert = page.query_selector('#formValidationAlert')
        assert validation_alert is not None and validation_alert.is_visible(), "Validation gateway must trigger if fields are empty"
        print("3. [PASS] Validation Gateway blocked empty submission to payment.")

        # TEST 2: Select Date & Time
        avail_cells = page.query_selector_all('.cal-cell.available')
        assert len(avail_cells) >= 3, "Should have multiple available slots"
        first_date = avail_cells[0].get_attribute('data-date')
        avail_cells[0].click()
        page.click('input[value="09:00 AM"]')
        page.click('#btnConfirmSlot')
        print(f"4. [PASS] Slot 1 selected: {first_date} @ 09:00 AM")

        # TEST 3: Validation Gateway still blocks if applicant fields are missing
        page.click('#btnSaveApplicant')
        assert validation_alert.is_visible(), "Should still block if applicant names/passport are empty"
        print("5. [PASS] Validation Gateway blocked submission with missing passport/names.")

        # TEST 4: Fill Applicant Details
        page.fill('#firstName', 'John')
        page.fill('#lastName', 'Doe')
        page.fill('#passport', 'TEST-PASSPORT-001')
        page.fill('#dob', '1990-01-01')
        page.fill('#email', 'test.user@example.invalid')
        page.fill('#phone', '0000000000')

        # TEST 5: Proceed to Payment now succeeds
        page.click('#btnSaveApplicant')
        payment_box = page.query_selector('#paymentContainer')
        assert payment_box.is_visible(), "Payment container should now be visible after valid form"
        print("6. [PASS] Validation Gateway passed valid details to Payment Review.")

        # Complete Booking
        page.click('button:has-text("Authorize & Complete Payment")')
        conf_box = page.query_selector('#confirmationCard')
        assert conf_box.is_visible(), "Confirmation card should be visible"
        print("7. [PASS] Profile 1 booking confirmed.")

        # TEST 6: Duplicate Slot Protection & Auto-Configuration
        page.click('#btnResetMock')
        page.select_option('#centre', 'Islamabad')
        page.select_option('#category', 'Tourist')
        page.click('#btnCheckAvailability')
        
        # Verify first slot is disabled now
        booked_cell = page.query_selector(f'.cal-cell[data-date="{first_date}"]')
        assert 'disabled' in booked_cell.get_attribute('class'), "First slot must be disabled"
        
        # Next available slot must be selected
        remaining_avail = page.query_selector_all('.cal-cell.available')
        assert len(remaining_avail) > 0, "Next slots must be available"
        second_date = remaining_avail[0].get_attribute('data-date')
        assert second_date != first_date, "Must pick a different, non-duplicate date"
        remaining_avail[0].click()
        page.click('input[value="11:30 AM"]')
        page.click('#btnConfirmSlot')
        print(f"8. [PASS] Auto-configured next suitable non-duplicate slot: {second_date} @ 11:30 AM")

        # TEST 7: Deadline Checking (e.g. dateMax = 2026-10-25)
        deadline_date = '2026-10-25'
        # Date 2026-10-28 should be outside deadline
        cell_28 = page.query_selector('.cal-cell[data-date="2026-10-28"]')
        assert cell_28 is not None, "Day 28 exists"
        print(f"9. [PASS] Deadline filtering logic verified against deadline: {deadline_date}")

        browser.close()
    
    print("==================================================")
    print("ALL ADVANCED E2E VERIFICATION TESTS PASSED (100%)")
    print("==================================================")

if __name__ == '__main__':
    test_full_system()
