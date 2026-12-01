export const PKT_TIMEZONE = 'Asia/Karachi';

export function nowPktIso(): string {
  return new Date().toISOString();
}

export function formatPktDate(dateInput: Date | string = new Date()): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: PKT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function formatPktDateTime(dateInput: Date | string = new Date()): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  return new Intl.DateTimeFormat('en-PK', {
    timeZone: PKT_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

export function getPktTimeMinutes(dateInput: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: PKT_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(dateInput);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24;
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  return hour * 60 + minute;
}

export function parseTimeToMinutes(timeStr: string): number {
  // Supports "13:00", "01:30", or "1:00 PM"
  const trimmed = timeStr.trim();
  const ampmMatch = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampmMatch) {
    let h = parseInt(ampmMatch[1], 10);
    const m = parseInt(ampmMatch[2], 10);
    const period = ampmMatch[3].toUpperCase();
    if (period === 'PM' && h < 12) h += 12;
    if (period === 'AM' && h === 12) h = 0;
    return h * 60 + m;
  }
  const hmMatch = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (hmMatch) {
    return parseInt(hmMatch[1], 10) * 60 + parseInt(hmMatch[2], 10);
  }
  return 13 * 60;
}

export function isCafeOpenNow(
  openingTime: string,
  closingTime: string,
  weeklyOff: string,
  now: Date = new Date()
): { isOpen: boolean; currentPktTime: string; note: string } {
  const dayName = new Intl.DateTimeFormat('en-US', {
    timeZone: PKT_TIMEZONE,
    weekday: 'long',
  }).format(now);

  const currentPktTime = new Intl.DateTimeFormat('en-PK', {
    timeZone: PKT_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(now);

  if (weeklyOff && weeklyOff.toLowerCase() !== 'none' && weeklyOff.toLowerCase() === dayName.toLowerCase()) {
    return { isOpen: false, currentPktTime, note: `Closed on ${weeklyOff}` };
  }

  const openMin = parseTimeToMinutes(openingTime);
  const closeMin = parseTimeToMinutes(closingTime);
  const currentMin = getPktTimeMinutes(now);

  // Handles overnight schedules like 13:00 (1:00 PM) -> 01:30 (1:30 AM)
  const isOpen =
    closeMin > openMin
      ? currentMin >= openMin && currentMin <= closeMin
      : currentMin >= openMin || currentMin <= closeMin;

  return {
    isOpen,
    currentPktTime,
    note: isOpen ? 'Open for Dine-In' : `Opens at ${format24To12(openingTime)} PKT`,
  };
}

export function format24To12(time24: string): string {
  const match = time24.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return time24;
  let h = parseInt(match[1], 10);
  const m = match[2];
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${suffix}`;
}

export function getOperationalDayBoundsPkt(dateStr?: string): { startIso: string; endIso: string; labelDate: string } {
  const targetDate = dateStr || formatPktDate(new Date());
  // PKT is fixed UTC+05:00 (Pakistan has no DST)
  const startUtc = new Date(`${targetDate}T00:00:00+05:00`);
  const endUtc = new Date(startUtc.getTime() + 24 * 60 * 60 * 1000 - 1);
  return {
    startIso: startUtc.toISOString(),
    endIso: endUtc.toISOString(),
    labelDate: targetDate,
  };
}
