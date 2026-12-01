"use client";

import React, { useMemo, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin, { DateClickArg } from "@fullcalendar/interaction";
import type { DayHeaderContentArg, EventClickArg, EventContentArg } from "@fullcalendar/core";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Calendar as CalendarIcon,
  Plus,
  Loader2,
  Check,
} from "lucide-react";
import {
  CalendarEvent,
  defaultStartFor,
  eventsOnDate,
  getCategory,
  toDateKey,
} from "./calendarShared";
import { EventCard, EmptyDay } from "./EventCard";
import DayAgendaSheet from "./DayAgendaSheet";

type MobileView = "schedule" | "day" | "3day" | "week" | "month";

const VIEW_OPTIONS: { id: MobileView; label: string }[] = [
  { id: "schedule", label: "Schedule" },
  { id: "day", label: "Day" },
  { id: "3day", label: "3 days" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
];

const FC_VIEW_NAME: Record<string, string> = {
  day: "timeGridDay",
  "3day": "threeDay",
  week: "timeGridWeek",
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface MobileCalendarProps {
  events: CalendarEvent[];
  loading: boolean;
  onCreate: (start: Date) => void;
  onEditEvent: (ev: CalendarEvent) => void;
  onPdf: (dateKey: string, dayEvents: CalendarEvent[]) => void;
}

/* Tweaks so FullCalendar's time grid fits the mobile look */
const FC_STYLES = `
.mobile-fc { --fc-border-color: rgb(229 231 235); --fc-page-bg-color: transparent; --fc-today-bg-color: rgba(37,99,235,0.05); --fc-now-indicator-color: #ef4444; font-size: 12px; }
.dark .mobile-fc { --fc-border-color: rgb(55 65 81); --fc-today-bg-color: rgba(96,165,250,0.08); color: rgb(229 231 235); }
.mobile-fc .fc-scrollgrid { border: 0; }
.mobile-fc .fc-col-header-cell { border-left: 0; border-right: 0; }
.mobile-fc .fc-event { background: transparent; border: none; box-shadow: none; }
.mobile-fc .fc-timegrid-slot-label-cushion { font-size: 10px; color: rgb(107 114 128); }
.mobile-fc .fc-timegrid-slot { height: 2.75rem; }
`;

export default function MobileCalendar({
  events,
  loading,
  onCreate,
  onEditEvent,
  onPdf,
}: MobileCalendarProps) {
  const now = new Date();
  const todayKey = toDateKey(now);

  const [view, setView] = useState<MobileView>("month");
  const [focusDate, setFocusDate] = useState<Date>(() => new Date());
  const [menuOpen, setMenuOpen] = useState(false);
  const [sheetKey, setSheetKey] = useState<string | null>(null);

  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const isMonthLike = view === "month" || view === "schedule";

  /* ---------- navigation ---------- */

  const shift = (dir: 1 | -1) => {
    const next = new Date(focusDate);
    if (isMonthLike) {
      next.setDate(1);
      next.setMonth(next.getMonth() + dir);
    } else {
      const step = view === "week" ? 7 : view === "3day" ? 3 : 1;
      next.setDate(next.getDate() + step * dir);
    }
    setFocusDate(next);
  };

  const goToday = () => setFocusDate(new Date());

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 40) shift(dx < 0 ? 1 : -1);
  };

  /* ---------- derived data ---------- */

  const showYear = focusDate.getFullYear() !== now.getFullYear();
  const title = focusDate.toLocaleDateString([], {
    month: "long",
    ...(showYear ? { year: "numeric" as const } : {}),
  });

  // The day a new event should default to (FAB)
  const anchorKey = useMemo(() => {
    if (!isMonthLike) return toDateKey(focusDate);
    const sameMonth =
      focusDate.getFullYear() === now.getFullYear() && focusDate.getMonth() === now.getMonth();
    return sameMonth
      ? todayKey
      : toDateKey(new Date(focusDate.getFullYear(), focusDate.getMonth(), 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusDate, isMonthLike, todayKey]);

  // Month grid (5 or 6 week rows)
  const { monthCells, rowCount } = useMemo(() => {
    const first = new Date(focusDate.getFullYear(), focusDate.getMonth(), 1);
    const daysInMonth = new Date(focusDate.getFullYear(), focusDate.getMonth() + 1, 0).getDate();
    const rows = Math.ceil((first.getDay() + daysInMonth) / 7);
    const cells = Array.from({ length: rows * 7 }, (_, i) => {
      const date = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay() + i);
      const key = toDateKey(date);
      return {
        date,
        key,
        inMonth: date.getMonth() === first.getMonth(),
        events: eventsOnDate(events, key),
      };
    });
    return { monthCells: cells, rowCount: rows };
  }, [focusDate, events]);

  // Schedule view: days of the focused month that have events
  const scheduleDays = useMemo(() => {
    const y = focusDate.getFullYear();
    const m = focusDate.getMonth();
    const count = new Date(y, m + 1, 0).getDate();
    return Array.from({ length: count }, (_, i) => {
      const date = new Date(y, m, i + 1);
      const key = toDateKey(date);
      return { date, key, events: eventsOnDate(events, key) };
    }).filter((d) => d.events.length > 0);
  }, [focusDate, events]);

  const sheetEvents = useMemo(
    () => (sheetKey ? eventsOnDate(events, sheetKey) : []),
    [events, sheetKey]
  );

  /* ---------- FullCalendar (day / 3-day / week) renderers ---------- */

  const renderDayHeader = (arg: DayHeaderContentArg) => (
    <div className="flex flex-col items-center py-1">
      <span className="text-[10px] font-medium uppercase text-gray-500 dark:text-gray-400">
        {arg.date.toLocaleDateString([], { weekday: "short" })}
      </span>
      <span
        className={`mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold ${
          arg.isToday ? "bg-blue-600 text-white" : "text-gray-800 dark:text-gray-100"
        }`}
      >
        {arg.date.getDate()}
      </span>
    </div>
  );

  const renderEvent = (arg: EventContentArg) => {
    const cat = getCategory(arg.event.extendedProps?.calendar);
    return (
      <div
        className={`h-full w-full overflow-hidden rounded-md px-1.5 py-0.5 text-[11px] leading-tight text-white ${cat.solid}`}
      >
        <div className="truncate font-semibold">{arg.event.title}</div>
        {arg.timeText && <div className="truncate opacity-90">{arg.timeText}</div>}
      </div>
    );
  };

const handleEventClick = (arg: EventClickArg) => {
    if (arg.event.extendedProps?.isHoliday) return;
    const ev = events.find((e) => e.id === arg.event.id);
    if (ev && !ev.extendedProps?.isHoliday) onEditEvent(ev);
  };

  // Tapping an empty slot creates an event at that time
  const handleDateClick = (arg: DateClickArg) => onCreate(arg.date);

  const maxPills = rowCount >= 6 ? 2 : 3;

  return (
    <div className="relative flex flex-col bg-white dark:bg-gray-900">
      <style>{FC_STYLES}</style>

      {/* ===== TOP BAR ===== */}
      <div className="relative z-20 flex items-center gap-1 px-3 py-2">
        {/* Month title = view switcher */}
        <div className="relative min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="inline-flex max-w-full items-center gap-1 rounded-lg py-1 pr-2 text-left active:bg-gray-100 dark:active:bg-gray-800"
          >
            <span className="truncate text-xl font-semibold text-gray-900 dark:text-white">{title}</span>
            <ChevronDown className="h-5 w-5 shrink-0 text-gray-600 dark:text-gray-300" />
          </button>

          {menuOpen && (
            <>
              <button
                type="button"
                aria-label="Close menu"
                className="fixed inset-0 z-40 cursor-default"
                onClick={() => setMenuOpen(false)}
              />
              <div
                role="menu"
                className="absolute left-0 top-full z-50 mt-1 w-44 overflow-hidden rounded-xl border border-gray-200 bg-white py-1 shadow-xl dark:border-gray-700 dark:bg-gray-800"
              >
                {VIEW_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setView(opt.id);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm text-gray-800 active:bg-gray-100 dark:text-gray-100 dark:active:bg-gray-700"
                  >
                    {opt.label}
                    {view === opt.id && <Check className="h-4 w-4 text-blue-600" />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {loading && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-blue-600" />}

        <button
          type="button"
          onClick={() => shift(-1)}
          aria-label="Previous"
          className="shrink-0 rounded-full p-2 text-gray-600 active:bg-gray-100 dark:text-gray-300 dark:active:bg-gray-800"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => shift(1)}
          aria-label="Next"
          className="shrink-0 rounded-full p-2 text-gray-600 active:bg-gray-100 dark:text-gray-300 dark:active:bg-gray-800"
        >
          <ChevronRight className="h-5 w-5" />
        </button>

        {/* Today (calendar icon with today's date) */}
        <button
          type="button"
          onClick={goToday}
          aria-label="Go to today"
          className="relative shrink-0 rounded-full p-2 text-gray-600 active:bg-gray-100 dark:text-gray-300 dark:active:bg-gray-800"
        >
          <CalendarIcon className="h-6 w-6" />
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center pt-1 text-[9px] font-bold">
            {now.getDate()}
          </span>
        </button>
      </div>

      {/* ===== CONTENT (swipe left/right to change period) ===== */}
      <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} className="pb-24">
        {/* ---------- MONTH (Google Calendar style grid) ---------- */}
        {view === "month" && (
          <>
            <div className="grid grid-cols-7 px-1 pb-1">
              {WEEKDAYS.map((d, i) => {
                const isTodayCol = now.getDay() === i;
                return (
                  <div
                    key={d}
                    className={`py-1.5 text-center text-xs font-medium ${
                      isTodayCol ? "text-blue-600 dark:text-blue-400" : "text-gray-600 dark:text-gray-300"
                    }`}
                  >
                    {d}
                  </div>
                );
              })}
            </div>

            <div
              className="grid grid-cols-7 gap-[3px] px-1"
              style={{
                height: "calc(100dvh - 13rem)",
                minHeight: "26rem",
                gridTemplateRows: `repeat(${rowCount}, minmax(0, 1fr))`,
              }}
            >
              {monthCells.map((cell) => {
                const isToday = cell.key === todayKey;
                const hasOverflow = cell.events.length > maxPills;
                const visible = cell.events.slice(0, hasOverflow ? maxPills - 1 : maxPills);
                const extra = cell.events.length - visible.length;

                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => setSheetKey(cell.key)}
                    aria-label={cell.date.toDateString()}
                    className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg bg-gray-50 p-0.5 text-left transition active:bg-gray-200 dark:bg-gray-950 dark:active:bg-gray-800"
                  >
                    <span
                      className={`mx-auto mt-0.5 flex h-6 min-w-[1.5rem] items-center justify-center rounded-full px-1.5 text-xs font-medium ${
                        isToday
                          ? "bg-blue-600 text-white dark:bg-sky-300 dark:text-gray-900"
                          : cell.inMonth
                          ? "text-gray-800 dark:text-gray-100"
                          : "text-gray-400 dark:text-gray-500"
                      }`}
                    >
                      {cell.date.getDate()}
                    </span>

                    <span className="mt-0.5 flex min-h-0 flex-1 flex-col gap-0.5 overflow-hidden">
                      {visible.map((ev) => (
                        <span
                          key={ev.id}
                          className={`block truncate rounded px-1 text-[10px] leading-4 text-white ${
                            getCategory(ev.extendedProps?.calendar).solid
                          }`}
                        >
                          {ev.title}
                        </span>
                      ))}
                      {extra > 0 && (
                        <span className="px-1 text-[10px] font-medium leading-3 text-gray-500 dark:text-gray-400">
                          +{extra} more
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* ---------- SCHEDULE ---------- */}
        {view === "schedule" && (
          <div className="px-4 pt-1">
            {scheduleDays.length === 0 ? (
              <EmptyDay />
            ) : (
              scheduleDays.map((day) => {
                const isToday = day.key === todayKey;
                return (
                  <div
                    key={day.key}
                    className="flex gap-3 border-b border-gray-100 py-3 last:border-0 dark:border-gray-800"
                  >
                    <div className="flex w-10 shrink-0 flex-col items-center">
                      <span className="text-[10px] font-medium uppercase text-gray-500 dark:text-gray-400">
                        {day.date.toLocaleDateString([], { weekday: "short" })}
                      </span>
                      <span
                        className={`mt-0.5 flex h-8 w-8 items-center justify-center rounded-full text-base font-semibold ${
                          isToday ? "bg-blue-600 text-white" : "text-gray-900 dark:text-white"
                        }`}
                      >
                        {day.date.getDate()}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      {day.events.map((ev) => (
                        <EventCard key={ev.id} ev={ev} onClick={() => onEditEvent(ev)} />
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ---------- DAY / 3 DAYS / WEEK (time grid) ---------- */}
        {!isMonthLike && (
          <div className="mobile-fc">
            {/* key remounts on view/date change, so no imperative API calls are needed */}
            <FullCalendar
              key={`${view}-${toDateKey(focusDate)}`}
              plugins={[timeGridPlugin, interactionPlugin]}
              initialView={FC_VIEW_NAME[view]}
              initialDate={focusDate}
              views={{ threeDay: { type: "timeGrid", duration: { days: 3 } } }}
              headerToolbar={false}
              allDaySlot={false}
              nowIndicator
              height="68dvh"
              slotDuration="00:30:00"
              slotLabelInterval="01:00:00"
              slotLabelFormat={{ hour: "numeric", hour12: true }}
              scrollTime="07:00:00"
              expandRows
              events={events}
              eventContent={renderEvent}
              eventClick={handleEventClick}
              dateClick={handleDateClick}
              dayHeaderContent={renderDayHeader}
              longPressDelay={250}
              eventLongPressDelay={250}
            />
          </div>
        )}
      </div>

      {/* ===== FLOATING ADD BUTTON ===== */}
      <button
        type="button"
        onClick={() => onCreate(defaultStartFor(anchorKey))}
        aria-label="Add event"
        className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/30 transition active:scale-95 dark:bg-sky-800"
      >
        <Plus className="h-7 w-7" />
      </button>

      {/* ===== DAY SHEET (opens when a day is tapped in the month grid) ===== */}
     <DayAgendaSheet
        isOpen={sheetKey !== null}
        dateKey={sheetKey || ""}
        events={sheetEvents}
        onClose={() => setSheetKey(null)}
        onAdd={() => {
          const key = sheetKey || anchorKey;
          setSheetKey(null);
          onCreate(defaultStartFor(key));
        }}
        onPdf={() => sheetKey && onPdf(sheetKey, sheetEvents)}
        onEventClick={(ev) => {
          if (ev.extendedProps?.isHoliday) return;
          setSheetKey(null);
          onEditEvent(ev);
        }}
      />
    </div>
  );
}
