(function () {
  "use strict";
  if (window.__A_CEIL_PROJECT_CRM_V2) return;
  window.__A_CEIL_PROJECT_CRM_V2 = true;

  var SOURCES = [["", "Не вказано"], ["site", "Сайт"], ["instagram", "Instagram"], ["recommendation", "Рекомендація"], ["call", "Дзвінок"], ["other", "Інше"]];
  var STATUSES = [["new", "Нове КП"], ["in_progress", "В роботі"], ["won", "Договір підписано"], ["lost", "Відмова"]];
  var STORE = "A_CEIL_project_crm_v2";
  var REPORT_CACHE = Object.create(null);
  var reportRequest = 0;
  var refreshFlight=null,refreshAt=0,refreshUser=null,refreshClient=null;

  function client() { try { return (typeof _sb !== "undefined" && _sb) || window._sb || null; } catch (_) { return window._sb || null; } }
  function signedUser() { try { return (typeof _sbUser !== "undefined" && _sbUser) || window._sbUser || null; } catch (_) { return window._sbUser || null; } }
  function list() { try { return typeof getProjects === "function" ? getProjects() || [] : []; } catch (_) { return []; } }
  function saveList(items) { try { if (typeof setProjects === "function") setProjects(items); } catch(_){window.__diagSilent&&window.__diagSilent(_)} }
  function uuid(value) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value || "")); }
  function clean(value) { return String(value == null ? "" : value).trim(); }
  function fingerprint(p) { return [clean(p && p.name).toLowerCase(), clean(p && p.addr).toLowerCase(), clean(p && p.phone).replace(/\D/g, "")].join("|"); }
  function activeRefs(ref) {
    var current = null, object = null;
    try { current = typeof _currentProjectId !== "undefined" ? _currentProjectId : window._currentProjectId; } catch (_) { current = window._currentProjectId; }
    try { object = typeof _activeObjectId !== "undefined" ? _activeObjectId : window._activeObjectId; } catch (_) { object = window._activeObjectId; }
    return [ref, current, object].filter(function (x) { return x != null && x !== ""; }).map(String);
  }
  function projectBy(ref) {
    var explicit = ref != null && ref !== "";
    var refs = explicit ? [String(ref)] : activeRefs();
    var items = list();
    // An explicit target must never fall back to the last opened project.
    for (var i = 0; i < refs.length; i++) {
      var found = items.find(function (p) { return [p.id, p._dbId, p._localId].some(function (id) { return id != null && String(id) === refs[i]; }); });
      if (found) return found;
    }
    return null;
  }
  function readStore() { try { var x = JSON.parse(localStorage.getItem(STORE) || "{}"); return x && typeof x === "object" ? x : {}; } catch (_) { return {}; } }
  function writeStore(data) { try { localStorage.setItem(STORE, JSON.stringify(data || {})); } catch(_){window.__diagSilent&&window.__diagSilent(_)} }
  function recordKey(p) { return clean(p && (p._dbId || p.id)) || fingerprint(p); }
  function remember(p, values) {
    if (!p) return;
    Object.assign(p, values || {});
    var data = readStore(), key = recordKey(p), fp = fingerprint(p);
    data[key] = Object.assign({}, data[key] || {}, values || {}, { fingerprint: fp, updatedAt: Date.now() });
    writeStore(data); saveList(list());
  }
  function restoreLocal() {
    var data = readStore(), items = list(), changed = false;
    var byFingerprint=new Map();Object.keys(data).forEach(function(k){var row=data[k];if(row&&row.fingerprint&&!byFingerprint.has(row.fingerprint))byFingerprint.set(row.fingerprint,row)});
    items.forEach(function (p) {
      var row = data[recordKey(p)] || byFingerprint.get(fingerprint(p));
      if (row) { ["order_source", "deal_status", "report_token", "report_published_at", "report_expires_at", "report_view_count", "calcLinks"].forEach(function (k) { if (row[k] !== undefined&&JSON.stringify(p[k])!==JSON.stringify(row[k])) {p[k] = row[k];changed=true;} }); }
    });
    if (changed) saveList(items);
  }

  function hasActiveReport(p) {
    if (!p) return false;
    var cached = REPORT_CACHE[String(p._dbId || p.id || "")];
    // An explicit null means access was revoked; do not revive a cached token.
    var source = p.report_token !== undefined ? p : cached;
    if (!source || !source.report_token) return false;
    if (!source.report_expires_at) return true;
    var expires = new Date(source.report_expires_at).getTime();
    return !isFinite(expires) || expires > Date.now();
  }
  // Distinct estimate calculations that still have an open client link.
  function activeCalculationCount(p) {
    var seen = {}, count = 0;
    (p && Array.isArray(p.calcLinks) ? p.calcLinks : []).forEach(function (l) {
      if (!l || l.kind !== "estimate" || l.revokedAt) return;
      var exp = l.expiresAt ? new Date(l.expiresAt).getTime() : NaN;
      if (isFinite(exp) && exp <= Date.now()) return;
      var key = String(l.variantId == null ? "main" : l.variantId);
      if (!seen[key]) { seen[key] = true; count++; }
    });
    return count;
  }
  function decorateReportBadges() {
    try {
      var items = list(),byId=new Map();items.forEach(function(p){[p.id,p._dbId,p._localId].forEach(function(id){if(id!=null)byId.set(String(id),p)})});
      document.querySelectorAll("#projectsList .rp-project-card").forEach(function (card) {
        var action = card.querySelector('[onclick*="editProject"]'), attr = action && action.getAttribute("onclick") || "";
        var match = attr.match(/editProject\(['\"]([^'\"]+)['\"]\)/), id = match && match[1];
        var p = id && byId.get(String(id));
        var head = card.querySelector(".rp-project-head"), old = card.querySelector(".aceil-report-active-badge"), oldViews = card.querySelector(".aceil-report-view-count");
        if (!head || !(hasActiveReport(p) || activeCalculationCount(p))) { if (old) old.remove(); if (oldViews) oldViews.remove(); return; }
        var rawCount = Number(p && p.report_view_count), hasCount = Number.isFinite(rawCount) && rawCount >= 0;
        var metrics = card.querySelector(".rp-project-metrics");
        if (metrics) {
          var viewCount = hasCount ? Math.floor(rawCount) : 0;
          var lastTwo = viewCount % 100, last = viewCount % 10;
          var word = lastTwo >= 11 && lastTwo <= 14 ? "переглядів" : last === 1 ? "перегляд" : last >= 2 && last <= 4 ? "перегляди" : "переглядів";
          var viewBadge = oldViews || document.createElement("span");
          viewBadge.className = "aceil-report-view-count";
          viewBadge.textContent = "👁 " + viewCount;
          viewBadge.title = viewCount + " " + word + " звіту";
          viewBadge.setAttribute("aria-label", viewBadge.title);
          viewBadge.style.cssText = "display:inline-flex;align-items:center;gap:4px;background:#f8fafc;color:#64748b;border:1px solid #e2e8f0;border-radius:9px;padding:4px 8px;font-size:12px;font-weight:850;white-space:nowrap";
          if (!oldViews) metrics.appendChild(viewBadge);
        } else if (oldViews) oldViews.remove();
        var calcCount = activeCalculationCount(p);
        var badgeText = calcCount >= 2 ? "🔗 " + calcCount + " ПРОРАХУНКИ" : "🔗 ЗВІТ";
        var badgeTitle = calcCount >= 2 ? "Клієнт має " + calcCount + " різні прорахунки, у кожного своє посилання" : "Для цього проєкту відкрите активне посилання на звіт";
        if (old) { old.textContent = badgeText; old.title = badgeTitle; return; }
        var badge = document.createElement("span");
        badge.className = "aceil-report-active-badge";
        badge.textContent = badgeText;
        badge.title = badgeTitle;
        badge.style.cssText = "display:inline-flex;align-items:center;flex:0 0 auto;white-space:nowrap;padding:5px 8px;border-radius:9px;background:linear-gradient(135deg,#dc2626,#f97316);color:#fff;font-size:10px;font-weight:950;letter-spacing:.03em;box-shadow:0 4px 11px rgba(220,38,38,.34);border:1px solid rgba(255,255,255,.75)";
        var title = head.querySelector(".rp-project-title");
        head.insertBefore(badge, title && title.nextSibling || head.firstChild);
      });
    } catch(_){window.__diagSilent&&window.__diagSilent(_)}
  }

  async function loadViewCounts(c, items, data) {
    if (!c || typeof c.rpc !== "function") return;
    var owner=signedUser();
    var result = await c.rpc("aceil_get_report_view_counts");
    if(client()!==c||!owner||!signedUser()||signedUser().id!==owner.id)return;
    if (result.error || !result.data || typeof result.data !== "object") return;
    var changed=false;
    Object.keys(result.data).forEach(function (projectId) {
      var count = Number(result.data[projectId]);
      if (!Number.isFinite(count) || count < 0) return;
      var cached = REPORT_CACHE[String(projectId)] || null;
      var p = items.find(function (x) {
        if (String(x._dbId || x.id) === String(projectId)) return true;
        return cached && cached.report_token && x.report_token && String(x.report_token) === String(cached.report_token);
      });
      if (!p) return;
      if(p.report_view_count!==Math.floor(count))changed=true;
      p.report_view_count = Math.floor(count);
      REPORT_CACHE[String(projectId)] = Object.assign({}, REPORT_CACHE[String(projectId)] || {}, { report_view_count: p.report_view_count });
      var key = recordKey(p);
      data[key] = Object.assign({}, data[key] || {}, { report_view_count: p.report_view_count, fingerprint: fingerprint(p), updatedAt: Date.now() });
    });
    return changed;
  }
  function installReportBadges() {
    var old = window.renderProjects || (typeof renderProjects === "function" ? renderProjects : null);
    if (typeof old !== "function" || old.__reportBadgesV1) return;
    var next = function () { var result = old.apply(this, arguments); setTimeout(decorateReportBadges, 0); return result; };
    next.__reportBadgesV1 = true;
    window.renderProjects = next;
    try { renderProjects = next; } catch(_){window.__diagSilent&&window.__diagSilent(_)}
    window.addEventListener("aceil:report-link-change", function () {
      refresh().catch(function () { setTimeout(decorateReportBadges, 0); });
    });
  }

  function options(values) { return values.map(function (x) { return '<option value="' + x[0] + '">' + x[1] + '</option>'; }).join(""); }
  function fieldBlock(prefix) {
    var wrap = document.createElement("div"); wrap.id = prefix + "CrmFields"; wrap.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0 0 16px";
    wrap.innerHTML = '<div><label style="font-size:11px;font-weight:800;color:#94a3b8;letter-spacing:.06em">ДЖЕРЕЛО ЗАМОВЛЕННЯ</label><select id="' + prefix + 'OrderSource" style="width:100%;box-sizing:border-box;padding:12px 10px;border-radius:12px;border:1.5px solid #e2e8f0;background:#fff;font-size:14px;margin-top:6px">' + options(SOURCES) + '</select></div><div><label style="font-size:11px;font-weight:800;color:#94a3b8;letter-spacing:.06em">СТАТУС УГОДИ</label><select id="' + prefix + 'DealStatus" style="width:100%;box-sizing:border-box;padding:12px 8px;border-radius:12px;border:1.5px solid #e2e8f0;background:#fff;font-size:14px;margin-top:6px">' + options(STATUSES) + '</select></div>';
    return wrap;
  }
  function installFields(modalId, commentId, prefix) {
    var modal = document.getElementById(modalId), comment = document.getElementById(commentId);
    if (!modal || !comment || document.getElementById(prefix + "CrmFields")) return;
    comment.insertAdjacentElement("afterend", fieldBlock(prefix));
  }
  function installReportBox() {
    var modal = document.getElementById("editProjectModal"), fields = document.getElementById("editCrmFields");
    if (!modal || !fields || document.getElementById("editReportAccess")) return;
    var box = document.createElement("div"); box.id = "editReportAccess"; box.style.cssText = "margin:-4px 0 16px;padding:12px;border-radius:14px;background:#f8fafc;border:1px solid #e2e8f0";
    box.innerHTML = '<div id="editReportState" style="font-size:13px;font-weight:800;color:#64748b">🔗 Посилання на КП не створено</div><div style="display:flex;gap:8px;margin-top:9px"><button type="button" id="editReportOpen" style="display:none;flex:1;padding:10px;border:0;border-radius:10px;background:#dbeafe;color:#1d4ed8;font-weight:800">Відкрити</button><button type="button" id="editReportRevoke" style="display:none;flex:1;padding:10px;border:0;border-radius:10px;background:#fee2e2;color:#b91c1c;font-weight:800">Закрити доступ</button></div>';
    fields.insertAdjacentElement("afterend", box);
    document.getElementById("editReportOpen").onclick = function () { var box = document.getElementById("editReportAccess"); if (box && box.dataset.url) window.open(box.dataset.url, "_blank", "noopener"); };
    document.getElementById("editReportRevoke").onclick = async function () {
      if (!confirm("Закрити доступ до опублікованого КП?")) return;
      this.disabled = true;
      try { await window.A_CEIL_ReportLinks.revoke(document.getElementById("editProjId").value); await updateReportBox(); if (typeof showToast === "function") showToast("🔒 Доступ до КП закрито"); }
      catch (e) { if (typeof showToast === "function") showToast("Не вдалося закрити доступ: " + (e.message || e)); }
      finally { this.disabled = false; }
    };
  }
  async function updateReportBox() {
    var state = document.getElementById("editReportState"), open = document.getElementById("editReportOpen"), revoke = document.getElementById("editReportRevoke"), box = document.getElementById("editReportAccess");
    if (!state || !open || !revoke || !box) return;
    var request = ++reportRequest;
    state.textContent = "⏳ Перевіряємо посилання на КП…"; open.style.display = "none"; revoke.style.display = "none"; box.dataset.url = "";
    var ref = document.getElementById("editProjId").value, p = projectBy(ref), db = p && (p._dbId || p.id), row = null, c = client();
    if (c && uuid(db)) {
      var result;
      try { result = await c.from("projects").select("id,report_token,report_published_at,report_expires_at").eq("id", db).single(); }
      catch (error) {
        if (request === reportRequest && document.getElementById("editProjId").value === ref) state.textContent = "⚠️ Не вдалося перевірити посилання: " + (error.message || error);
        return;
      }
      if (request !== reportRequest || document.getElementById("editProjId").value !== ref) return;
      if (result.error) { state.textContent = "⚠️ Не вдалося перевірити посилання: " + (result.error.message || "помилка Supabase"); return; }
      row = result.data || null;
      if (p && row) remember(p, row);
    } else if (p) row = p;
    if (!row || !row.report_token) { state.textContent = "🔗 Посилання на КП не створено"; return; }
    var expires = row.report_expires_at ? new Date(row.report_expires_at) : null;
    if (expires && expires.getTime() <= Date.now()) { state.textContent = "⌛ Термін дії КП закінчився"; revoke.style.display = "block"; return; }
    box.dataset.url = "https://a-ceil.pp.ua/r/" + row.report_token;
    state.textContent = "🔗 КП активне до " + (expires && !isNaN(expires.getTime()) ? expires.toLocaleDateString("uk-UA") : "без вказаної дати");
    open.style.display = "block"; revoke.style.display = "block";
  }
  function values(prefix) { return { order_source: clean(document.getElementById(prefix + "OrderSource") && document.getElementById(prefix + "OrderSource").value), deal_status: clean(document.getElementById(prefix + "DealStatus") && document.getElementById(prefix + "DealStatus").value) || "new" }; }
  function fill(prefix, p) {
    var source = document.getElementById(prefix + "OrderSource"), status = document.getElementById(prefix + "DealStatus");
    if (source) source.value = clean(p && p.order_source); if (status) status.value = clean(p && p.deal_status) || "new";
  }
  async function push(p) {
    var db = p && (p._dbId || p.id), c = client(); if (!c || !uuid(db)) return;
    var result = await c.from("projects").update({ order_source: clean(p.order_source) || null, deal_status: clean(p.deal_status) || "new" }).eq("id", db);
    if (result.error) throw result.error;
  }
  async function refreshBody() {
    var c = client(), currentUser = signedUser(); if (!c || !currentUser || !currentUser.id) return;
    var result = await c.from("projects").select("id,order_source,deal_status,report_token,report_published_at,report_expires_at").eq("user_id", currentUser.id);
    if(client()!==c||!signedUser()||signedUser().id!==currentUser.id)return;
    if (result.error) return;
    var items = list(), data = readStore(), changed = false;
    (result.data || []).forEach(function (row) {
      REPORT_CACHE[String(row.id)] = row;
      var p = items.find(function (x) { return String(x._dbId || x.id) === String(row.id); });
      if (!p) return;
      if (Object.keys(row).some(function(k){return p[k]!==row[k]})) { Object.assign(p, row); changed = true; }
      var key = recordKey(p); data[key] = Object.assign({}, data[key] || {}, row, { fingerprint: fingerprint(p), updatedAt: Date.now() });
    });
    changed=(await loadViewCounts(c, items, data))||changed;
    if(client()!==c||!signedUser()||signedUser().id!==currentUser.id)return;
    if (changed) { writeStore(data); saveList(items); try { if (typeof renderProjects === "function") renderProjects(); } catch(_){window.__diagSilent&&window.__diagSilent(_)} }
    setTimeout(decorateReportBadges, 0);return true;
  }
  function refresh(soft){
    var c=client(),u=signedUser(),uid=u&&u.id;if(!c||!uid)return Promise.resolve();
    if(refreshFlight&&refreshFlight.client===c&&refreshFlight.uid===uid)return refreshFlight.promise;
    if(soft&&refreshClient===c&&refreshUser===uid&&Date.now()-refreshAt<15000)return Promise.resolve();
    var request={client:c,uid:uid};refreshFlight=request;
    request.promise=refreshBody().then(function(ok){if(ok&&client()===c&&signedUser()&&signedUser().id===uid){refreshAt=Date.now();refreshClient=c;refreshUser=uid;}}).finally(function(){if(refreshFlight===request)refreshFlight=null;});
    return request.promise;
  }
  function afterSave(prefix, ref) {
    setTimeout(function () { var p = projectBy(ref), v = values(prefix); if (!p) return; remember(p, v); push(p).catch(function () {}); }, 100);
  }
  function wrap(name, before, after) {
    var old = window[name]; if (typeof old !== "function" || old.__crmV2) return;
    var next = function () { var ctx = before ? before.apply(this, arguments) : null, result = old.apply(this, arguments); if(name==="saveProject"&&ctx)ctx.savedRef=ctx.refs[0]||activeRefs()[0]||null; return Promise.resolve(result).then(function (value) { if (after) after(ctx, value); return value; }); };
    next.__crmV2 = true; window[name] = next; try { if (name === "saveProject") saveProject = next; else if (name === "saveEditProject") saveEditProject = next; else if (name === "createObject") createObject = next; else if (name === "loadProjectsFromCloud") loadProjectsFromCloud = next; } catch(_){window.__diagSilent&&window.__diagSilent(_)}
  }
  function install() {
    installFields("saveProjectModal", "projComment", "proj"); installFields("editProjectModal", "editProjComment", "edit"); installFields("newObjectModal", "newObjComment", "newObj"); installReportBox(); installReportBadges(); restoreLocal();
    var oldEdit = window.editProject;
    if (typeof oldEdit === "function" && !oldEdit.__crmV2) {
      window.editProject = function (id) {
        var result = oldEdit.apply(this, arguments), request = ++reportRequest;
        setTimeout(function () {
          if (request !== reportRequest || String(document.getElementById("editProjId").value) !== String(id)) return;
          fill("edit", projectBy(id));
          updateReportBox().catch(function (error) { window.__diagSilent && window.__diagSilent(error); });
        }, 20);
        return result;
      };
      window.editProject.__crmV2 = true;
      try { editProject = window.editProject; } catch(_){window.__diagSilent&&window.__diagSilent(_)}
    }
    var oldOpen = window.openSaveProjectModal; if (typeof oldOpen === "function" && !oldOpen.__crmV2) { window.openSaveProjectModal = function () { var r = oldOpen.apply(this, arguments); setTimeout(function () { fill("proj", projectBy()); }, 20); return r; }; window.openSaveProjectModal.__crmV2 = true; try { openSaveProjectModal = window.openSaveProjectModal; } catch(_){window.__diagSilent&&window.__diagSilent(_)} }
    var oldNew = window.openNewObjectModal; if (typeof oldNew === "function" && !oldNew.__crmV2) { window.openNewObjectModal = function () { var r = oldNew.apply(this, arguments); setTimeout(function () { fill("newObj", null); }, 20); return r; }; window.openNewObjectModal.__crmV2 = true; try { openNewObjectModal = window.openNewObjectModal; } catch(_){window.__diagSilent&&window.__diagSilent(_)} }
    var oldProjects = window.openProjectsModal; if (typeof oldProjects === "function" && !oldProjects.__reportBadgesV2) {
      window.openProjectsModal = function () {
        var result = oldProjects.apply(this, arguments);
        setTimeout(decorateReportBadges, 0);
        setTimeout(function(){refresh(true).catch(function () {})},0);
        return result;
      };
      window.openProjectsModal.__reportBadgesV2 = true;
      try { openProjectsModal = window.openProjectsModal; } catch(_){window.__diagSilent&&window.__diagSilent(_)}
    }
    wrap("saveProject", function () {
      var user=signedUser();
      return { refs: activeRefs(), values: values("proj"), owner: user&&user.id, client: client() };
    }, function (x, result) {
      var user=signedUser();
      if(result===false||(user&&user.id)!==x.owner||client()!==x.client)return;
      // Resolve the saved target, never the project opened during the request.
      var p = x.savedRef!=null?projectBy(x.savedRef):null;
      if (p) { remember(p, x.values); push(p).catch(function () {}); }
    });
    wrap("saveEditProject", function () { return { ref: document.getElementById("editProjId").value, values: values("edit") }; }, function (x) { var p = projectBy(x.ref); if (p) { remember(p, x.values); push(p).catch(function () {}); } });
    wrap("createObject", function () { return values("newObj"); }, function (v) { var p = projectBy(activeRefs()[0]); if (p) { remember(p, v); push(p).catch(function () {}); } });
    wrap("loadProjectsFromCloud", null, function () { restoreLocal(); refresh().catch(function () {}); });
    var oldSync = window._syncObjectToCloud;
    if (typeof oldSync === "function" && !oldSync.__crmV2) {
      window._syncObjectToCloud = async function (object) {
        var result = await oldSync.apply(this, arguments);
        var p = projectBy(object && (object._dbId || object.id)) || object;
        if (p) { remember(p, { order_source: clean(p.order_source), deal_status: clean(p.deal_status) || "new" }); await push(p).catch(function () {}); }
        return result;
      };
      window._syncObjectToCloud.__crmV2 = true;
      window._updateObjectInCloud = window._syncObjectToCloud;
      try { _syncObjectToCloud = window._syncObjectToCloud; _updateObjectInCloud = window._syncObjectToCloud; } catch(_){window.__diagSilent&&window.__diagSilent(_)}
    }
    refresh().catch(function () {});
  }
  window.A_CEIL_ProjectCRM = { refresh: refresh, noteReport: remember };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", install, { once: true }); else install();
})();
