const STORAGE_KEY = "city_wise_real_estate_leads_v1";

const state = {
  leads: loadLeads(),
  search: "",
  city: "ALL",
  requirement: "ALL",
};

const els = {
  form: document.getElementById("leadForm"),
  formTitle: document.getElementById("formTitle"),
  submitBtn: document.getElementById("submitBtn"),
  cancelEditBtn: document.getElementById("cancelEditBtn"),
  editId: document.getElementById("editId"),
  mobile: document.getElementById("mobile"),
  city: document.getElementById("city"),
  area: document.getElementById("area"),
  budget: document.getElementById("budget"),
  notes: document.getElementById("notes"),
  formError: document.getElementById("formError"),
  searchInput: document.getElementById("searchInput"),
  filterCity: document.getElementById("filterCity"),
  filterReq: document.getElementById("filterReq"),
  statsBar: document.getElementById("statsBar"),
  cityGroups: document.getElementById("cityGroups"),
  exportJsonBtn: document.getElementById("exportJsonBtn"),
  importJsonInput: document.getElementById("importJsonInput"),
  exportCsvBtn: document.getElementById("exportCsvBtn"),
};

function loadLeads() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLeads() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.leads));
}

function getSelectedRequirement() {
  const checked = document.querySelector('input[name="requirement"]:checked');
  return checked ? checked.value : "";
}

function setSelectedRequirement(value) {
  const radios = document.querySelectorAll('input[name="requirement"]');
  radios.forEach((r) => {
    r.checked = r.value === value;
  });
}

