"use client";

import React from "react";
import { X, Plus, Download, Clock, Edit3, Calendar as CalendarIcon } from "lucide-react";
import {
  CalendarEvent,
  formatTime,
  getCategory,
  useModalBehavior,
} from "./calendarShared";

interface DayEventsModalProps {
  isOpen: boolean;
  dateKey: string;
  events: CalendarEvent[];
  onClose: () => void;
  onAdd: () => void;
  onPdf: () => void;
  onEventClick: (ev: CalendarEvent) => void;
}

export default function DayEventsModal({
  isOpen,
  dateKey,
  events,
  onClose,
  onAdd,
  onPdf,
  onEventClick,
}: DayEventsModalProps) {
  useModalBehavior(isOpen, onClose);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[99998] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="relative flex max-h-[92dvh] w-full max-w-[650px] flex-col overflow-hidden rounded-t-2xl border border-gray-200 bg-white shadow-2xl sm:max-h-[90dvh] sm:rounded-2xl dark:border-gray-800 dark:bg-gray-900"
      >
        {/* HEADER (always visible) */}
        <div className="flex shrink-0 flex-col gap-3 border-b border-gray-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4 dark:border-gray-800">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <CalendarIcon className="h-5 w-5 shrink-0 text-blue-600" />
                <h5 className="truncate text-base font-bold text-gray-900 sm:text-lg dark:text-white">
                  Events for {dateKey}
                </h5>
              </div>
              <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                {events.length} {events.length === 1 ? "event" : "events"} scheduled on this date.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="shrink-0 rounded-lg p-2 text-gray-400 hover:bg-gray-100 sm:hidden dark:hover:bg-gray-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex items-center gap-2.5 sm:pr-10">
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 sm:flex-none sm:py-2"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Event
            </button>
            <button
              type="button"
              onClick={onPdf}
              disabled={events.length === 0}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:opacity-50 sm:flex-none sm:py-2 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
            >
              <Download className="h-3.5 w-3.5 text-blue-600" />
              Generate PDF
            </button>
          </div>
        </div>

        {/* BODY (scrolls) */}
        <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
          {events.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="rounded-full bg-gray-100 p-3 text-gray-400 dark:bg-gray-800">
                <Clock className="h-6 w-6" />
              </div>
              <p className="mt-3 text-xs font-medium text-gray-600 dark:text-gray-400">
                No events scheduled for this day.
              </p>
              <p className="mt-0.5 text-[11px] text-gray-400 dark:text-gray-500">
                Tap &quot;Add Event&quot; above to schedule something for {dateKey}.
              </p>
            </div>
          ) : (
            events.map((ev) => {
              const cat = getCategory(ev.extendedProps?.calendar);
              const isHoliday = !!ev.extendedProps?.isHoliday;

              return (
                <div
                  key={ev.id}
                  onClick={() => {
                    if (!isHoliday) onEventClick(ev);
                  }}
                  className={`group flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-3.5 shadow-2xs transition dark:border-gray-800 dark:bg-gray-800/60 ${
                    isHoliday
                      ? "cursor-default"
                      : "cursor-pointer hover:border-blue-500 hover:shadow-md dark:hover:border-blue-500"
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="mt-0.5 rounded-lg bg-blue-50 p-2 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
                      <Clock className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h6
                          className={`break-words text-xs font-bold text-gray-900 dark:text-white ${
                            isHoliday ? "" : "group-hover:text-blue-600 dark:group-hover:text-blue-400"
                          }`}
                        >
                          {ev.title}
                        </h6>
                        <span className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${cat.badge}`}>
                          {cat.key}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] font-medium text-gray-500 dark:text-gray-400">
                        {isHoliday ? "All Day" : `${formatTime(ev.start)} - ${formatTime(ev.end)}`}
                      </p>
                    </div>
                  </div>

                  {!isHoliday && (
                    <div className="hidden shrink-0 items-center text-xs font-medium text-blue-600 opacity-0 transition group-hover:opacity-100 sm:flex dark:text-blue-400">
                      Edit <Edit3 className="ml-1 h-3.5 w-3.5" />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* FOOTER (always visible) */}
        <div className="flex shrink-0 items-center justify-end border-t border-gray-100 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-4 dark:border-gray-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}