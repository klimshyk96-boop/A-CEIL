/* Canonical pending-sync queue. Public names are retained for existing callers. */
const PENDING_KEY = "ceiling_pendingSync";
(function () {
  "use strict";
  const memory = new Map(), flights = new Map();
  let sequence = 0;
  let retryTimer = null, retryAttempt = 0;

  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function client() { return (typeof _sb !== "undefined" && _sb) || window._sb || null; }
  function user() { return (typeof _sbUser !== "undefined" && _sbUser) || window._sbUser || null; }
  function owner() {
    const storage = window.A_CEIL_UserStorage;
    return String(storage ? storage.getUserId() || "guest" : (user() && user().id) || "guest");
  }
  function repository() { return window.A·CEIL && window.A·CEIL.ProjectRepository; }
  function projects() { const r = repository(); return r ? r.list({clone: true}) : []; }
  function matches(project, id) {
    return project && id != null && [project.id, project._dbId, project._localId].some(v => v != null && String(v) === String(id));
  }
  function related(a, b) {
    const ids = p => [p && p.localId, p && p.dbId].filter(v => v != null).map(String);
    const other = ids(b);
    return ids(a).some(id => other.includes(id));
  }
  function revision() { return Date.now().toString(36) + ":" + (++sequence) + ":" + Math.random().toString(36).slice(2); }
  function compact(op) {
    const out = clone(op);
    if (out.type === "save" && out.payload) {
      // ProjectRepository owns the drawing; queue entries need only references.
      delete out.payload.thumb;
      delete out.payload.stateObj;
    }
    // Legacy entries get a stable identity, including across failed writes.
    if (!out._queueId) out._queueId = "legacy:" + JSON.stringify(out);
    return out;
  }
  function normalize(input) {
    const out = [];
    (Array.isArray(input) ? input : []).forEach(value => {
      if (!value || !value.type) return;
      const op = compact(value);
      const index = op.type === "save" ? out.findIndex(x => x.type === "save" && related(x.payload, op.payload)) : -1;
      if (index >= 0) {
        // A later local edit must NOT silently unblock a two-device conflict
        // or a cloud-deleted object. Keep the newer operation payload/ID but
        // retain the explicit human-resolution gate until it is cleared in
        // the recovery UI. A new edit is not permission to overwrite cloud.
        const blocked = out[index];
        if (blocked._manualConflictRequired) op._manualConflictRequired = true;
        if (blocked._manualRestoreRequired) op._manualRestoreRequired = true;
        if (op._manualConflictRequired || op._manualRestoreRequired) {
          if (!op._lastError && blocked._lastError) op._lastError = blocked._lastError;
          if (!op._lastFailedAt && blocked._lastFailedAt) op._lastFailedAt = blocked._lastFailedAt;
        }
        out[index] = op;
      } else out.push(op);
    });
    // Never discard unsynced projects just because the queue is long.
    return out;
  }
  function read() {
    const key = owner();
    if (memory.has(key)) return clone(memory.get(key));
    try { return normalize(JSON.parse(localStorage.getItem(PENDING_KEY) || "[]")); }
    catch (_) { return []; }
  }
  function write(input) {
    const key = owner(), queue = normalize(input);
    // RAM is authoritative after a quota failure, even when the queue is empty.
    memory.set(key, queue);
    try {
      const repair = window.A·CEIL && window.A·CEIL.StorageRepair;
      const raw = JSON.stringify(queue);
      if (repair) {
        if (!repair.retrySetItem(PENDING_KEY, raw)) return false;
      } else localStorage.setItem(PENDING_KEY, raw);
      memory.delete(key);
      return true;
    } catch (_) { return false; }
  }
  function activeProject(){
    const all=projects(),ids=[];
    try{if(typeof _activeObjectId!=="undefined"&&_activeObjectId!=null)ids.push(String(_activeObjectId));}catch(_){}
    try{if(typeof _currentProjectId!=="undefined"&&_currentProjectId!=null)ids.push(String(_currentProjectId));}catch(_){}
    return all.find(project=>ids.some(id=>matches(project,id)))||null;
  }
  function badge() {
    const queue = read(), n = queue.length, el = document.getElementById("cloudStatus");
    if (!el) return;
    if (n) {
      const blocked = read().find(op => op._manualRestoreRequired);
      if (blocked) {
        el.textContent = "⚠️ " + n + " очікує відновлення";
        el.title = "Проєкт відсутній у хмарі або доступ відкликано. Локальні зміни НЕ видалені. Відновіть проєкт із хмарного кошика вручну або зверніться до власника.";
        return;
      }
      const conflict = queue.find(op => op._manualConflictRequired);
      if (conflict) {
        el.textContent = "⚠️ " + n + " конфлікт змін";
        el.title = "Інший пристрій змінив цей проєкт. Локальна копія та черга збережені, хмарну версію не перезаписано. Потрібне ручне узгодження або створення окремої копії.";
        return;
      }
      el.textContent = "⏳ " + n + " не збережено";
      const stuck = read().find(x => (x._failures || 0) >= 3);
      el.title = stuck ? "Хмара не приймає зміну: " + (stuck._lastError || "помилка") + ". Дані збережені на пристрої, повтор триває." : "Є зміни, які збережені на пристрої та очікують хмару.";
      return;
    }
    const project=activeProject(),at=Number(project&&project._cloudSavedAt)||0;
    if(at){
      const time=new Date(at).toLocaleTimeString("uk-UA",{hour:"2-digit",minute:"2-digit"});
      el.textContent="☁️ у хмарі о "+time;
      el.title="Сервер підтвердив останнє збереження цього проєкту.";
    }else{
      el.textContent="📱 тільки на пристрої";
      el.title="Для цього проєкту ще немає підтвердженого хмарного збереження.";
    }
  }
  function add(value) {
    const op = compact(value), queue = read();
    if(op.type === "delete"){
      try{const root=window["A·CEIL"],safety=root&&root.ProjectSafety;if(safety&&typeof safety.confirmDeletion==="function")safety.confirmDeletion(op.payload);}catch(error){if(window.__diagSilent)window.__diagSilent(error,"project-trash-delete-bridge")}
    }
    op._queueId = revision();
    // A queued deletion supersedes saves that have not yet been sent.
    const next = op.type === "delete" ? queue.filter(x => x.type !== "save" || !related(x.payload, op.payload)) : queue;
    next.push(op);
    write(next); badge();
  }
  function remove(id) {
    write(read().filter(op => ![op.payload && op.payload.localId, op.payload && op.payload.dbId].some(v => v != null && String(v) === String(id))));
    badge();
  }
  function acknowledge(op) { write(read().filter(x => x._queueId !== op._queueId)); }
  function findLocal(payload) {
    const all = projects();
    return all.find(p => matches(p, payload.localId)) || all.find(p => matches(p, payload.dbId)) || null;
  }
  function payloadFor(local, fallback, uid) {
    let state;
    try { state = typeof local.state === "string" ? JSON.parse(local.state || "{}") : clone(local.state || {}); }
    catch (_) { state = {}; }
    const mode=window.A_CEIL_ProjectMode;
    const isMulti=mode&&typeof mode.isMulti==='function'?mode.isMulti(local):(local.multiRoom || local.projectType === "apartment" || state.multiRoom);
    if (isMulti) {
      const rooms = Array.isArray(local.rooms) ? clone(local.rooms) : state.rooms || [];
      const drawn = rooms.some(room => {
        let st = room.state || {};
        try { if (typeof st === "string") st = JSON.parse(st); } catch (_) { st = {}; }
        return st.closed || st.circleMode || [st.pts, st.realPts, st.wallMarks, st.lightMarks].some(value => Array.isArray(value) && value.length);
      });
      if (!drawn) { const empty = new Error("Порожній об'єкт не замінює хмарний проєкт"); empty.aceilEmptyObject = true; throw empty; }
      state = {schemaVersion: state.schemaVersion || 3, projectType: "apartment", multiRoom: true, rooms};
    } else if(mode&&typeof mode.cleanSingleState==='function') state=mode.cleanSingleState(local);
    // Copy/recovery lineage is a property of the PROJECT, not the last canvas
    // snapshot. A single-room autosave rewrites state from ceiling_v18, which
    // does not contain this metadata. Rehydrate it for both project modes
    // before every cloud write, otherwise alternative quotes become orphaned
    // from their original after the next login.
    if(local._comparisonSourceId)state.comparisonSourceId=String(local._comparisonSourceId);
    if(local._recoverySourceId)state.recoverySourceId=String(local._recoverySourceId);
    if(local.archivedAt)state.archivedAt=local.archivedAt;else delete state.archivedAt;
    const value = field => local[field] == null ? fallback[field] || "" : local[field];
    return {user_id: uid, name: value("name"), addr: value("addr"), phone: value("phone"), comment: value("comment"),
      area: value("area"), per: value("per"), in_corners: value("inC"), out_corners: value("outC"), thumb: local.thumb || "", state};
  }
  function signature(local, payload, uid) {
    return JSON.stringify([payloadFor(local, payload, uid), local.rooms || null, local._localUpdatedAt || null]);
  }
  function sameSession(session) {
    const current = user();
    return owner() === session.owner && current && String(current.id) === session.uid && client() === session.client;
  }
  function errorMessage(error) {
    return String(error && (error.message || error.error_description || error.details || error.hint) || error || "");
  }
  function isAuthError(error) {
    const status = Number(error && (error.status || error.statusCode) || 0);
    return status === 401 || /jwt|token|session|not authenticated|auth session missing/i.test(errorMessage(error));
  }
  function isTransientError(error) {
    const rawStatus = error && (error.status ?? error.statusCode);
    const status = rawStatus == null || rawStatus === "" ? null : Number(rawStatus);
    return !navigator.onLine || status === 0 || status === 408 || status === 425 || status === 429 || (status != null && status >= 500) ||
      /load failed|failed to fetch|networkerror|network request failed|timeout|timed out|таймаут/i.test(errorMessage(error));
  }
  function isMissingRowError(error) {
    const code = String(error && error.code || "");
    const message = errorMessage(error);
    return code === "PGRST116" || /0 rows|no rows|result contains 0 rows|cannot coerce.*single json object/i.test(message);
  }
  function requestTimeoutMs() {
    const configured = Number(window.__A_CEIL_SYNC_TIMEOUT_MS);
    return Number.isFinite(configured) && configured >= 10 ? configured : 12000;
  }
  function runQuery(query, label) {
    const timeoutMs = requestTimeoutMs();
    let controller = null, timer = null, request = query;
    try {
      if (typeof AbortController === "function" && request && typeof request.abortSignal === "function") {
        controller = new AbortController();
        request = request.abortSignal(controller.signal);
      }
    } catch (_) { controller = null; request = query; }
    return new Promise((resolve, reject) => {
      timer = setTimeout(() => {
        try { if (controller) controller.abort(); } catch (_) {}
        const error = new Error((label || "Хмарний запит") + ": таймаут");
        error.aceilTimeout = true;
        reject(error);
      }, timeoutMs);
      Promise.resolve(request).then(resolve, reject).finally(() => clearTimeout(timer));
    });
  }
  function wait(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
  async function refreshAuth(session) {
    try {
      if (!sameSession(session) || !session.client.auth || typeof session.client.auth.refreshSession !== "function") return false;
      const result = await session.client.auth.refreshSession();
      return !!(result && !result.error && result.data && result.data.session);
    } catch (_) { return false; }
  }
  function roomSync() { return window.A·CEIL && window.A·CEIL.roomSync; }
  function revisionOf(project) {
    const raw = project && project._cloudRevision;
    if (raw == null || !/^[1-9][0-9]*$/.test(String(raw))) return null;
    return String(raw);
  }
  function concurrentEdit(message) {
    const error = new Error(message || "Проєкт змінено на іншому пристрої. Локальна копія збережена; хмарну не перезаписано.");
    error.aceilConcurrentEdit = true;
    return error;
  }
  function stateRooms(raw) {
    try { const st = typeof raw === "string" ? JSON.parse(raw || "{}") : (raw || {}); return Array.isArray(st.rooms) ? st.rooms : null; }
    catch (_) { return null; }
  }
  // An acknowledged write can be lost to Safari during a tab switch or a
  // network timeout. The cloud may then hold the SAME drawing at a later
  // revision. Verify every editable field before treating this as conflict.
  // Never auto-rebase when even one field differs.
  function canonical(value) {
    if(Array.isArray(value))return value.map(canonical);
    if(value&&typeof value==="object") {
      const out={};
      Object.keys(value).sort().forEach(key=>{
        if(key==="thumb"||key==="collapsed")return;
        if(key==="state"&&typeof value[key]==="string"){
          try{out[key]=canonical(JSON.parse(value[key]));return}catch(_){}
        }
        out[key]=canonical(value[key])
      });
      return out;
    }
    return value;
  }
  function identicalEditable(payload,row){
    if(!payload||!row||row.sync_revision==null)return false;
    let remoteState=row.state;
    try{if(typeof remoteState==="string")remoteState=JSON.parse(remoteState)}catch(_){return false}
    if(!remoteState||typeof remoteState!=="object")return false;
    const columns=["name","addr","phone","comment","area","per",
      "in_corners","out_corners"];
    if(!columns.every(key=>String(payload[key]??"")===String(row[key]??"")))return false;
    return JSON.stringify(canonical(payload.state))===JSON.stringify(canonical(remoteState));
  }
  async function confirmedIdenticalInCloud(session,dbId,payload){
    const columns="id,sync_revision,name,addr,phone,comment,area,per,in_corners,out_corners,thumb,state";
    const res=await runQuery(session.client.from("projects").select(columns).eq("id",dbId).single(),
      "Безпечна перевірка однакових версій");
    if(!sameSession(session))throw new Error("Акаунт змінився під час перевірки");
    if(res.error)throw res.error;
    return identicalEditable(payload,res.data)?res.data:null;
  }
  /* Rooms edited on another device must survive this device's whole-project
     UPDATE. Compare the live cloud rows with the last cloud state this device
     saw (_cloudBase): a room changed only remotely is adopted, a room changed on
     both sides keeps this device's version and is reported. A failed read must
     leave the save queued: a blind UPDATE could erase another device's work. */
  async function mergeRemoteRooms(session, local, payload, dbId) {
    const sync = roomSync();
    if (!sync || !local || !local._cloudBase || !payload.state || !Array.isArray(payload.state.rooms)) return null;
    const res = await runQuery(session.client.from("projects").select("state,sync_revision").eq("id", dbId).single(), "Перевірка змін у хмарі");
    if (!res || res.error || !res.data) throw res && res.error || new Error("Хмара не підтвердила стан кімнат. Збереження очікує повтору.");
    if (String(res.data.sync_revision) !== revisionOf(local)) {
      throw concurrentEdit("Проєкт змінено на іншому пристрої. Ваші локальні правки збережені; хмарну версію не перезаписано.");
    }
    const cloud = stateRooms(res.data.state);
    if (!cloud) throw new Error("Не вдалося прочитати кімнати у хмарі. Збереження очікує повтору.");
    const base = local._cloudBase, mine = payload.state.rooms, byId = new Map(mine.map(r => [String(r && r.id), r]));
    let activeRoom = null;
    try { activeRoom = window._activeRoomId != null ? String(window._activeRoomId) : null; } catch (_) {}
    const out = { adopted: [], added: [], dropped: [], conflicts: [], before: sync.hashes(mine) };
    const merged = mine.slice();
    const cloudIds = new Set();
    cloud.forEach(room => {
      if (!room || room.id == null) return;
      const id = String(room.id); cloudIds.add(id);
      const hc = sync.hash(room), b = base[id], own = byId.get(id);
      if (!own) { if (b === undefined) { merged.push(room); out.added.push(id); } return; }
      if (hc === b) return;
      const ho = sync.hash(own);
      if (ho === hc) return;
      if (ho === b && id !== activeRoom) { merged[merged.indexOf(own)] = room; out.adopted.push(id); }
      else out.conflicts.push(own.name || id);
    });
    Object.keys(base).forEach(id => {
      if (cloudIds.has(id)) return;
      const own = byId.get(id);
      if (own && sync.hash(own) === base[id] && id !== activeRoom) { merged.splice(merged.indexOf(own), 1); out.dropped.push(id); }
    });
    out.rooms = merged;
    return out;
  }
  async function sendOperation(session, op, local) {
    const p = op.payload || {};
    if (op.type === "save") {
      const sentSignature = signature(local, p, session.uid);
      const payload = payloadFor(local, p, session.uid), dbId = local._dbId || p.dbId;
      let result;
      let merge = null;
      if (dbId) {
        const expectedRevision = revisionOf(local);
        if (!expectedRevision) {
          throw concurrentEdit("Немає перевіреної серверної ревізії проєкту. Локальні правки збережені; необхідне ручне узгодження перед записом.");
        }
        try {
          merge = await mergeRemoteRooms(session, local, payload, dbId);
        } catch (error) {
          if(error&&error.aceilConcurrentEdit){
            const confirmed=await confirmedIdenticalInCloud(session,dbId,payload);
            if(confirmed)return {row:confirmed,sentSignature,merge:null,
              sentRooms:payload.state&&payload.state.rooms,identicalWithoutWrite:true};
          }
          throw error;
        }
        if (!sameSession(session)) throw new Error("Обліковий запис змінився під час перевірки хмари");
        // Two devices changed the same room since the last common cloud state.
        // Never silently prefer this device and overwrite the other drawing.
        // Keep the local snapshot and pending operation for manual reconciliation.
        if (merge && merge.conflicts.length) {
          const conflict = new Error("Кімнату «" + merge.conflicts[0] + "» змінено на двох пристроях. Хмарну версію не перезаписано; ваші зміни збережені локально. Потрібне узгодження змін.");
          conflict.aceilConcurrentEdit = true;
          throw conflict;
        }
        if (merge && (merge.adopted.length || merge.added.length || merge.dropped.length)) payload.state.rooms = merge.rooms;
        // Never transfer shared-project ownership when a worker saves the original project.
        // The database enforces immutability; update only editable fields here.
        const updatePayload = Object.assign({}, payload);
        delete updatePayload.user_id;
        const update = session.client.from("projects").update(updatePayload).eq("id", dbId).eq("sync_revision", expectedRevision).select().single();
        result = await runQuery(update, "Оновлення проєкту");
        // A stale local cache may outlive a cloud deletion or revoked sharing.
        // NEVER silently INSERT a different cloud project ID: that resurrects
        // explicitly deleted objects, creates duplicates and breaks ownership.
        if (result && result.error && isMissingRowError(result.error)) {
          // CAS returning no rows can mean stale revision, deletion, or revoked access.
          // Distinguish with a read before ever offering recovery; do not INSERT.
          const check = await runQuery(session.client.from("projects").select("sync_revision").eq("id", dbId).single(), "Перевірка конфлікту проєкту");
          if (check && check.data && check.data.sync_revision != null) {
            const confirmed=await confirmedIdenticalInCloud(session,dbId,payload);
            if(confirmed)return {row:confirmed,sentSignature,merge:null,
              sentRooms:payload.state&&payload.state.rooms,identicalWithoutWrite:true};
            throw concurrentEdit("Хмарна версія змінилася після останнього підтвердження. Локальні правки збережені; хмарну версію не перезаписано.");
          }
          if (check && check.error && !isMissingRowError(check.error)) throw check.error;
          const missing = new Error("Проєкт відсутній у хмарі або доступ відкликано. Локальні зміни збережено. Відновіть проєкт із кошика вручну.");
          missing.aceilManualRestoreRequired = true;
          throw missing;
        }
      } else {
        const insert = session.client.from("projects").insert(payload).select().single();
        result = await runQuery(insert, "Збереження проєкту");
      }
      if (result && result.error) throw result.error;
      if (!result.data || !result.data.id) throw new Error("Сервер не підтвердив збереження");
      return {row: result.data, sentSignature, merge, sentRooms: payload.state && payload.state.rooms};
    }
    if (op.type === "delete" && p.dbId) {
      if(session.client&&typeof session.client.rpc==="function"){
        const moved=await runQuery(session.client.rpc("aceil_trash_project",{p_project_id:p.dbId}),"Перенесення проєкту до кошика");
        if(!moved.error&&String(moved.data)===String(p.dbId))return {trashed:true};
        const unavailable=/aceil_trash_project|schema cache|could not find the function/i.test(errorMessage(moved.error));
        if(moved.error&&!unavailable)throw moved.error;
      }
      const result = await runQuery(session.client.from("projects").delete().eq("id", p.dbId).select("id"), "Видалення проєкту");
      if (result.error) throw result.error;
      const rows=Array.isArray(result.data)?result.data:(result.data?[result.data]:[]);
      if(!rows.some(row=>row&&String(row.id)===String(p.dbId)))throw new Error("Сервер не підтвердив видалення проєкту");
    }
    return {};
  }
  async function sendWithRecovery(session, op, local) {
    let lastError = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try { return await sendOperation(session, op, local); }
      catch (error) {
        lastError = error;
        if (!sameSession(session)) throw error;
        // A timed-out INSERT may already have reached the server. Do not issue
        // an immediate duplicate request; leave it for the normal delayed retry.
        if (error && error.aceilTimeout) throw error;
        if (attempt === 0 && isAuthError(error) && await refreshAuth(session)) continue;
        if (attempt < 2 && isTransientError(error)) { await wait(700 * (attempt + 1)); continue; }
        throw error;
      }
    }
    throw lastError || new Error("Не вдалося синхронізувати проєкт");
  }
  function scheduleRetry() {
    // Missing/deleted cloud rows require an explicit restore, never a retry loop.
    if (retryTimer || !navigator.onLine || !read().some(op => !op._manualRestoreRequired && !op._manualConflictRequired)) return;
    /* Keep the queue alive after transient Safari/network failures. Backoff is
       capped so retries continue without creating a tight background loop. */
    const stuck = read().some(x => (x._failures || 0) >= 6);
    const delay = Math.min(stuck ? 300000 : 60000, 2500 * Math.pow(2, Math.min(retryAttempt++, stuck ? 7 : 5)));
    retryTimer = setTimeout(() => {
      retryTimer = null;
      flush().then(ok => { if (ok) retryAttempt = 0; else scheduleRetry(); }).catch(scheduleRetry);
    }, delay);
  }
  function applyRemoteMerge(current, extra) {
    const sync = roomSync();
    if (!sync || !extra) return;
    const merge = extra.merge;
    if (merge && Array.isArray(current.rooms)) {
      const take = new Map((merge.rooms || []).map(r => [String(r && r.id), r]));
      if (merge.adopted.length || merge.added.length || merge.dropped.length) {
        // Recheck each room against the local snapshot captured before the
        // request. The user may have edited it while either read or write was
        // pending; such an edit must survive and be sent by the next pass.
        const unchanged = r => r && merge.before[String(r.id)] === sync.hash(r);
        current.rooms = current.rooms.filter(r => !merge.dropped.includes(String(r && r.id)) || !unchanged(r))
          .map(r => merge.adopted.includes(String(r && r.id)) && unchanged(r) ? take.get(String(r.id)) : r);
        merge.added.forEach(id => { if (!current.rooms.some(r => String(r && r.id) === id) && take.get(id)) current.rooms.push(take.get(id)); });
        try { if (typeof _renderRoomTabsAboveCanvas === "function") _renderRoomTabsAboveCanvas(); } catch (_) {}
        try { if (typeof showToast === "function") showToast("🔄 Підтягнуто зміни кімнат з іншого пристрою: " + (merge.adopted.length + merge.added.length + merge.dropped.length), 4500); } catch (_) {}
      }
      if (merge.conflicts.length) {
        try { if (typeof showToast === "function") showToast("⚠️ Кімнату «" + merge.conflicts[0] + "» змінено і тут, і на іншому пристрої. Збережено вашу версію.", 6000); } catch (_) {}
      }
    }
    if (Array.isArray(extra.sentRooms)) current._cloudBase = sync.hashes(extra.sentRooms);
  }
  function acceptSave(op, local, row, sentSignature, session, extra) {
    // Bind later edits/deletions to the newly inserted cloud ID without changing
    // their revision identity. In particular, a second save must UPDATE, not INSERT.
    const pending = read();
    pending.forEach(next => {
      if (related(next.payload, op.payload)) next.payload.dbId = row.id;
    });
    write(pending);
    const all = projects(), index = all.findIndex(p => matches(p, local.id) || matches(p, local._dbId));
    if (index < 0) return; // Never resurrect a project deleted during the request.
    const current = all[index];
    const changed = signature(current, op.payload, session.uid) !== sentSignature;
    const newer = pending.some(x => x._queueId !== op._queueId && related(x.payload, op.payload));
    if (current._localId == null) current._localId = current.id;
    current.id = row.id; current._dbId = row.id; current._cloudSavedAt=Date.now();
    if (row.sync_revision != null) current._cloudRevision = String(row.sync_revision);
    // Keep the open object attached to its assigned cloud ID, unless the user
    // has already navigated to another project while the request was pending.
    if (typeof _currentProjectId !== "undefined" && matches(local, _currentProjectId)) _currentProjectId = row.id;
    if (typeof _activeObjectId !== "undefined" && matches(local, _activeObjectId)) _activeObjectId = row.id;
    if (matches(local, window._currentProjectId)) window._currentProjectId = row.id;
    if (matches(local, window._activeObjectId)) window._activeObjectId = row.id;
    if (!changed && !newer) {
      const mode=window.A_CEIL_ProjectMode;if(mode&&typeof mode.repair==='function')mode.repair(current);
      delete current._syncStatus; delete current._dirty; delete current._localUpdatedAt;
    } else {
      current._syncStatus = "pending_update";
      current._dirty = true;
    }
    applyRemoteMerge(current, extra);
    repository().replaceAll(all);
    if (changed && !newer) add({type: "save", payload: {localId: current.id, dbId: row.id}, addedAt: Date.now()});
  }
  async function drain(session) {
    const attempted = new Set();
    let skippedEmpty = false;
    while (sameSession(session)) {
      const op = read().find(x => !attempted.has(x._queueId) && !x._manualRestoreRequired);
      if (!op) break;
      attempted.add(op._queueId);
      try {
        const p = op.payload || {};
        if (op.type === "save") {
          const local = findLocal(p);
          if (!local) { acknowledge(op); continue; }
          if(op._manualConflictRequired){
            // Read-only recheck. A blocked operation is never sent as an UPDATE.
            const dbId=local._dbId||p.dbId;
            if(!dbId)continue;
            const payload=payloadFor(local,p,session.uid),sentSignature=signature(local,p,session.uid);
            const row=await confirmedIdenticalInCloud(session,dbId,payload);
            if(!sameSession(session))return false;
            const current=findLocal(p);
            if(!row||!current||signature(current,p,session.uid)!==sentSignature)continue;
            acceptSave(op,local,row,sentSignature,session,{sentRooms:stateRooms(row.state)});
            acknowledge(op);continue;
          }
          const result = await sendWithRecovery(session, op, local);
          if (!sameSession(session)) return false;
          acceptSave(op, local, result.row, result.sentSignature, session, result);
          acknowledge(op);
        } else if (op.type === "delete") {
          await sendWithRecovery(session, op, null);
          if (!sameSession(session)) return false;
          acknowledge(op);
        }
      } catch (error) {
        // Leave the failed revision in place; later revisions can still be sent.
        if (!sameSession(session)) return false;
        if(op._manualConflictRequired)continue;
        // A drawing-less new object is not ready for the cloud yet. The project
        // stays dirty locally and is queued again by the next save; retrying the
        // impossible request would only keep the badge and the timer busy.
        if (error && error.aceilEmptyObject) { skippedEmpty = true; acknowledge(op); continue; }
        try {
          const queue = read(), failed = queue.find(x => x._queueId === op._queueId);
          if (failed) {
            failed._failures = (failed._failures || 0) + 1;
            failed._lastError = errorMessage(error).slice(0, 200);
            failed._lastFailedAt = Date.now();
            if (error && error.aceilManualRestoreRequired) failed._manualRestoreRequired = true;
            if (error && error.aceilConcurrentEdit) failed._manualConflictRequired = true;
            write(queue);
          }
        } catch (_) {}
        window.__A_CEIL_LAST_CLOUD_ERROR = {at: Date.now(), message: errorMessage(error)};
        if (window.__diagSilent) window.__diagSilent(error);
      }
    }
    if (!sameSession(session)) return false;
    const remaining = read().length;
    badge();
    try{window.dispatchEvent(new CustomEvent("aceil:sync-status-change",{detail:{pending:remaining}}));}catch(_){}
    if (typeof hideSync === "function") hideSync();
    if (remaining) scheduleRetry(); else retryAttempt = 0;
    return remaining === 0 && !skippedEmpty;
  }
  function flush() {
    const c = client(), u = user(), key = owner();
    if (!c || !u || !repository()) return Promise.resolve(false);
    if (flights.has(key)) return flights.get(key);
    const session = {owner: key, uid: String(u.id), client: c};
    // Register the lock before any asynchronous cloud work begins.
    const promise = Promise.resolve().then(() => drain(session)).finally(() => { if (flights.get(key) === promise) flights.delete(key); });
    flights.set(key, promise);
    return promise;
  }
  window.getPendingQueue = read;
  window.setPendingQueue = write;
  window.addToPendingQueue = add;
  window.removeFromPendingQueue = remove;
  window._updatePendingBadge = badge;
  window.flushPendingQueue = flush;
  function retryNow() {
    retryAttempt = 0;
    if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
    if (user() && read().length) flush().catch(error => { if (window.__diagSilent) window.__diagSilent(error); });
  }
  window.addEventListener("online", retryNow);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && navigator.onLine) retryNow(); });
  // Existing Safari queues must resume after a normal page reload too; neither
  // an `online` nor a visibility event is guaranteed during authentication.
  [1800, 5000, 10000].forEach(delay => setTimeout(() => {
    if (navigator.onLine && read().length) retryNow();
  }, delay));
  window.addEventListener("aceil:project-recovered", event => {
    const detail = event && event.detail || {};
    // Only an explicit CLOUD TRASH restore makes an orphaned cloud ID valid again.
    if (detail.source === "cloud-trash" && detail.id != null) {
      const target = String(detail.id), queue = read();
      let unblocked = false;
      queue.forEach(op => {
        if (!op._manualRestoreRequired) return;
        const local = findLocal(op.payload || {});
        const cloudId = (op.payload && op.payload.dbId) || (local && local._dbId);
        if (cloudId != null && String(cloudId) === target) {
          delete op._manualRestoreRequired;
          delete op._lastError;
          unblocked = true;
        }
      });
      if (unblocked) {
        write(queue);
        if (navigator.onLine) flush().catch(error => { if (window.__diagSilent) window.__diagSilent(error); });
      }
    }
    badge();
  });
  setTimeout(badge,0);
})();
