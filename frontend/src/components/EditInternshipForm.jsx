import { useState } from "react";

export default function EditInternshipForm({ internship, onSave, onClose }) {
  const [form, setForm] = useState({ ...internship });
  const [saving, setSaving] = useState(false);

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    await onSave(form.id, form);
    setSaving(false);
    onClose();
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Edit Internship</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <form onSubmit={handleSubmit} className="intern-form">
          <div className="form-row">
            <label>
              Company
              <input name="company" value={form.company || ""} onChange={handleChange} />
            </label>
            <label>
              Role
              <input name="role" value={form.role || ""} onChange={handleChange} />
            </label>
          </div>

          <div className="form-row">
            <label>
              Deadline
              <input type="date" name="deadline" value={form.deadline || ""} onChange={handleChange} />
            </label>
            <label>
              Release / Posting Date
              <input type="date" name="posting_date" value={form.posting_date || ""} onChange={handleChange} />
            </label>
          </div>

          <label>
            Application Link
            <input name="link" value={form.link || ""} onChange={handleChange} placeholder="https://..." />
          </label>

          <div className="form-row">
            <label>
              Status
              <select name="status" value={form.status || "saved"} onChange={handleChange}>
                <option value="saved">Saved</option>
                <option value="applied">Applied</option>
                <option value="ignored">Ignored</option>
              </select>
            </label>
            <label>
              Tags
              <input name="tags" value={form.tags || ""} onChange={handleChange} placeholder="SWE, quant" />
            </label>
          </div>

          <label>
            Location
            <input name="location" value={form.location || ""} onChange={handleChange} placeholder="City, State" />
          </label>

          <label>
            Notes
            <textarea name="notes" value={form.notes || ""} onChange={handleChange} rows={3} />
          </label>

          <div className="form-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
