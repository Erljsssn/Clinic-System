(function(){
  "use strict";

  /* ---------- ICONS ---------- */
  const icon = {
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2m-8 0 1 13a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2l1-13"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/></svg>',
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><path d="M3 8l9-5 9 5-9 5-9-5Z"/><path d="M3 8v8l9 5 9-5V8M12 13v8"/></svg>',
    empty: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 9h.01M15 9h.01M8 15c1.2 1 2.6 1.5 4 1.5s2.8-.5 4-1.5"/></svg>'
  };

  /* ---------- STATE (in-memory only; no localStorage per environment rules) ---------- */
  let seq = 1;
  const now = new Date();
  function timeStr(offsetMin){
    const d = new Date(now.getTime() - offsetMin*60000);
    return d.toTimeString().slice(0,5);
  }
  let visits = [
    {id: seq++, name:"Maria Santos", grade:"Grade 9", section:"Narra", time: timeStr(35), reason:"Fever", reasonOther:"", temp:"38.2", action:"clinic", actionLabel:"Resting in clinic", notes:"Given paracetamol 500mg. Monitoring temperature.", status:"clinic"},
    {id: seq++, name:"Jake Rivera", grade:"Grade 11", section:"Acacia", time: timeStr(70), reason:"Injury / Wound", reasonOther:"", temp:"", action:"class", actionLabel:"Returned to class", notes:"Minor scrape on knee, cleaned and bandaged.", status:"class"},
    {id: seq++, name:"Ana Dela Cruz", grade:"Grade 7", section:"Molave", time: timeStr(140), reason:"Stomachache", reasonOther:"", temp:"36.9", action:"home", actionLabel:"Sent home", notes:"Parent contacted and picked up student at 10:15.", status:"home"},
    {id: seq++, name:"Paolo Cruz", grade:"Grade 12", section:"Kalachuchi", time: timeStr(200), reason:"Allergic reaction", reasonOther:"", temp:"37.1", action:"referred", actionLabel:"Referred to hospital", notes:"Facial swelling observed. Sent to City General with guardian.", status:"referred"}
  ];
  let inventory = [
    {id:1, name:"Paracetamol 500mg", qty:42, threshold:15, unit:"tabs"},
    {id:2, name:"Gauze pads", qty:8, threshold:10, unit:"pcs"},
    {id:3, name:"Alcohol (70%)", qty:3, threshold:5, unit:"bottles"},
    {id:4, name:"Adhesive bandages", qty:60, threshold:20, unit:"pcs"},
    {id:5, name:"Oral rehydration salts", qty:12, threshold:8, unit:"sachets"}
  ];
  let invSeq = 6;
  let lastDeleted = null;
  let currentDetailId = null;
  let pendingDeleteId = null;
  let lastFocused = null;

  /* ---------- HELPERS ---------- */
  const $ = (sel, ctx) => (ctx||document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx||document).querySelectorAll(sel));
  const statusMeta = {
    clinic:   {label:"In Clinic", badge:"badge-clinic", tab:"clinic"},
    home:     {label:"Sent Home", badge:"badge-home", tab:"class"}, // placeholder overwritten below
    class:    {label:"Returned to Class", badge:"badge-class"},
    referred: {label:"Referred to Hospital", badge:"badge-referred"}
  };

  function escapeHtml(str){
    return String(str).replace(/[&<>"']/g, s => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[s]));
  }

  function toast(message, type, opts){
    opts = opts || {};
    const region = $("#toast-region");
    const el = document.createElement("div");
    el.className = "toast" + (type ? " "+type : "");
    const ic = type === "success" ? icon.check : type === "danger" ? icon.warn : icon.check;
    el.innerHTML = ic + '<span>'+escapeHtml(message)+'</span>';
    if(opts.undo){
      const undoBtn = document.createElement("button");
      undoBtn.className = "undo-btn";
      undoBtn.textContent = "Undo";
      undoBtn.addEventListener("click", () => { opts.undo(); el.remove(); });
      el.appendChild(undoBtn);
    }
    const closeBtn = document.createElement("button");
    closeBtn.setAttribute("aria-label","Dismiss notification");
    closeBtn.textContent = "×";
    closeBtn.addEventListener("click", () => el.remove());
    el.appendChild(closeBtn);
    region.appendChild(el);
    setTimeout(() => { if(el.parentNode) el.remove(); }, 6000);
  }

  /* ---------- NAVIGATION ---------- */
  function goto(view){
    $$(".view").forEach(v => v.classList.remove("active"));
    $("#view-"+view).classList.add("active");
    $$(".nav-btn").forEach(b => {
      const on = b.dataset.view === view;
      if(on){ b.setAttribute("aria-current","page"); } else { b.removeAttribute("aria-current"); }
    });
    $("#main").focus();
    if(view === "dashboard") renderDashboard();
    if(view === "records") renderRecords();
    if(view === "inventory") renderInventory();
  }
  $$(".nav-btn").forEach(b => b.addEventListener("click", () => goto(b.dataset.view)));
  $$("[data-goto]").forEach(b => b.addEventListener("click", () => goto(b.dataset.goto)));

  /* ---------- CLOCK ---------- */
  function updateClock(){
    const d = new Date();
    $("#clock").innerHTML = "<strong>"+d.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})+"</strong>"+d.toLocaleDateString([], {weekday:'short', month:'short', day:'numeric'});
    $("#today-date").textContent = d.toLocaleDateString([], {weekday:'long', month:'long', day:'numeric'});
  }
  updateClock();
  setInterval(updateClock, 30000);

  /* ---------- FONT SIZE CONTROLS ---------- */
  $$(".font-controls button").forEach(btn => {
    btn.addEventListener("click", () => {
      document.documentElement.style.setProperty("--step", btn.dataset.size);
      $$(".font-controls button").forEach(b => b.setAttribute("aria-pressed", b === btn ? "true":"false"));
      toast("Text size updated", "success");
    });
  });

  /* ---------- DASHBOARD ---------- */
  function renderDashboard(){
    const total = visits.length;
    const inClinic = visits.filter(v => v.status === "clinic").length;
    const lowStock = inventory.filter(i => i.qty <= i.threshold).length;
    const counts = {};
    visits.forEach(v => counts[v.reason] = (counts[v.reason]||0)+1);
    let topReason = "—";
    let max = 0;
    Object.entries(counts).forEach(([k,v]) => { if(v>max){max=v; topReason=k;} });

    $("#stat-grid").innerHTML = `
      <div class="stat-card">
        <div class="stat-label">Total visits today</div>
        <div class="stat-value">${total}</div>
        <div class="stat-sub">All logged visits</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Currently in clinic</div>
        <div class="stat-value">${inClinic}</div>
        <div class="stat-sub">Students resting on-site</div>
      </div>
      <div class="stat-card ${lowStock ? 'warn':''}">
        <div class="stat-label">Low stock alerts</div>
        <div class="stat-value">${lowStock}</div>
        <div class="stat-sub">${lowStock ? 'Needs reordering' : 'All supplies sufficient'}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Most common concern</div>
        <div class="stat-value" style="font-size:1.25rem;">${escapeHtml(topReason)}</div>
        <div class="stat-sub">Based on today's log</div>
      </div>
    `;

    const recent = [...visits].sort((a,b)=> b.id - a.id).slice(0,3);
    $("#recent-visits").innerHTML = recent.length ? recent.map(v => recordCardHtml(v, true)).join("") :
      `<div class="empty-state">${icon.empty}<p>No visits logged yet today.</p></div>`;
    bindRecordCardButtons($("#recent-visits"));
  }

  /* ---------- RECORD CARD TEMPLATE ---------- */
  function recordCardHtml(v, compact){
    const meta = statusMeta[v.status];
    return `
    <div class="record-card status-${v.status}" data-tab="${meta.label.toUpperCase()}">
      <div class="record-top">
        <div>
          <div class="record-name">${escapeHtml(v.name)}</div>
          <div class="record-meta">${escapeHtml(v.grade)} • ${escapeHtml(v.section||"—")} • #${String(v.id).padStart(4,"0")}</div>
        </div>
        <span class="badge ${meta.badge}"><span class="dot"></span>${meta.label}</span>
      </div>
      <dl class="record-grid">
        <div><dt>Time in</dt><dd>${escapeHtml(v.time||"—")}</dd></div>
        <div><dt>Reason</dt><dd>${escapeHtml(v.reason === "Other" ? (v.reasonOther||"Other") : v.reason)}</dd></div>
        <div><dt>Temperature</dt><dd>${v.temp ? v.temp+"°C" : "—"}</dd></div>
        <div><dt>Action</dt><dd>${escapeHtml(v.actionLabel)}</dd></div>
      </dl>
      ${compact ? "" : `
      <div class="record-actions">
        <button class="btn btn-ghost btn-sm" data-action="view" data-id="${v.id}">${icon.eye} View</button>
        <select class="btn-sm" style="border:1px solid var(--border-strong); border-radius:7px;" data-action="status" data-id="${v.id}" aria-label="Update status for ${escapeHtml(v.name)}">
          <option value="clinic" ${v.status==='clinic'?'selected':''}>In Clinic</option>
          <option value="home" ${v.status==='home'?'selected':''}>Sent Home</option>
          <option value="class" ${v.status==='class'?'selected':''}>Returned to Class</option>
          <option value="referred" ${v.status==='referred'?'selected':''}>Referred to Hospital</option>
        </select>
        <button class="btn btn-danger btn-sm" data-action="delete" data-id="${v.id}">${icon.trash} Delete</button>
      </div>`}
    </div>`;
  }

  function bindRecordCardButtons(container){
    $$('[data-action="view"]', container).forEach(b => b.addEventListener("click", () => openDetail(Number(b.dataset.id))));
    $$('[data-action="delete"]', container).forEach(b => b.addEventListener("click", () => askDelete(Number(b.dataset.id))));
    $$('[data-action="status"]', container).forEach(sel => sel.addEventListener("change", () => {
      const v = visits.find(x => x.id === Number(sel.dataset.id));
      if(v){
        v.status = sel.value;
        toast(`Status updated to "${statusMeta[v.status].label}" for ${v.name}`, "success");
        renderRecords(); renderDashboard();
      }
    }));
  }

  /* ---------- RECORDS VIEW ---------- */
  function renderRecords(){
    const q = $("#search-input").value.trim().toLowerCase();
    const status = $("#status-filter").value;
    const filtered = visits.filter(v => {
      const matchQ = !q || v.name.toLowerCase().includes(q);
      const matchS = !status || v.status === status;
      return matchQ && matchS;
    }).sort((a,b)=> b.id - a.id);

    $("#records-count").textContent = filtered.length + (filtered.length === 1 ? " record" : " records");

    if(!filtered.length){
      $("#records-list").innerHTML = `<div class="empty-state">${icon.empty}<p><strong>No matching records.</strong><br>Try clearing the search or filter.</p></div>`;
      return;
    }
    $("#records-list").innerHTML = filtered.map(v => recordCardHtml(v,false)).join("");
    bindRecordCardButtons($("#records-list"));
  }
  $("#search-input").addEventListener("input", renderRecords);
  $("#status-filter").addEventListener("change", renderRecords);
  $("#reset-filters-btn").addEventListener("click", () => {
    $("#search-input").value = "";
    $("#status-filter").value = "";
    renderRecords();
    toast("Filters reset", "success");
  });

  /* ---------- DETAIL MODAL ---------- */
  function openDetail(id){
    const v = visits.find(x => x.id === id);
    if(!v) return;
    currentDetailId = id;
    const meta = statusMeta[v.status];
    $("#detail-title").textContent = v.name + " — Visit #" + String(v.id).padStart(4,"0");
    $("#detail-body").innerHTML = `
      <span class="badge ${meta.badge}" style="margin-bottom:12px;"><span class="dot"></span>${meta.label}</span>
      <dl class="record-grid" style="grid-template-columns: 1fr 1fr; margin-top:12px;">
        <div><dt>Grade &amp; Section</dt><dd>${escapeHtml(v.grade)} • ${escapeHtml(v.section||"—")}</dd></div>
        <div><dt>Time in</dt><dd>${escapeHtml(v.time||"—")}</dd></div>
        <div><dt>Reason</dt><dd>${escapeHtml(v.reason === "Other" ? (v.reasonOther||"Other") : v.reason)}</dd></div>
        <div><dt>Temperature</dt><dd>${v.temp ? v.temp+"°C" : "Not taken"}</dd></div>
        <div><dt>Action taken</dt><dd>${escapeHtml(v.actionLabel)}</dd></div>
      </dl>
      <p style="margin-top:14px;"><strong>Notes</strong><br>${v.notes ? escapeHtml(v.notes) : '<span style="color:var(--ink-faint)">No additional notes.</span>'}</p>
    `;
    lastFocused = document.activeElement;
    $("#detail-overlay").classList.add("open");
    $("#detail-close").focus();
  }
  function closeDetail(){
    $("#detail-overlay").classList.remove("open");
    if(lastFocused) lastFocused.focus();
  }
  $("#detail-close").addEventListener("click", closeDetail);
  $("#detail-close-2").addEventListener("click", closeDetail);
  $("#detail-overlay").addEventListener("click", e => { if(e.target.id === "detail-overlay") closeDetail(); });
  $("#detail-delete").addEventListener("click", () => { closeDetail(); askDelete(currentDetailId); });

  /* ---------- DELETE CONFIRM ---------- */
  function askDelete(id){
    const v = visits.find(x => x.id === id);
    if(!v) return;
    pendingDeleteId = id;
    $("#confirm-name").textContent = v.name;
    lastFocused = document.activeElement;
    $("#confirm-overlay").classList.add("open");
    $("#confirm-cancel").focus();
  }
  function closeConfirm(){
    $("#confirm-overlay").classList.remove("open");
    if(lastFocused) lastFocused.focus();
  }
  $("#confirm-cancel").addEventListener("click", closeConfirm);
  $("#confirm-overlay").addEventListener("click", e => { if(e.target.id === "confirm-overlay") closeConfirm(); });
  $("#confirm-delete").addEventListener("click", () => {
    const idx = visits.findIndex(x => x.id === pendingDeleteId);
    if(idx > -1){
      lastDeleted = {record: visits[idx], index: idx};
      const name = visits[idx].name;
      visits.splice(idx,1);
      closeConfirm();
      renderRecords(); renderDashboard();
      toast(`Record deleted for ${name}.`, "danger", {
        undo: () => {
          visits.splice(lastDeleted.index, 0, lastDeleted.record);
          renderRecords(); renderDashboard();
          toast("Deletion undone.", "success");
        }
      });
    }
  });

  /* Escape key closes any open overlay */
  document.addEventListener("keydown", e => {
    if(e.key === "Escape"){
      if($("#detail-overlay").classList.contains("open")) closeDetail();
      if($("#confirm-overlay").classList.contains("open")) closeConfirm();
    }
  });

  /* ---------- NEW VISIT FORM ---------- */
  const form = $("#visit-form");
  $("#f-time").value = new Date().toTimeString().slice(0,5);

  $("#f-reason").addEventListener("change", () => {
    $("#field-reason-other").style.display = $("#f-reason").value === "Other" ? "flex" : "none";
  });

  function setFieldError(fieldId, hasError){
    const field = $("#"+fieldId);
    field.classList.toggle("error", hasError);
  }

  function validateForm(){
    let firstInvalid = null;
    const checks = [
      ["field-name", $("#f-name").value.trim() !== ""],
      ["field-grade", $("#f-grade").value !== ""],
      ["field-reason", $("#f-reason").value !== ""],
      ["field-action", $("#f-action").value !== ""]
    ];
    let valid = true;
    checks.forEach(([id, ok]) => {
      setFieldError(id, !ok);
      if(!ok){ valid = false; if(!firstInvalid) firstInvalid = id; }
    });
    if(firstInvalid){
      const el = $("#"+firstInvalid).querySelector("input, select");
      if(el) el.focus();
    }
    return valid;
  }

  form.addEventListener("submit", e => {
    e.preventDefault();
    if(!validateForm()){
      toast("Please complete the required fields.", "danger");
      return;
    }
    const actionSelect = $("#f-action");
    const actionLabel = actionSelect.options[actionSelect.selectedIndex].text;
    const statusMap = {clinic:"clinic", home:"home", class:"class", referred:"referred"};
    const v = {
      id: seq++,
      name: $("#f-name").value.trim(),
      grade: $("#f-grade").value,
      section: $("#f-section").value.trim(),
      time: $("#f-time").value || new Date().toTimeString().slice(0,5),
      reason: $("#f-reason").value,
      reasonOther: $("#f-reason-other").value.trim(),
      temp: $("#f-temp").value,
      action: statusMap[actionSelect.value] || "clinic",
      actionLabel: actionLabel,
      notes: $("#f-notes").value.trim(),
      status: statusMap[actionSelect.value] || "clinic"
    };
    visits.push(v);
    form.reset();
    $("#f-time").value = new Date().toTimeString().slice(0,5);
    $("#field-reason-other").style.display = "none";
    checks_clear();
    toast(`Visit logged for ${v.name}.`, "success");
    renderDashboard();
    goto("records");
  });

  function checks_clear(){
    ["field-name","field-grade","field-reason","field-action"].forEach(id => setFieldError(id, false));
  }

  $("#clear-form-btn").addEventListener("click", () => {
    const dirty = $$("#visit-form input, #visit-form select, #visit-form textarea").some(el => el.type !== "time" && el.value.trim() !== "");
    if(dirty && !confirm("Clear all entered information for this visit form?")) return;
    form.reset();
    $("#f-time").value = new Date().toTimeString().slice(0,5);
    $("#field-reason-other").style.display = "none";
    checks_clear();
    toast("Form cleared.", "success");
  });

  /* ---------- INVENTORY ---------- */
  function renderInventory(){
    const q = $("#inv-search").value.trim().toLowerCase();
    const items = inventory.filter(i => !q || i.name.toLowerCase().includes(q)).sort((a,b)=> a.name.localeCompare(b.name));
    if(!items.length){
      $("#inv-list").innerHTML = `<div class="empty-state">${icon.empty}<p>No inventory items match your search.</p></div>`;
      return;
    }
    $("#inv-list").innerHTML = items.map(i => {
      const low = i.qty <= i.threshold;
      return `
      <div class="inv-row ${low ? 'low':''}" data-id="${i.id}">
        <div class="inv-icon">${icon.box}</div>
        <div>
          <div class="inv-name">${escapeHtml(i.name)} ${low ? `<span class="badge badge-referred" style="margin-left:6px;"><span class="dot"></span>Low stock</span>` : ""}</div>
          <div class="inv-sub">Reorder at ${i.threshold} ${escapeHtml(i.unit)}</div>
        </div>
        <div class="inv-qty">
          <div class="stepper">
            <button type="button" data-act="dec" data-id="${i.id}" aria-label="Decrease ${escapeHtml(i.name)} quantity" ${i.qty<=0?'disabled':''}>−</button>
            <span class="qty-value">${i.qty} ${escapeHtml(i.unit)}</span>
            <button type="button" data-act="inc" data-id="${i.id}" aria-label="Increase ${escapeHtml(i.name)} quantity">+</button>
          </div>
        </div>
      </div>`;
    }).join("");

    $$('[data-act="inc"]', $("#inv-list")).forEach(b => b.addEventListener("click", () => adjustQty(Number(b.dataset.id), 1)));
    $$('[data-act="dec"]', $("#inv-list")).forEach(b => b.addEventListener("click", () => adjustQty(Number(b.dataset.id), -1)));
  }

  function adjustQty(id, delta){
    const item = inventory.find(i => i.id === id);
    if(!item) return;
    const wasLow = item.qty <= item.threshold;
    item.qty = Math.max(0, item.qty + delta);
    renderInventory();
    const isLow = item.qty <= item.threshold;
    if(isLow && !wasLow){
      toast(`${item.name} is now at or below its reorder threshold.`, "danger");
    }
    renderDashboard();
  }

  $("#inv-search").addEventListener("input", renderInventory);

  $("#add-item-btn").addEventListener("click", () => {
    const panel = $("#add-item-panel");
    const opening = panel.style.display === "none";
    panel.style.display = opening ? "block" : "none";
    if(opening) $("#i-name").focus();
  });
  $("#cancel-item-btn").addEventListener("click", () => {
    $("#add-item-panel").style.display = "none";
    $("#i-name").value = ""; $("#i-qty").value = 10; $("#i-threshold").value = 5; $("#i-unit").value = "pcs";
    setFieldError("field-item-name", false);
  });
  $("#save-item-btn").addEventListener("click", () => {
    const name = $("#i-name").value.trim();
    if(!name){ setFieldError("field-item-name", true); $("#i-name").focus(); toast("Please enter an item name.", "danger"); return; }
    setFieldError("field-item-name", false);
    inventory.push({
      id: invSeq++,
      name,
      qty: Math.max(0, Number($("#i-qty").value) || 0),
      threshold: Math.max(0, Number($("#i-threshold").value) || 0),
      unit: $("#i-unit").value.trim() || "pcs"
    });
    $("#add-item-panel").style.display = "none";
    $("#i-name").value = ""; $("#i-qty").value = 10; $("#i-threshold").value = 5; $("#i-unit").value = "pcs";
    renderInventory();
    renderDashboard();
    toast(`${name} added to inventory.`, "success");
  });

  /* ---------- LOGIN / AUTH ---------- */
  const DEMO_USER = "nurse.maghanoy";
  const DEMO_PASS = "clinic123";
  const roleLabels = { nurse: "School Nurse", staff: "Clinic Staff", admin: "Clinic Administrator" };

  function initials(name){
    return name.split(/[.\s]+/).filter(Boolean).slice(0,2).map(s => s[0].toUpperCase()).join("") || "U";
  }

  function setLoginFieldError(fieldId, hasError){
    const field = $("#"+fieldId);
    if(field) field.classList.toggle("error", hasError);
  }

  function showLoginAlert(message){
    $("#login-alert-text").textContent = message;
    $("#login-alert").style.display = "flex";
  }
  function hideLoginAlert(){
    $("#login-alert").style.display = "none";
  }

  $("#password-toggle").addEventListener("click", () => {
    const input = $("#l-password");
    const showing = input.type === "text";
    input.type = showing ? "password" : "text";
    $("#password-toggle").setAttribute("aria-pressed", (!showing).toString());
    $("#password-toggle").setAttribute("aria-label", showing ? "Show password" : "Hide password");
  });

  $("#login-form").addEventListener("submit", e => {
    e.preventDefault();
    hideLoginAlert();
    const username = $("#l-username").value.trim();
    const password = $("#l-password").value;
    const role = $("#l-role").value;

    const missingUser = username === "";
    const missingPass = password === "";
    setLoginFieldError("field-username", missingUser);
    setLoginFieldError("field-password", missingPass);
    if(missingUser || missingPass){
      showLoginAlert("Please enter both a username and password.");
      (missingUser ? $("#l-username") : $("#l-password")).focus();
      return;
    }

    if(username.toLowerCase() !== DEMO_USER || password !== DEMO_PASS){
      showLoginAlert("Incorrect username or password. Try the demo credentials shown below.");
      setLoginFieldError("field-username", true);
      setLoginFieldError("field-password", true);
      $("#l-password").value = "";
      $("#l-password").focus();
      return;
    }

    signIn(username, role);
  });

  function signIn(username, role){
    const displayName = username.split(".").map(s => s.charAt(0).toUpperCase()+s.slice(1)).join(" ");
    $("#user-name").textContent = displayName;
    $("#user-role").textContent = roleLabels[role] || "Staff";
    $("#user-avatar").textContent = initials(displayName);

    $("#login-screen").style.display = "none";
    $("#app-root").hidden = false;
    toast(`Welcome back, ${displayName}.`, "success");
    goto("dashboard");
  }

  $("#logout-btn").addEventListener("click", () => {
    $("#app-root").hidden = true;
    $("#login-screen").style.display = "flex";
    $("#login-form").reset();
    setLoginFieldError("field-username", false);
    setLoginFieldError("field-password", false);
    hideLoginAlert();
    $("#l-password").type = "password";
    $("#password-toggle").setAttribute("aria-pressed", "false");
    $("#password-toggle").setAttribute("aria-label", "Show password");
    toast("You have been logged out.", "success");
    $("#l-username").focus();
  });

  /* ---------- INIT ---------- */
  renderDashboard();
  renderRecords();
  renderInventory();
  $("#l-username").focus();
})();