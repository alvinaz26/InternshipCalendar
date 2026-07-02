const BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

export async function getInternships() {
  const res = await fetch(`${BASE}/internships/`);
  return res.json();
}

export async function createInternship(data) {
  const res = await fetch(`${BASE}/internships/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return res.json();
}

export async function updateInternship(id, data) {
  const res = await fetch(`${BASE}/internships/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return res.json();
}

export async function deleteInternship(id) {
  await fetch(`${BASE}/internships/${id}`, { method: "DELETE" });
}
