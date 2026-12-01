import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { CalendarEvent, formatTime, getCategory } from "./calendarShared";

/** Generates and downloads the "Daily Schedule" PDF for one day. */
export function downloadDayPdf(dateKey: string, events: CalendarEvent[]) {
  if (events.length === 0) {
    alert("No events found for this day to generate PDF.");
    return;
  }

  const doc = new jsPDF();

  // Brand header
  doc.setFontSize(22);
  doc.setTextColor(37, 99, 235);
  doc.text("PREMIER AUTO HUB", 14, 22);

  doc.setFontSize(11);
  doc.setTextColor(100, 100, 100);
  doc.text("Daily Schedule & Events Report", 14, 29);

  // Date box
  doc.setDrawColor(220, 225, 230);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 35, 182, 18, 2, 2, "FD");

  doc.setFontSize(10);
  doc.setTextColor(50, 50, 50);
  doc.text(`Report Date: ${dateKey}`, 18, 46);
  doc.text(`Total Events: ${events.length}`, 130, 46);

  const rows = events.map((ev, i) => [
    i + 1,
    ev.title,
    `${formatTime(ev.start)} - ${formatTime(ev.end)}`,
    getCategory(ev.extendedProps?.calendar).key,
  ]);

  autoTable(doc, {
    startY: 58,
    head: [["#", "Event Title", "Time Slot", "Category"]],
    body: rows,
    theme: "striped",
    headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255], fontStyle: "bold" },
    bodyStyles: { textColor: [50, 50, 50] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    styles: { fontSize: 9, cellPadding: 5 },
  });

  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(
      `Generated on ${new Date().toLocaleString()} | Premier Auto Hub Admin Portal`,
      14,
      doc.internal.pageSize.getHeight() - 10
    );
  }

  doc.save(`Schedule_${dateKey}.pdf`);
}
