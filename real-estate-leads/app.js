const SUPABASE_URL = "https://qtargucoylhzjaxblnth.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Hn_duxhM5Qr1Wk-z0qsUdA_r12Ygmx8";
const LOCAL_KEY = "shared_leads_fallback_v1";

const isCloudEnabled = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

const state = {
  leads: [],
  search: "",
  city: "ALL",
  requirement: "ALL",
};

const els = {
  syncStatus: document.getElementById("syncStatus"),
  refreshBtn: document.getElementById("refreshBtn"),
  exportCsvBtn: document.getElementById("exportCsvBtn"),
  form: document.getElementById("leadForm"),
  formTitle: document.getElementById("formTitle"),
  submitBtn: document.getElementById("submitBtn"),
  cancelEditBtn: document.getElementById("cancelEditBtn"),
  editId: document.getElementById("editId"),
  mobile: document.getElementById("mobile"),
  area: document.getElementById("area"),
  budget: document.getElementById("budget"),
  formError: document.getElementById("formError"),
  summaryText: document.getElementById("summaryText"),
  searchInput: document.getElementById("searchInput"),
  filterCity: document.getElementById("filterCity"),
  filterReq: document.getElementById("filterReq"),
  leadsContainer: document.getElementById("leadsContainer"),
};

function getRadioValue(name) {
  return document.querySelector(`input[name="${name}"]:checked`)?.value || "";
}

function setRadioValue(name, value) {
  document.querySelectorAll(`input[name="${name}"]`).forEach((input) => {
    input.checked = input.value === value;
  });
}

function cleanPhone(v) {
  return v.replace(/\D/g, "").slice(0, 15);
}

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function loadLocal() {
  try {
    const data = JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveLocal(items) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(items));
}

async function sbRequest(path, options = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const msg = await res.text().catch(() => "");
    throw new Error(`Supabase error ${res.status}: ${msg}`);
  }
  return res.status === 204 ? null : res.json();
}

async function fetchLeads() {
  if (!isCloudEnabled) {
    state.leads = loadLocal();
    els.syncStatus.textContent = "Local mode";
    render();
    return;
  }

  els.syncStatus.textContent = "Syncing shared leads...";
  try {
    const rows = await sbRequest("leads?select=*&order=created_at.desc");
    state.leads = Array.isArray(rows) ? rows : [];
    saveLocal(state.leads);
    els.syncStatus.textContent = "Live shared sync active (all team members see all leads)";
  } catch (err) {
    state.leads = loadLocal();
    els.syncStatus.textContent = "Sync error — check Supabase table/RLS or refresh";
    console.error(err);
  }
  render();
}

async function createLead(payload) {
  if (!isCloudEnabled) {
    const item = { id: String(Date.now() + Math.random()), ...payload, created_at: new Date().toISOString() };
    state.leads.unshift(item);
    saveLocal(state.leads);
    return;
  }
  const [created] = await sbRequest("leads", { method: "POST", body: JSON.stringify(payload) });
  if (created) state.leads.unshift(created);
  saveLocal(state.leads);
}

