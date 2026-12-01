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

  const timeMin = new Date(year - 1, 0, 1).toISOString();
  const timeMax = new Date(year + 1, 11, 31, 23, 59, 59).toISOString();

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

    // No-API-key fallback route (see Step 2)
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

    const [y, m, d] = dateOnly.split("-").map(Number);
    const localStart = new Date(y, m - 1, d, 0, 0, 0);
    const localEnd = new Date(y, m - 1, d, 23, 59, 59);

    events.push({
      id: `gcal-holiday-${item.id || dedupeKey}`,
      title: isSpecial ? `${item.summary} (Special)` : item.summary,
      start: localStart.toISOString(),
      end: localEnd.toISOString(),
      allDay: true,
      editable: false,
      extendedProps: {
        calendar: isSpecial ? "Warning" : "Danger",
        description: item.description || "Google Calendar Holiday",
        isHoliday: true,
      },
    });
  }

  return events;
}