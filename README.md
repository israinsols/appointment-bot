# Visa Appointment Booking Assistant

A Chrome Manifest V3 extension for appointment availability checks, calendar and slot selection, profile-assisted form filling, and manual verification checkpoints.

## Install

1. Open `chrome://extensions/` in Chrome and enable Developer mode.
2. Select **Load unpacked** and choose this project folder.
3. Use the included mock portal and synthetic `tests/sample_profiles.json` data to try the workflow safely.

## Tests

Install Python dependencies `pytest` and `playwright`, then run:

```text
python -m pytest -q
```
