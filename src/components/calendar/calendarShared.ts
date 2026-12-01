import { useEffect, useState } from "react";
import type { EventInput } from "@fullcalendar/core";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export interface CalendarEvent extends EventInput {
  id: string;
  title: string;
  start: string;
  end: string;
  extendedProps: {
    calendar: string;
    description?: string;
    isHoliday?: boolean;
    holidayDateKey?: string;
  };
}

export const CATEGORIES = [
  {
    key: "Primary",
    dot: "bg-blue-500",
    solid: "bg-blue-500",
    soft: "bg-blue-50 dark:bg-blue-900/30",
    border: "border-blue-500",
    badge:
      "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/40 dark:text-blue-300 dark:border-blue-800",
  },
  {
    key: "Success",
    dot: "bg-emerald-500",
    solid: "bg-emerald-500",
    soft: "bg-emerald-50 dark:bg-emerald-900/30",
    border: "border-emerald-500",
    badge:
      "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-300 dark:border-emerald-800",
  },
  {
    key: "Warning",
    dot: "bg-amber-500",
    solid: "bg-amber-500",
    soft: "bg-amber-50 dark:bg-amber-900/30",
    border: "border-amber-500",
    badge:
      "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/40 dark:text-amber-300 dark:border-amber-800",
  },
  {
    key: "Danger",
    dot: "bg-red-500",
    solid: "bg-red-500",
    soft: "bg-red-50 dark:bg-red-900/30",
    border: "border-red-500",
    badge:
      "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/40 dark:text-red-300 dark:border-red-800",
  },
] as const;

export type CalendarCategory = (typeof CATEGORIES)[number]["key"];

export const getCategory = (key?: string) =>
  CATEGORIES.find((c) => c.key.toLowerCase() === (key || "").toLowerCase()) ??
  CATEGORIES[0];

export interface EventFormValues {
  title: string;
  start: string;
  end: string;
  level: CalendarCategory;
}

export const emptyEventForm: EventFormValues = {
  title: "",
  start: "",
  end: "",
  level: "Primary",
};

/* ------------------------------------------------------------------ */
/* Date helpers                                                        */
/* ------------------------------------------------------------------ */

const pad = (n: number) => String(n).padStart(2, "0");

export const formatDateTimeLocal = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;

export const toDateKey = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const parseDateKey = (key: string): Date => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

export const eventsOnDate = (events: CalendarEvent[], dateKey: string) => {
  const dayStart = parseDateKey(dateKey);
  const dayEnd = new Date(
    dayStart.getFullYear(),
    dayStart.getMonth(),
    dayStart.getDate() + 1
  );

  return events
    .filter((ev) => {
      if (ev.extendedProps?.isHoliday) {
        const hKey =
          ev.extendedProps.holidayDateKey || String(ev.start).split("T")[0];
        return hKey === dateKey;
      }
      const s = new Date(ev.start);
      let e = new Date(ev.end || ev.start);
      if (!(e > s)) e = new Date(s.getTime() + 1);
      return s < dayEnd && e > dayStart;
    })
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
};

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export const formatEventRange = (ev: CalendarEvent) => {
  if (ev.extendedProps?.isHoliday) {
    return "All Day";
  }
  const s = new Date(ev.start);
  const e = new Date(ev.end || ev.start);
  if (toDateKey(s) === toDateKey(e)) {
    return `${formatTime(ev.start)} – ${formatTime(ev.end || ev.start)}`;
  }
  const d = (x: Date) =>
    x.toLocaleDateString([], { month: "short", day: "numeric" });
  return `${d(s)}, ${formatTime(ev.start)} – ${d(e)}, ${formatTime(ev.end)}`;
};

export const defaultStartFor = (dateKey: string): Date => {
  const base = parseDateKey(dateKey);
  const now = new Date();
  if (toDateKey(now) === dateKey) {
    base.setHours(now.getHours() + 1, 0, 0, 0);
  } else {
    base.setHours(9, 0, 0, 0);
  }
  return base;
};

/* ------------------------------------------------------------------ */
/* Hooks                                                               */
/* ------------------------------------------------------------------ */

export function useMediaQuery(query: string): boolean | null {
  const [matches, setMatches] = useState<boolean | null>(null);

  useEffect(() => {
    const mq = window.matchMedia(query);
    const update = () => setMatches(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [query]);

  return matches;
}

export function useModalBehavior(isOpen: boolean, onClose: () => void) {
  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);
}