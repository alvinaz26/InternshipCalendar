import { useEffect, useState } from "react";
import { getInternships, createInternship, updateInternship, deleteInternship } from "./api";
import Calendar from "./components/Calendar";
import AddInternshipForm from "./components/AddInternshipForm";
import EditInternshipForm from "./components/EditInternshipForm";
import "./App.css";

const STATUS_CYCLE = ["saved", "applied", "ignored"];

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const diff = new Date(dateStr) - new Date();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function DeadlineBadge({ dateStr }) {
  if (!dateStr) return <span className="deadline-neutral">—</span>;
  const days = daysUntil(dateStr);
  if (days < 0) return <span className="deadline-passed">{dateStr} (passed)</span>;
  if (days <= 14) return <span className="deadline-urgent">{dateStr} ⚠️ {days}d</span>;
  if (days <= 30) return <span className="deadline-soon">{dateStr} · {days}d</span>;
  return <span className="deadline-ok">{dateStr}</span>;
}

function UrgentAlerts({ internships }) {
  const urgent = internships
    .filter((i) => i.status !== "ignored" && i.deadline)
    .map((i) => ({ ...i, days: daysUntil(i.deadline) }))
    .filter((i) => i.days !== null && i.days >= 0 && i.days <= 14)
    .sort((a, b) => a.days - b.days);

  if (urgent.length === 0) return null;

  return (
    <div className="alert-banner">
      <span className="alert-icon">⚠️</span>
      <span className="alert-title">Deadlines closing soon:</span>
      <div className="alert-list">
        {urgent.map((i) => (
          <span key={i.id} className="alert-item">
            <strong>{i.company}</strong> — {i.role}
            <span className={i.days <= 3 ? "alert-days-critical" : "alert-days"}>
              {i.days === 0 ? " (TODAY)" : ` (${i.days}d left)`}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const [internships, setInternships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [view, setView] = useState("table");
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [tagFilter, setTagFilter] = useState("all");
  const [calendarDate, setCalendarDate] = useState("deadline");
  const [sortField, setSortField] = useState(null);
  const [sortDir, setSortDir] = useState("asc");

  useEffect(() => {
    getInternships()
      .then(setInternships)
      .catch(() => setError("Could not connect to backend."))
      .finally(() => setLoading(false));
  }, []);

  async function cycleStatus(internship) {
    const next =
      STATUS_CYCLE[(STATUS_CYCLE.indexOf(internship.status) + 1) % STATUS_CYCLE.length];
    const updated = await updateInternship(internship.id, { status: next });
    setInternships((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
  }

  async function handleAdd(data) {
    const created = await createInternship(data);
    setInternships((prev) => [...prev, created]);
  }

  async function handleEdit(id, data) {
    const updated = await updateInternship(id, data);
    setInternships((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
  }

  async function dismissUpdate(id) {
    const updated = await updateInternship(id, { has_update: 0 });
    setInternships((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
  }

  async function handleDelete(id) {
    if (!confirm("Delete this internship?")) return;
    await deleteInternship(id);
    setInternships((prev) => prev.filter((i) => i.id !== id));
  }

  const allTags = [
    "all",
    ...Array.from(
      new Set(
        internships
          .flatMap((i) => (i.tags ? i.tags.split(",").map((t) => t.trim()) : []))
          .filter(Boolean)
          .sort()
      )
    ),
  ];

  const filtered = internships.filter((i) => {
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      i.company.toLowerCase().includes(q) ||
      i.role.toLowerCase().includes(q) ||
      (i.tags && i.tags.toLowerCase().includes(q)) ||
      (i.notes && i.notes.toLowerCase().includes(q));
    const matchStatus = statusFilter === "all" || i.status === statusFilter;
    const matchTag =
      tagFilter === "all" ||
      (i.tags && i.tags.split(",").map((t) => t.trim()).includes(tagFilter));
    return matchSearch && matchStatus && matchTag;
  });

  const sorted = sortField
    ? [...filtered].sort((a, b) => {
        const av = a[sortField] ?? "9999";
        const bv = b[sortField] ?? "9999";
        return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
      })
    : filtered;

  function toggleSort(field) {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  }

  function SortTh({ field, children }) {
    const active = sortField === field;
    return (
      <th className={`sortable ${active ? "sort-active" : ""}`} onClick={() => toggleSort(field)}>
        {children} {active ? (sortDir === "asc" ? "↑" : "↓") : "↕"}
      </th>
    );
  }

  if (loading) return <p className="center">Loading...</p>;
  if (error) return <p className="center error">{error}</p>;

  return (
    <div className="app">
      <UrgentAlerts internships={internships} />
      {internships.filter(i => i.has_update).length > 0 && (
        <div className="update-banner">
          🚩 {internships.filter(i => i.has_update).length} internship page(s) changed since last check — look for the 🚩 flag in the table. Click the flag to dismiss after reviewing.
        </div>
      )}

      <header>
        <div className="header-top">
          <div>
            <h1>Internship Calendar Tracker</h1>
            <p>{filtered.length} of {internships.length} internships shown</p>
          </div>
          <button className="btn-primary" onClick={() => setShowForm(true)}>
            + Add Internship
          </button>
        </div>

        <div className="controls">
          <div className="view-toggle">
            <button className={view === "table" ? "active" : ""} onClick={() => setView("table")}>Table</button>
            <button className={view === "calendar" ? "active" : ""} onClick={() => setView("calendar")}>Calendar</button>
          </div>

          <input
            className="search-input"
            placeholder="Search company, role, tag..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <div className="filter-dropdowns">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All Statuses</option>
              <option value="saved">Saved</option>
              <option value="applied">Applied</option>
              <option value="ignored">Ignored</option>
            </select>

            <select value={tagFilter} onChange={(e) => setTagFilter(e.target.value)}>
              {allTags.map((t) => (
                <option key={t} value={t}>{t === "all" ? "All Tags" : t}</option>
              ))}
            </select>

            {view === "calendar" && (
              <select value={calendarDate} onChange={(e) => setCalendarDate(e.target.value)}>
                <option value="deadline">Sort by Deadline</option>
                <option value="posting_date">Sort by Release Date</option>
              </select>
            )}
          </div>
        </div>
      </header>

      {view === "table" ? (
        <table>
          <thead>
            <tr>
              <SortTh field="company">Company</SortTh>
              <th>Role</th>
              <th>Location</th>
              <SortTh field="posting_date">Release Date</SortTh>
              <SortTh field="deadline">Deadline</SortTh>
              <th>Status</th>
              <th>Tags</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((i) => (
              <tr key={i.id} className={daysUntil(i.deadline) !== null && daysUntil(i.deadline) <= 14 && daysUntil(i.deadline) >= 0 && i.status !== "ignored" ? "row-urgent" : ""}>
                <td>{i.company}</td>
                <td>
                  <span className="role-cell">
                    {i.link
                      ? <a href={i.link} target="_blank" rel="noreferrer">{i.role}</a>
                      : i.role}
                    {i.has_update ? (
                      <span
                        className="update-flag"
                        title="Page changed — review and update manually. Click to dismiss."
                        onClick={() => dismissUpdate(i.id)}
                      >
                        🚩
                      </span>
                    ) : null}
                  </span>
                </td>
                <td>{i.location ?? "—"}</td>
                <td>{i.posting_date ?? "—"}</td>
                <td><DeadlineBadge dateStr={i.deadline} /></td>
                <td>
                  <button
                    className={`badge ${i.status}`}
                    onClick={() => cycleStatus(i)}
                    title="Click to change status"
                  >
                    {i.status}
                  </button>
                </td>
                <td className="tags-cell">{i.tags ?? "—"}</td>
                <td className="row-actions">
                  <button className="edit-btn" onClick={() => setEditTarget(i)} title="Edit">✎</button>
                  <button className="delete-btn" onClick={() => handleDelete(i.id)} title="Delete">✕</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <Calendar internships={filtered} dateField={calendarDate} />
      )}

      {showForm && (
        <AddInternshipForm onAdd={handleAdd} onClose={() => setShowForm(false)} />
      )}

      {editTarget && (
        <EditInternshipForm
          internship={editTarget}
          onSave={handleEdit}
          onClose={() => setEditTarget(null)}
        />
      )}
    </div>
  );
}
