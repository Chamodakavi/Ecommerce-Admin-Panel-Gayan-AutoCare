import { CalendarEvent } from "./calendarShared";

const DEFAULT_HOLIDAY_CALENDAR_ID = "en.lk#holiday@group.v.calendar.google.com";

interface GoogleHolidayItem {
  id: string;
  summary: string;
  description?: string;
  start: { date?: string; dateTime?: string };
}

export async function fetchGoogleHolidays(
  year: number = new Date().getFullYear()
): Promise<CalendarEvent[]> {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_CALENDAR_API_KEY;
  const calendarId =
    process.env.NEXT_PUBLIC_GOOGLE_HOLIDAY_CALENDAR_ID ||
    DEFAULT_HOLIDAY_CALENDAR_ID;

  const timeMin = `${year - 1}-01-01T00:00:00Z`;
  const timeMax = `${year + 1}-12-31T23:59:59Z`;

  try {
    if (apiKey) {
      const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        calendarId
      )}/events?key=${apiKey}&timeMin=${encodeURIComponent(
        timeMin
      )}&timeMax=${encodeURIComponent(
        timeMax
      )}&singleEvents=true&orderBy=startTime`;

      const res = await fetch(url);
      if (!res.ok) return [];
      const data = await res.json();
      return mapHolidays(data.items || []);
    }

    const res = await fetch(
      `/api/holidays?calendarId=${encodeURIComponent(calendarId)}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    return data.events || [];
  } catch {
    return [];
  }
}

function mapHolidays(items: GoogleHolidayItem[]): CalendarEvent[] {
  const seen = new Set<string>();
  const events: CalendarEvent[] = [];

  for (const item of items) {
    const startStr = item.start?.date || item.start?.dateTime;
    if (!item.summary || !startStr) continue;

    const dateOnly = startStr.split("T")[0];
    const dedupeKey = `${dateOnly}-${item.summary}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const desc = (item.description || "").toLowerCase();
    const isSpecial = desc.includes("observance") || desc.includes("special");

    events.push({
      id: `gcal-holiday-${item.id || dedupeKey}`,
      title: isSpecial ? `${item.summary} (Special)` : item.summary,
      start: dateOnly,
      end: dateOnly,
      allDay: true,
      editable: false,
      extendedProps: {
        calendar: isSpecial ? "Warning" : "Danger",
        description: item.description || "Google Calendar Holiday",
        isHoliday: true,
        holidayDateKey: dateOnly,
      },
    });
  }

  return events;
}