function sanitizePhone(value) {
  return value.replace(/\D/g, "").slice(0, 15);
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function resetForm() {
  els.form.reset();
  els.editId.value = "";
  els.formTitle.textContent = "Add New Lead";
  els.submitBtn.textContent = "Save Lead";
  els.cancelEditBtn.classList.add("hidden");
  els.formError.textContent = "";
}

function syncCityFilterOptions() {
  const current = els.filterCity.value;
  const cities = [...new Set(state.leads.map((l) => l.city).filter(Boolean))].sort();
  els.filterCity.innerHTML =
    '<option value="ALL">All Cities</option>' +
    cities.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
  els.filterCity.value = cities.includes(current) ? current : "ALL";
  state.city = els.filterCity.value;
}

function getFilteredLeads() {
  const q = state.search.trim().toLowerCase();
  return state.leads.filter((lead) => {
    if (state.city !== "ALL" && lead.city !== state.city) return false;
    if (state.requirement !== "ALL" && lead.requirement !== state.requirement) return false;
    if (!q) return true;
    return [lead.mobile, lead.city, lead.area, lead.budget, lead.requirement, lead.notes]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });
}

function render() {
  syncCityFilterOptions();
  const filtered = getFilteredLeads();

  els.statsBar.textContent = `Showing ${filtered.length} of ${state.leads.length} leads`;

  if (filtered.length === 0) {
    els.cityGroups.innerHTML =
      '<div class="empty-state">No matching leads found. Add a lead on the left to get started.</div>';
    return;
  }

  const grouped = filtered.reduce((acc, lead) => {
    const cityKey = lead.city || "Other";
    if (!acc[cityKey]) acc[cityKey] = [];
    acc[cityKey].push(lead);
    return acc;
  }, {});

  const sortedCities = Object.keys(grouped).sort();

  els.cityGroups.innerHTML = sortedCities
    .map((city) => {
      const rows = grouped[city]
        .map(
          (lead) => `
          <tr>
            <td><a href="tel:${escapeHtml(lead.mobile)}">${escapeHtml(lead.mobile)}</a></td>
            <td>${escapeHtml(lead.area)}</td>
            <td><span class="badge">${escapeHtml(lead.requirement)}</span></td>
            <td><strong>${escapeHtml(lead.budget)}</strong></td>
            <td>${escapeHtml(lead.notes || "—")}</td>
            <td>
              <div class="row-actions">
                <button type="button" class="btn btn-secondary" data-action="edit" data-id="${lead.id}">Edit</button>
                <button type="button" class="btn btn-danger" data-action="delete" data-id="${lead.id}">Delete</button>
              </div>
            </td>
          </tr>
        `
        )
        .join("");

      return `
        <section class="city-section">
          <div class="city-header">
            <span>${escapeHtml(city)}</span>
            <span class="badge">${grouped[city].length} leads</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Mobile</th>
                  <th>Area</th>
                  <th>Requirement</th>
                  <th>Budget</th>
                  <th>Notes</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        </section>
      `;
    })
    .join("");
}

els.mobile.addEventListener("input", () => {
  els.mobile.value = sanitizePhone(els.mobile.value);
});

els.form.addEventListener("submit", (e) => {
  e.preventDefault();
  els.formError.textContent = "";

  const mobile = sanitizePhone(els.mobile.value);
  const city = els.city.value.trim();
  const area = els.area.value.trim();
  const budget = els.budget.value.trim();
  const requirement = getSelectedRequirement();
  const notes = els.notes.value.trim();

  if (mobile.length < 10) {
    els.formError.textContent = "Please enter a valid mobile number (at least 10 digits).";
    return;
  }
  if (!city || !area || !requirement || !budget) {
    els.formError.textContent = "Mobile, City, Area, Requirement, and Budget are required.";
    return;
  }

  const editId = els.editId.value;

  if (editId) {
    state.leads = state.leads.map((item) =>
      item.id === editId
        ? { ...item, mobile, city, area, budget, requirement, notes, updatedAt: Date.now() }
        : item
    );
  } else {
    state.leads.unshift({
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
      mobile,
      city,
      area,
      budget,
      requirement,
      notes,
      createdAt: Date.now(),
    });
  }

  saveLeads();
  resetForm();
  render();
});

els.cancelEditBtn.addEventListener("click", resetForm);

els.cityGroups.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;

  const { action, id } = btn.dataset;
  if (action === "delete") {
    state.leads = state.leads.filter((item) => item.id !== id);
    saveLeads();
    render();
  } else if (action === "edit") {
    const lead = state.leads.find((item) => item.id === id);
    if (!lead) return;

    els.editId.value = lead.id;
    els.mobile.value = lead.mobile;
    els.city.value = lead.city;
    els.area.value = lead.area;
    els.budget.value = lead.budget;
    els.notes.value = lead.notes || "";
    setSelectedRequirement(lead.requirement);

    els.formTitle.textContent = "Edit Lead";
    els.submitBtn.textContent = "Update Lead";
    els.cancelEditBtn.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
});

els.searchInput.addEventListener("input", (e) => {
  state.search = e.target.value;
  render();
});

els.filterCity.addEventListener("change", (e) => {
  state.city = e.target.value;
  render();
});

els.filterReq.addEventListener("change", (e) => {
  state.requirement = e.target.value;
  render();
});

function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

els.exportJsonBtn.addEventListener("click", () => {
  downloadFile(JSON.stringify(state.leads, null, 2), "leads-backup.json", "application/json");
});

els.importJsonInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    if (!Array.isArray(data)) throw new Error("Invalid JSON");
    state.leads = data;
    saveLeads();
    render();
  } catch {
    alert("Invalid JSON backup file.");
  } finally {
    e.target.value = "";
  }
});

els.exportCsvBtn.addEventListener("click", () => {
  const headers = ["City", "Area", "Mobile", "Requirement", "Budget", "Notes"];
  const rows = state.leads.map((l) =>
    [l.city, l.area, l.mobile, l.requirement, l.budget, l.notes || ""]
      .map((val) => `"${String(val).replace(/"/g, '""')}"`)
      .join(",")
  );
  downloadFile([headers.join(","), ...rows].join("\n"), "leads-export.csv", "text/csv");
});

render();