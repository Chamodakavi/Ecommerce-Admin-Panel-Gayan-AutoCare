import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const calendarId =
    req.nextUrl.searchParams.get("calendarId") ||
    "en.lk#holiday@group.v.calendar.google.com";

  const icsUrl = `https://calendar.google.com/calendar/ical/${encodeURIComponent(
    calendarId
  )}/public/basic.ics`;

  try {
    const res = await fetch(icsUrl, { next: { revalidate: 86400 } });
    if (!res.ok) return NextResponse.json({ events: [] });

    const text = await res.text();
    const blocks = text.split("BEGIN:VEVENT").slice(1);
    const seen = new Set<string>();
    const events = [];

    for (const block of blocks) {
      const unfolded = block.replace(/\r?\n[ \t]/g, "");
      const summary = unfolded.match(/SUMMARY(?:;[^:]*)?:(.+)/)?.[1]?.trim().replace(/\\,/g, ",");
      const rawDate = unfolded.match(/DTSTART(?:;[^:]*)?:(\d{8})/)?.[1];
      const desc = unfolded.match(/DESCRIPTION(?:;[^:]*)?:(.+)/)?.[1]?.trim() || "";
      const uid = unfolded.match(/UID:(.+)/)?.[1]?.trim();

      if (!summary || !rawDate) continue;

      const dedupeKey = `${rawDate}-${summary}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const isSpecial =
        desc.toLowerCase().includes("observance") ||
        desc.toLowerCase().includes("special");

      const y = Number(rawDate.slice(0, 4));
      const m = Number(rawDate.slice(4, 6));
      const d = Number(rawDate.slice(6, 8));

      events.push({
        id: `gcal-ics-${uid || dedupeKey}`,
        title: isSpecial ? `${summary} (Special)` : summary,
        start: new Date(y, m - 1, d, 0, 0, 0).toISOString(),
        end: new Date(y, m - 1, d, 23, 59, 59).toISOString(),
        allDay: true,
        editable: false,
        extendedProps: {
          calendar: isSpecial ? "Warning" : "Danger",
          description: desc || "Google Calendar Holiday",
          isHoliday: true,
        },
      });
    }

    return NextResponse.json({ events });
  } catch {
    return NextResponse.json({ events: [] });
  }
}