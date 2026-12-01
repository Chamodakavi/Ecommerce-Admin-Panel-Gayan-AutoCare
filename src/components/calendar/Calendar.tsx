"use client";

import React, { useEffect, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin, { DateClickArg } from "@fullcalendar/interaction";
import type { DateSelectArg, EventClickArg, EventContentArg } from "@fullcalendar/core";
import { createClient } from "@/utils/supabase/client";

import EventFormModal from "./EventFormModal";
import DayEventsModal from "./DayEventsModal";
import MobileCalendar from "./MobileCalendar";
import { downloadDayPdf } from "./calendarPdf";
import { fetchGoogleHolidays } from "./googleHolidays";
import {
  CalendarEvent,
  EventFormValues,
  emptyEventForm,
  eventsOnDate,
  formatDateTimeLocal,
  getCategory,
  toDateKey,
  useMediaQuery,
  defaultStartFor,
  CalendarCategory,
} from "./calendarShared";

const supabase = createClient();

const Calendar: React.FC = () => {
  const isMobile = useMediaQuery("(max-width: 767px)");

  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(false);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [form, setForm] = useState<EventFormValues>(emptyEventForm);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [dayModalKey, setDayModalKey] = useState<string | null>(null);

  const calendarRef = useRef<FullCalendar>(null);

  /* ------------------------------ data ------------------------------ */

  const fetchEvents = async () => {
    try {
      setLoading(true);
      const [supabaseRes, holidays] = await Promise.all([
        supabase
          .from("calendar_events")
          .select("*")
          .order("start_time", { ascending: true }),
        fetchGoogleHolidays(new Date().getFullYear()),
      ]);

      if (supabaseRes.error) throw supabaseRes.error;

      const mapped: CalendarEvent[] = (supabaseRes.data || []).map((ev: any) => ({
        id: ev.id,
        title: ev.title,
        start: ev.start_time,
        end: ev.end_time,
        allDay: false,
        extendedProps: {
          calendar: ev.event_level || "Primary",
          description: ev.description || "",
          isHoliday: false,
        },
      }));

      setEvents([...holidays, ...mapped]);
    } catch (err: any) {
      console.error("Error fetching calendar events:", err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  /* --------------------------- form helpers -------------------------- */

  const openCreate = (start: Date) => {
    const end = new Date(start);
    end.setHours(end.getHours() + 1);
    setSelectedEvent(null);
    setForm({
      ...emptyEventForm,
      start: formatDateTimeLocal(start),
      end: formatDateTimeLocal(end),
    });
    setDayModalKey(null);
    setIsFormOpen(true);
  };

 const openEdit = (ev: CalendarEvent) => {
    if (ev.extendedProps?.isHoliday) return;
    const start = new Date(ev.start);
    const end = ev.end ? new Date(ev.end) : start;
    setSelectedEvent(ev);
    setForm({
      title: ev.title,
      start: formatDateTimeLocal(start),
      end: formatDateTimeLocal(end),
      level: getCategory(ev.extendedProps?.calendar).key as CalendarCategory,
    });
    setDayModalKey(null);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    if (isSaving || isDeleting) return;
    setIsFormOpen(false);
    setSelectedEvent(null);
    setForm(emptyEventForm);
  };

  const handleSave = async () => {
    if (!form.title.trim()) {
      alert("Please enter an event title.");
      return;
    }
    if (!form.start || !form.end) {
      alert("Please select both a start and end time.");
      return;
    }
    if (new Date(form.end) < new Date(form.start)) {
      alert("The end time must be after the start time.");
      return;
    }

    try {
      setIsSaving(true);
      const startISO = new Date(form.start).toISOString();
      const endISO = new Date(form.end).toISOString();

      if (selectedEvent) {
        const { error } = await supabase
          .from("calendar_events")
          .update({
            title: form.title,
            start_time: startISO,
            end_time: endISO,
            event_level: form.level,
            updated_at: new Date().toISOString(),
          })
          .eq("id", selectedEvent.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("calendar_events").insert([
          {
            title: form.title,
            start_time: startISO,
            end_time: endISO,
            event_level: form.level,
          },
        ]);
        if (error) throw error;
      }

      await fetchEvents();
      setIsFormOpen(false);
      setSelectedEvent(null);
      setForm(emptyEventForm);
    } catch (err: any) {
      alert("Failed to save event: " + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedEvent) return;
    if (!confirm(`Delete event "${selectedEvent.title}"?`)) return;

    try {
      setIsDeleting(true);
      const { error } = await supabase
        .from("calendar_events")
        .delete()
        .eq("id", selectedEvent.id);
      if (error) throw error;

      setEvents((prev) => prev.filter((e) => e.id !== selectedEvent.id));
      setIsFormOpen(false);
      setSelectedEvent(null);
      setForm(emptyEventForm);
    } catch (err: any) {
      alert("Failed to delete event: " + err.message);
    } finally {
      setIsDeleting(false);
    }
  };

  /* ------------------------ desktop FullCalendar --------------------- */

  const openDayModal = (dateStr: string) => setDayModalKey(dateStr.split("T")[0]);

  const handleDateSelect = (info: DateSelectArg) => openDayModal(info.startStr);
  const handleDateClick = (info: DateClickArg) => openDayModal(info.dateStr);
  const handleEventClick = (info: EventClickArg) => {
    const ev = events.find((e) => e.id === info.event.id);
    if (ev) openEdit(ev);
  };

  const dayModalEvents = dayModalKey ? eventsOnDate(events, dayModalKey) : [];

  /* ------------------------------ render ----------------------------- */

  return (
    <>
      {isMobile === null ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
          <span className="text-xs text-gray-400">Loading calendar...</span>
        </div>
      ) : isMobile ? (
        <div className="-mx-4 border-y border-gray-200 dark:border-gray-800">
          <MobileCalendar
            events={events}
            loading={loading}
            onCreate={openCreate}
            onEditEvent={openEdit}
            onPdf={(key, dayEvents) => downloadDayPdf(key, dayEvents)}
          />
        </div>
      ) : (
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="custom-calendar">
            <FullCalendar
              ref={calendarRef}
              plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
              initialView="dayGridMonth"
              headerToolbar={{
                left: "prev,next today addEventButton",
                center: "title",
                right: "dayGridMonth,timeGridWeek,timeGridDay",
              }}
              slotMinTime="06:00:00"
              slotMaxTime="22:00:00"
              allDaySlot={false}
              eventTimeFormat={{ hour: "numeric", minute: "2-digit", meridiem: "short" }}
              events={events}
              selectable={true}
              selectMirror={true}
              selectMinDistance={0}
              selectLongPressDelay={0}
              longPressDelay={0}
              eventLongPressDelay={0}
              select={handleDateSelect}
              dateClick={handleDateClick}
              eventClick={handleEventClick}
              eventContent={renderEventContent}
              height="auto"
              dayMaxEvents={true}
              customButtons={{
                addEventButton: {
                  text: "Add Event +",
                  click: () => openCreate(defaultStartFor(toDateKey(new Date()))),
                },
              }}
            />
          </div>
        </div>
      )}

      <DayEventsModal
        isOpen={dayModalKey !== null}
        dateKey={dayModalKey || ""}
        events={dayModalEvents}
        onClose={() => setDayModalKey(null)}
        onAdd={() => openCreate(defaultStartFor(dayModalKey || toDateKey(new Date())))}
        onPdf={() => dayModalKey && downloadDayPdf(dayModalKey, dayModalEvents)}
        onEventClick={openEdit}
      />

      <EventFormModal
        isOpen={isFormOpen}
        isEditing={!!selectedEvent}
        isSaving={isSaving}
        isDeleting={isDeleting}
        values={form}
        onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
        onClose={closeForm}
        onSave={handleSave}
        onDelete={handleDelete}
      />
    </>
  );
};

const renderEventContent = (eventInfo: EventContentArg) => {
  const cat = getCategory(eventInfo.event.extendedProps?.calendar);

  return (
    <div
      className={`flex w-full flex-col overflow-hidden rounded border px-1.5 py-0.5 text-[11px] leading-tight shadow-2xs ${cat.badge}`}
    >
      {eventInfo.timeText && <span className="font-semibold opacity-90">{eventInfo.timeText}</span>}
      <span className="truncate font-medium">{eventInfo.event.title}</span>
    </div>
  );
};

export default Calendar;