async function updateLead(id, payload) {
  if (!isCloudEnabled) {
    state.leads = state.leads.map((x) => (x.id === id ? { ...x, ...payload } : x));
    saveLocal(state.leads);
    return;
  }
  const [updated] = await sbRequest(`leads?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  state.leads = state.leads.map((x) => (x.id === id ? updated || { ...x, ...payload } : x));
  saveLocal(state.leads);
}

async function deleteLead(id) {
  if (!isCloudEnabled) {
    state.leads = state.leads.filter((x) => x.id !== id);
    saveLocal(state.leads);
    return;
  }
  await sbRequest(`leads?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
  state.leads = state.leads.filter((x) => x.id !== id);
  saveLocal(state.leads);
}

function resetForm() {
  els.editId.value = "";
  els.mobile.value = "";
  els.area.value = "";
  els.budget.value = "";
  els.formError.textContent = "";
  els.formTitle.textContent = "Quick Add Lead";
  els.submitBtn.textContent = "Add Lead";
  els.cancelEditBtn.classList.add("hidden");
  setRadioValue("city", "Ahmedabad");
  setRadioValue("requirement", "2 BHK");
}

function syncCityFilter() {
  const prev = els.filterCity.value;
  const cities = [...new Set(state.leads.map((l) => l.city).filter(Boolean))].sort();
  els.filterCity.innerHTML =
    '<option value="ALL">All Cities</option>' +
    cities.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
  els.filterCity.value = cities.includes(prev) ? prev : "ALL";
  state.city = els.filterCity.value;
}

function render() {
  syncCityFilter();
  const q = state.search.trim().toLowerCase();

  const filtered = state.leads.filter((l) => {
    if (state.city !== "ALL" && l.city !== state.city) return false;
    if (state.requirement !== "ALL" && l.requirement !== state.requirement) return false;
    if (!q) return true;
    return [l.mobile, l.city, l.area, l.requirement, l.budget].join(" ").toLowerCase().includes(q);
  });

  els.summaryText.textContent = `Showing ${filtered.length} of ${state.leads.length} shared leads`;

  if (!filtered.length) {
    els.leadsContainer.innerHTML = '<div class="empty">No leads match this filter yet.</div>';
    return;
  }

  const groups = filtered.reduce((acc, item) => {
    const key = item.city || "Other";
    (acc[key] ||= []).push(item);
    return acc;
  }, {});

  els.leadsContainer.innerHTML = Object.keys(groups)
    .sort()
    .map((city) => {
      const rows = groups[city]
        .map(
          (l) => `
          <tr>
            <td><a href="tel:${esc(l.mobile)}">${esc(l.mobile)}</a></td>
            <td>${esc(l.area)}</td>
            <td><span class="tag">${esc(l.requirement)}</span></td>
            <td><strong>${esc(l.budget)}</strong></td>
            <td>
              <div class="row-btns">
                <button type="button" class="btn btn-ghost" data-act="edit" data-id="${esc(l.id)}">Edit</button>
                <button type="button" class="btn btn-danger" data-act="del" data-id="${esc(l.id)}">Del</button>
              </div>
            </td>
          </tr>
        `
        )
        .join("");

      return `
        <section class="city-box">
          <div class="city-bar">
            <span>${esc(city)}</span>
            <span class="tag">${groups[city].length}</span>
          </div>
          <div class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Mobile</th>
                  <th>Area</th>
                  <th>Type</th>
                  <th>Budget</th>
                  <th>Action</th>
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
  els.mobile.value = cleanPhone(els.mobile.value);
});

els.form.addEventListener("submit", async (e) => {
  e.preventDefault();
  els.formError.textContent = "";

  const payload = {
    mobile: cleanPhone(els.mobile.value),
    city: getRadioValue("city"),
    requirement: getRadioValue("requirement"),
    area: els.area.value.trim(),
    budget: els.budget.value.trim(),
  };

  if (payload.mobile.length < 10 || !payload.area || !payload.budget || !payload.city || !payload.requirement) {
    els.formError.textContent = "Select city & type, and enter valid 10+ digit mobile, area, and budget.";
    return;
  }

  els.submitBtn.disabled = true;
  try {
    const editId = els.editId.value;
    if (editId) {
      await updateLead(editId, payload);
    } else {
      await createLead(payload);
    }
    resetForm();
    render();
  } catch (err) {
    els.formError.textContent = "Save failed. Check Supabase table/RLS or connection.";
    console.error(err);
  } finally {
    els.submitBtn.disabled = false;
  }
});

els.cancelEditBtn.addEventListener("click", resetForm);

els.leadsContainer.addEventListener("click", async (e) => {
  const btn = e.target.closest("button[data-act]");
  if (!btn) return;
  const { act, id } = btn.dataset;

  if (act === "del") {
    await deleteLead(id);
    render();
  } else if (act === "edit") {
    const item = state.leads.find((x) => String(x.id) === String(id));
    if (!item) return;
    els.editId.value = item.id;
    els.mobile.value = item.mobile;
    els.area.value = item.area;
    els.budget.value = item.budget;
    setRadioValue("city", item.city);
    setRadioValue("requirement", item.requirement);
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
els.refreshBtn.addEventListener("click", fetchLeads);

els.exportCsvBtn.addEventListener("click", () => {
  const header = ["City", "Area", "Requirement", "Budget", "Mobile"];
  const lines = state.leads.map((l) =>
    [l.city, l.area, l.requirement, l.budget, l.mobile]
      .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
      .join(",")
  );
  const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "shared-leads.csv";
  a.click();
  URL.revokeObjectURL(url);
});

fetchLeads();
```[cite: 3, 4]

### Quick Checklist
* **GitHub Pages** par `index.html`, `styles.css`, ane `app.js` commit thaya pachi 1–2 min wait karo.
* Bija PC/mobile ma link kholi **"Live shared sync active"** check karo—jo koie `Sync error` aave to Supabase ma `leads` table na column names (`mobile`, `city`, `area`, `requirement`, `budget`) match thay che ke nahi e joi lejo.
