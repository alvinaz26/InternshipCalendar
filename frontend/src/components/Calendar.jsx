import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";

const STATUS_COLORS = {
  saved: "#60a5fa",
  applied: "#4ade80",
  ignored: "#f87171",
};

export default function Calendar({ internships, dateField = "deadline" }) {
  const events = internships
    .filter((i) => i[dateField])
    .map((i) => ({
      id: String(i.id),
      title: `${i.company} — ${i.role}`,
      date: i[dateField],
      backgroundColor: STATUS_COLORS[i.status] ?? "#94a3b8",
      borderColor: STATUS_COLORS[i.status] ?? "#94a3b8",
      textColor: "#0f1117",
      extendedProps: { internship: i },
    }));

  return (
    <div className="calendar-wrap">
      <FullCalendar
        plugins={[dayGridPlugin, interactionPlugin]}
        initialView="dayGridMonth"
        events={events}
        height="auto"
        eventClick={(info) => {
          const i = info.event.extendedProps.internship;
          alert(
            `${i.company} — ${i.role}\nStatus: ${i.status}\nDeadline: ${i.deadline ?? "N/A"}\nRelease: ${i.posting_date ?? "N/A"}\nLink: ${i.link ?? "N/A"}`
          );
        }}
      />
    </div>
  );
}
