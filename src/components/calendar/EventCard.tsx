"use client";

import React from "react";
import { Calendar as CalendarIcon } from "lucide-react";
import { CalendarEvent, formatEventRange, getCategory } from "./calendarShared";

export function EventCard({ ev, onClick }: { ev: CalendarEvent; onClick: () => void }) {
  const cat = getCategory(ev.extendedProps?.calendar);
  const isHoliday = !!ev.extendedProps?.isHoliday;

  return (
    <button
      type="button"
      disabled={isHoliday}
      onClick={() => {
        if (!isHoliday) onClick();
      }}
      className={`flex w-full items-start gap-3 rounded-xl border-l-4 px-3 py-2.5 text-left transition ${
        isHoliday ? "cursor-default" : "active:scale-[0.99]"
      } ${cat.soft} ${cat.border}`}
    >
      <div className="min-w-0 flex-1">
        <p className="break-words text-sm font-semibold text-gray-900 dark:text-white">{ev.title}</p>
        <p className="mt-0.5 text-xs text-gray-600 dark:text-gray-300">{formatEventRange(ev)}</p>
      </div>
      <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${cat.dot}`} />
    </button>
  );
}

export function EmptyDay() {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center">
      <div className="rounded-full bg-gray-100 p-3 text-gray-400 dark:bg-gray-800">
        <CalendarIcon className="h-6 w-6" />
      </div>
      <p className="mt-3 text-sm font-medium text-gray-600 dark:text-gray-300">No events</p>
      <p className="mt-0.5 text-xs text-gray-400">Tap + to add one</p>
    </div>
  );
}