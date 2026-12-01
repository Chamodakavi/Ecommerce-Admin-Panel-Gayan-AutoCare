"use client";

import React from "react";
import { X, Plus, Download } from "lucide-react";
import { CalendarEvent, parseDateKey, useModalBehavior } from "./calendarShared";
import { EventCard, EmptyDay } from "./EventCard";

interface DayAgendaSheetProps {
  isOpen: boolean;
  dateKey: string;
  events: CalendarEvent[];
  onClose: () => void;
  onAdd: () => void;
  onPdf: () => void;
  onEventClick: (ev: CalendarEvent) => void;
}

/** Bottom sheet that opens when a day is tapped in the month grid (phones). */
export default function DayAgendaSheet({
  isOpen,
  dateKey,
  events,
  onClose,
  onAdd,
  onPdf,
  onEventClick,
}: DayAgendaSheetProps) {
  useModalBehavior(isOpen, onClose);

  if (!isOpen || !dateKey) return null;

  const date = parseDateKey(dateKey);

  return (
    <div
      className="fixed inset-0 z-[99990] flex items-end bg-black/50"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-[78dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-gray-900"
      >
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-gray-300 dark:bg-gray-700" />

        {/* HEADER */}
        <div className="flex shrink-0 items-center gap-1 px-4 pb-2 pt-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold text-gray-900 dark:text-white">
              {date.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {events.length} {events.length === 1 ? "event" : "events"}
            </p>
          </div>
          <button
            type="button"
            onClick={onPdf}
            disabled={events.length === 0}
            aria-label="Download day schedule as PDF"
            className="rounded-full p-2 text-blue-600 active:bg-gray-100 disabled:opacity-30 dark:text-blue-400 dark:active:bg-gray-800"
          >
            <Download className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-2 text-gray-500 active:bg-gray-100 dark:text-gray-400 dark:active:bg-gray-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* LIST (scrolls) */}
        <div className="flex-1 space-y-2 overflow-y-auto overscroll-contain px-4 pb-3">
          {events.length === 0 ? (
            <EmptyDay />
          ) : (
            events.map((ev) => (
              <EventCard
                key={ev.id}
                ev={ev}
                onClick={() => {
                  if (!ev.extendedProps?.isHoliday) onEventClick(ev);
                }}
              />
            ))
          )}
        </div>

        {/* FOOTER */}
        <div className="shrink-0 border-t border-gray-100 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 dark:border-gray-800">
          <button
            type="button"
            onClick={onAdd}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-blue-600 py-3 text-sm font-semibold text-white active:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Add event
          </button>
        </div>
      </div>
    </div>
  );
}