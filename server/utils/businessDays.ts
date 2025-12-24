/**
 * Business day calculation utilities for scheduling tasks
 * Skips weekends (Saturday and Sunday) when calculating offsets
 */

/**
 * Check if a date falls on a weekend (Saturday or Sunday)
 */
export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6; // 0 = Sunday, 6 = Saturday
}

/**
 * Add business days to a date (positive or negative)
 * Skips weekends when counting days
 * 
 * @param startDate - The starting date
 * @param businessDays - Number of business days to add (negative for subtraction)
 * @returns The resulting date after adding business days
 */
export function addBusinessDays(startDate: Date, businessDays: number): Date {
  const result = new Date(startDate);
  const direction = businessDays >= 0 ? 1 : -1;
  let daysRemaining = Math.abs(businessDays);

  while (daysRemaining > 0) {
    result.setDate(result.getDate() + direction);
    if (!isWeekend(result)) {
      daysRemaining--;
    }
  }

  return result;
}

/**
 * Get the previous business day from a given date
 * If the date is already a business day, returns the business day before it
 * 
 * @param date - The reference date
 * @returns The previous business day
 */
export function getPreviousBusinessDay(date: Date): Date {
  const result = new Date(date);
  result.setDate(result.getDate() - 1);
  
  while (isWeekend(result)) {
    result.setDate(result.getDate() - 1);
  }
  
  return result;
}

/**
 * Get the next business day from a given date
 * If the date is already a business day, returns the business day after it
 * 
 * @param date - The reference date
 * @returns The next business day
 */
export function getNextBusinessDay(date: Date): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + 1);
  
  while (isWeekend(result)) {
    result.setDate(result.getDate() + 1);
  }
  
  return result;
}

/**
 * Adjust a date to the nearest business day if it falls on a weekend
 * 
 * @param date - The date to adjust
 * @param preferPrevious - If true, prefer Friday; if false, prefer Monday
 * @returns The adjusted date (or same date if already a business day)
 */
export function adjustToBusinessDay(date: Date, preferPrevious: boolean = true): Date {
  if (!isWeekend(date)) {
    return date;
  }
  
  const day = date.getDay();
  const result = new Date(date);
  
  if (preferPrevious) {
    // Move to Friday
    if (day === 0) { // Sunday
      result.setDate(result.getDate() - 2);
    } else { // Saturday
      result.setDate(result.getDate() - 1);
    }
  } else {
    // Move to Monday
    if (day === 0) { // Sunday
      result.setDate(result.getDate() + 1);
    } else { // Saturday
      result.setDate(result.getDate() + 2);
    }
  }
  
  return result;
}

/**
 * Calculate the number of business days between two dates
 * 
 * @param startDate - Start date
 * @param endDate - End date
 * @returns Number of business days (can be negative if endDate is before startDate)
 */
export function getBusinessDaysBetween(startDate: Date, endDate: Date): number {
  const start = new Date(startDate);
  const end = new Date(endDate);
  
  let count = 0;
  const current = new Date(start);
  const direction = end >= start ? 1 : -1;
  
  while ((direction === 1 && current < end) || (direction === -1 && current > end)) {
    current.setDate(current.getDate() + direction);
    if (!isWeekend(current)) {
      count += direction;
    }
  }
  
  return count;
}

/**
 * Format a date for display and logging
 */
export function formatDateForDisplay(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

/**
 * Format a date as YYYY-MM-DD for Asana API
 */
export function formatDateForAsana(date: Date): string {
  return date.toISOString().split('T')[0];
}
