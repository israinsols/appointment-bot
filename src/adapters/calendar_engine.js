/**
 * CalendarEngine
 * Controlled date-navigation and selection logic ("Forced Calendar Navigation")
 * Supports Flatpickr (used on appointment.thespainvisa.com), Kendo Calendar,
 * and standard/mock calendars. Enforces user deadlines strictly.
 */

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export function extractCellDateISO(cell) {
  if (!cell) return null;

  // 1. Explicit data-date (Mock & ISO calendars)
  const dataDate = cell.getAttribute('data-date');
  if (dataDate && /^\d{4}-\d{2}-\d{2}$/.test(dataDate.trim())) {
    return dataDate.trim();
  }

  // 2. Kendo Calendar data-value="YYYY/M/D" (0-indexed month)
  const dataValue = cell.getAttribute('data-value');
  if (dataValue && /^\d{4}\/\d{1,2}\/\d{1,2}$/.test(dataValue.trim())) {
    const [y, mZero, d] = dataValue.trim().split('/').map(Number);
    return `${y}-${String(mZero + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  // 3. Flatpickr aria-label (e.g., "October 14, 2026")
  const ariaLabel = cell.getAttribute('aria-label');
  if (ariaLabel) {
    const parsed = new Date(ariaLabel);
    if (!isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, '0');
      const d = String(parsed.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }

  return cell.getAttribute('data-day') || cell.innerText.trim();
}

export class CalendarEngine {
  constructor(adapter) {
    this.adapter = adapter;
    this.maxMonthNavigations = 12;
  }

  async getCurrentCalendarMonth() {
    const headerEl = this.adapter.find('calendarMonthHeader');
    if (!headerEl) return null;
    // Flatpickr stores year in an input inside .flatpickr-current-month
    const yearInput = headerEl.querySelector('.cur-year');
    const text = headerEl.innerText.trim();
    return yearInput ? `${text} ${yearInput.value}`.trim() : text;
  }

  async getAvailableDateElements() {
    return this.adapter.findAll('availableDates');
  }

  async selectBestAvailableDate(preferences = {}) {
    const { dateMin, dateMax, targetMonth, excludedSlots = [] } = preferences;

    if (targetMonth) {
      await this.navigateToTargetMonth(targetMonth);
    }

    let availableCells = await this.getAvailableDateElements();
    if (availableCells.length === 0) {
      const navigated = await this.stepNextMonth();
      if (navigated) {
        await new Promise(r => setTimeout(r, 600));
        availableCells = await this.getAvailableDateElements();
      }
    }

    if (availableCells.length === 0) {
      return { success: false, reason: 'No enabled dates found in viewable calendar months' };
    }

    const minTime = dateMin ? new Date(`${dateMin}T00:00:00`).getTime() : 0;
    let maxTime = dateMax ? new Date(`${dateMax}T23:59:59`).getTime() : Infinity;
    if (!dateMax && targetMonth && /^\d{4}-\d{2}$/.test(targetMonth)) {
      const [y, m] = targetMonth.split('-').map(Number);
      const lastDay = new Date(y, m, 0).getDate();
      maxTime = new Date(`${targetMonth}-${String(lastDay).padStart(2, '0')}T23:59:59`).getTime();
    }

    const eligibleCells = [];
    for (const cell of availableCells) {
      const dateStr = extractCellDateISO(cell);
      const parsedTime = dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
        ? new Date(`${dateStr}T12:00:00`).getTime()
        : NaN;

      if (!isNaN(parsedTime)) {
        if (parsedTime >= minTime && parsedTime <= maxTime) {
          eligibleCells.push({ cell, dateStr });
        }
      } else {
        eligibleCells.push({ cell, dateStr });
      }
    }

    if (eligibleCells.length === 0) {
      return { success: false, deadlineExceeded: true, reason: 'No available dates within configured deadline range' };
    }

    for (const entry of eligibleCells) {
      entry.cell.click();
      await new Promise(r => setTimeout(r, 600));

      const isStale = entry.cell.classList.contains('disabled') ||
        entry.cell.classList.contains('flatpickr-disabled') ||
        entry.cell.getAttribute('disabled') ||
        entry.cell.getAttribute('data-date-available') === 'false';
      if (isStale) continue;

      const timeSlots = this.adapter.findAll('timeSlotRadio');
      let chosenTime = 'Default';

      if (timeSlots.length > 0) {
        let matchedSlot = null;
        for (const slotEl of timeSlots) {
          const tVal = slotEl.value || slotEl.parentElement?.innerText?.trim() || 'Slot';
          const isExcluded = excludedSlots.some(ex => ex.date === entry.dateStr && ex.time === tVal);
          if (!isExcluded) {
            matchedSlot = { slotEl, tVal };
            break;
          }
        }
        if (!matchedSlot) continue;
        matchedSlot.slotEl.click();
        chosenTime = matchedSlot.tVal;
      } else {
        const isExcluded = excludedSlots.some(ex => ex.date === entry.dateStr);
        if (isExcluded) continue;
      }

      const confirmBtn = this.adapter.find('confirmSlotBtn');
      if (confirmBtn && !confirmBtn.disabled) {
        confirmBtn.click();
      }

      return {
        success: true,
        selectedDate: entry.dateStr,
        selectedTime: chosenTime
      };
    }

    return { success: false, deadlineExceeded: true, reason: 'All eligible slots were excluded or became stale' };
  }

  async stepNextMonth() {
    const nextBtn = this.adapter.find('calendarNextBtn');
    if (nextBtn && !nextBtn.disabled && !nextBtn.classList.contains('disabled')) {
      nextBtn.click();
      return true;
    }
    return false;
  }

  async stepPrevMonth() {
    const prevBtn = this.adapter.find('calendarPrevBtn');
    if (prevBtn && !prevBtn.disabled && !prevBtn.classList.contains('disabled')) {
      prevBtn.click();
      return true;
    }
    return false;
  }

  parseDisplayedYearMonth(headerText) {
    if (!headerText) return null;
    const lower = headerText.toLowerCase();
    const mIdx = MONTH_NAMES.findIndex(m => lower.includes(m.toLowerCase()));
    const yMatch = headerText.match(/\b(20\d{2})\b/);
    if (mIdx >= 0 && yMatch) {
      return parseInt(yMatch[1], 10) * 12 + (mIdx + 1);
    }
    return null;
  }

  async navigateToTargetMonth(targetMonthStr) {
    if (!targetMonthStr) return false;
    let targetLabel = targetMonthStr.toLowerCase();
    let targetYear = '';
    let targetIndex = null;

    if (/^\d{4}-\d{2}$/.test(targetMonthStr)) {
      const [y, m] = targetMonthStr.split('-').map(Number);
      targetLabel = MONTH_NAMES[m - 1].toLowerCase();
      targetYear = String(y);
      targetIndex = y * 12 + m;
    }

    let attempts = 0;
    while (attempts < this.maxMonthNavigations) {
      const currentMonth = (await this.getCurrentCalendarMonth()) || '';
      const lowerCurrent = currentMonth.toLowerCase();
      if (lowerCurrent.includes(targetLabel) && (!targetYear || lowerCurrent.includes(targetYear))) {
        return true;
      }

      const currentIndex = this.parseDisplayedYearMonth(currentMonth);
      const goPrev = targetIndex !== null && currentIndex !== null && currentIndex > targetIndex;
      const moved = goPrev ? await this.stepPrevMonth() : await this.stepNextMonth();
      if (!moved) break;
      await new Promise(r => setTimeout(r, 500));
      attempts++;
    }
    return false;
  }
}
