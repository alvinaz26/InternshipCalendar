import { useState } from "react";

const EMPTY = {
  company: "",
  role: "",
  deadline: "",
  posting_date: "",
  link: "",
  status: "saved",
  tags: "",
  notes: "",
  location: "",
};

export default function AddInternshipForm({ onAdd, onClose }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  function validate() {
    const e = {};
    if (!form.company.trim()) e.company = "Required";
    if (!form.role.trim()) e.role = "Required";
    return e;
  }

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setErrors((prev) => ({ ...prev, [e.target.name]: undefined }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const e2 = validate();
    if (Object.keys(e2).length) return setErrors(e2);
    setSaving(true);
    await onAdd(form);
    setSaving(false);
    onClose();
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Add Internship</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <form onSubmit={handleSubmit} className="intern-form">
          <div className="form-row">
            <label>
              Company *
              <input name="company" value={form.company} onChange={handleChange} />
              {errors.company && <span className="field-error">{errors.company}</span>}
            </label>
            <label>
              Role *
              <input name="role" value={form.role} onChange={handleChange} />
              {errors.role && <span className="field-error">{errors.role}</span>}
            </label>
          </div>

          <div className="form-row">
            <label>
              Deadline
              <input type="date" name="deadline" value={form.deadline} onChange={handleChange} />
            </label>
            <label>
              Posting Date
              <input type="date" name="posting_date" value={form.posting_date} onChange={handleChange} />
            </label>
          </div>

          <label>
            Application Link
            <input name="link" value={form.link} onChange={handleChange} placeholder="https://..." />
          </label>

          <div className="form-row">
            <label>
              Status
              <select name="status" value={form.status} onChange={handleChange}>
                <option value="saved">Saved</option>
                <option value="applied">Applied</option>
                <option value="ignored">Ignored</option>
              </select>
            </label>
            <label>
              Tags
              <input name="tags" value={form.tags} onChange={handleChange} placeholder="SWE, quant" />
            </label>
          </div>

          <label>
            Location
            <input name="location" value={form.location} onChange={handleChange} placeholder="City, State" />
          </label>

          <label>
            Notes
            <textarea name="notes" value={form.notes} onChange={handleChange} rows={3} />
          </label>

          <div className="form-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? "Saving..." : "Add Internship"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
