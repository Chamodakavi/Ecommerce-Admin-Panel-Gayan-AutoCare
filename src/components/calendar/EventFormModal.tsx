"use client";

import React from "react";
import { X, Trash2, Loader2 } from "lucide-react";
import {
  CATEGORIES,
  EventFormValues,
  useModalBehavior,
} from "./calendarShared";

interface EventFormModalProps {
  isOpen: boolean;
  isEditing: boolean;
  isSaving: boolean;
  isDeleting: boolean;
  values: EventFormValues;
  onChange: (patch: Partial<EventFormValues>) => void;
  onClose: () => void;
  onSave: () => void;
  onDelete: () => void;
}

// text-base on mobile prevents iOS Safari zooming into inputs
const inputCls =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-base text-gray-800 focus:border-blue-500 focus:outline-none sm:py-2.5 sm:text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white";
const labelCls = "mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300";

export default function EventFormModal({
  isOpen,
  isEditing,
  isSaving,
  isDeleting,
  values,
  onChange,
  onClose,
  onSave,
  onDelete,
}: EventFormModalProps) {
  const busy = isSaving || isDeleting;
  const safeClose = () => {
    if (!busy) onClose();
  };

  useModalBehavior(isOpen, safeClose);

  if (!isOpen) return null;

  const saveLabel = isEditing ? "Update Event" : "Save Event";

  return (
    <div
      className="fixed inset-0 z-[99999] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) safeClose();
      }}
    >
      {/* Full-screen on phones (like the Google Calendar app), dialog on desktop */}
      <div
        role="dialog"
        aria-modal="true"
        className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-auto sm:max-h-[90dvh] sm:max-w-[650px] sm:rounded-2xl sm:border sm:border-gray-200 dark:bg-gray-900 dark:sm:border-gray-800"
      >
        {/* HEADER (always visible) */}
        <div className="flex shrink-0 items-center gap-2 border-b border-gray-100 px-3 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6 sm:py-4 dark:border-gray-800">
          <button
            type="button"
            onClick={safeClose}
            disabled={busy}
            aria-label="Close"
            className="rounded-full p-2 text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="min-w-0 flex-1">
            <h5 className="truncate text-base font-bold text-gray-900 sm:text-lg dark:text-white">
              {isEditing ? "Edit Event" : "Add New Event"}
            </h5>
            <p className="hidden text-xs text-gray-500 sm:block dark:text-gray-400">
              Schedule appointments, maintenance jobs, or client visits across distinct time slots.
            </p>
          </div>

          {/* Mobile save button (top-right, like Google Calendar) */}
          <button
            type="button"
            onClick={onSave}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50 sm:hidden"
          >
            {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save
          </button>
        </div>

        {/* BODY (scrolls) */}
        <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
          <div>
            <label className={labelCls}>Event Title *</label>
            <input
              type="text"
              autoFocus={!isEditing}
              placeholder="e.g. Oil Change - WP CAD-1234"
              value={values.title}
              onChange={(e) => onChange({ title: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter") onSave();
              }}
              className={inputCls}
            />
          </div>

          <div>
            <span className={labelCls}>Event Category</span>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Event category">
              {CATEGORIES.map((cat) => {
                const active = values.level === cat.key;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onChange({ level: cat.key })}
                    className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition sm:py-1.5 ${
                      active
                        ? "border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                        : "border-gray-300 bg-white text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
                    }`}
                  >
                    <span className={`h-3 w-3 rounded-full ${cat.dot}`} />
                    {cat.key}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Start Date &amp; Time *</label>
              <input
                type="datetime-local"
                value={values.start}
                onChange={(e) => onChange({ start: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>End Date &amp; Time *</label>
              <input
                type="datetime-local"
                value={values.end}
                onChange={(e) => onChange({ end: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          {/* Mobile delete (desktop has it in the footer) */}
          {isEditing && (
            <button
              type="button"
              onClick={onDelete}
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-semibold text-red-600 disabled:opacity-50 sm:hidden dark:border-red-800 dark:bg-red-900/20 dark:text-red-400"
            >
              <Trash2 className="h-4 w-4" />
              {isDeleting ? "Deleting..." : "Delete Event"}
            </button>
          )}
        </div>

        {/* FOOTER (desktop only; phones use the header Save button) */}
        <div className="hidden shrink-0 items-center justify-between gap-3 border-t border-gray-100 px-6 py-4 sm:flex dark:border-gray-800">
          {isEditing ? (
            <button
              type="button"
              onClick={onDelete}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-100 disabled:opacity-50 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {isDeleting ? "Deleting..." : "Delete Event"}
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={safeClose}
              disabled={busy}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onSave}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
            >
              {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {saveLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
