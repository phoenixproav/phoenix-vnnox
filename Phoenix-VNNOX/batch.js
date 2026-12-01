(() => {
  const url = new URL(location.href);
  if (url.searchParams.get("phoenixBatch") === "1") {
    sessionStorage.setItem("phoenix-vnnox-batch-tab", "1");
    url.searchParams.delete("phoenixBatch");
    history.replaceState(history.state, "", url);
  }
  if (sessionStorage.getItem("phoenix-vnnox-batch-tab") !== "1") return;
  const api = PhoenixVNNOX;
  const host = document.createElement("aside");
  host.id = "phoenix-vnnox-batch";
  document.documentElement.append(host);
  const panel = host.attachShadow({ mode: "closed" });
  panel.innerHTML = `
    <style>
      :host{all:initial;position:fixed;right:20px;bottom:18px;z-index:2147483647;
        color-scheme:light;font:14px/1.45 "Segoe UI",Arial,sans-serif;color:#142a32}
      *{box-sizing:border-box} .panel{background:#fff;border:1px solid #bac9c9;border-radius:12px;
        width:min(450px,94vw);max-height:85vh;overflow:auto;box-shadow:0 10px 40px #1736413d}
      header{background:#153b43;color:white;padding:10px 12px 10px 18px;font-size:17px;font-weight:650;
        display:flex;align-items:center;justify-content:space-between;gap:12px}
      #minimise{background:transparent;border-color:#789396;color:white;font-size:13px;padding:5px 10px}
      #restore{width:54px;height:54px;display:grid;place-items:center;padding:8px;
        border:1px solid #bcc8c9;border-radius:50%;box-shadow:0 3px 14px #1736413d}
      #restore:hover{border-color:#a6611c}
      #restore img{width:100%;height:100%;object-fit:contain;display:block}
      main{padding:16px 18px} p{margin:0 0 12px}.actions{display:flex;gap:8px;align-items:center;margin:10px 0}
      button{font:inherit;font-weight:600;cursor:pointer;background:#fff;color:#16404a;border:1px solid #aebfc2;border-radius:6px;padding:8px 12px}
      button.primary{background:#06685f;color:#fff;border-color:#06685f}button:disabled{opacity:.5;cursor:default}
      button:focus-visible{outline:3px solid #e29b38;outline-offset:2px}
      ol{list-style:none;padding:0;margin:0;max-height:31vh;overflow:auto}li{padding:8px 0;border-top:1px solid #dde4e3}
      li b,li span{display:block;overflow-wrap:anywhere}li span,#summary{font-size:13px;color:#415962}
      li[data-state="ok"] .status{color:#00634a}li[data-state="warn"] .status{color:#8b4516}
      #naming{margin:10px 0}summary{cursor:pointer;color:#16404a;font-weight:600}
      label{display:block;margin:6px 0;font-size:13px}
      input[type=text]{display:block;width:100%;font:inherit;color:inherit;background:white;padding:6px 8px;border:1px solid #aebfc2;border-radius:5px}
      .name-edit{display:none}#naming[open] ~ #jobs .name-edit{display:block}
      .preview{white-space:pre-wrap}
      #summary{margin:10px 0 0} #hint{font-size:12px;color:#52666e;margin-top:8px} [hidden]{display:none!important}
    </style>
    <button id="restore" type="button" aria-controls="batch-panel" aria-expanded="false"
      aria-label="Open Phoenix batch playlists" title="Open Phoenix batch playlists" hidden><img alt=""></button>
    <section class="panel" id="batch-panel" aria-label="Phoenix batch playlists">
      <header>VNNOX batch playlists<button id="minimise" type="button" aria-controls="batch-panel" aria-expanded="true">Minimise</button></header>
      <main>
        <p>Choose your media. Each file gets a playlist named after it, containing that file alone.</p>
        <input id="files" type="file" multiple hidden
          accept=".png,.jpg,.bmp,.gif,.jpeg,.mp4,.rmvb,.avi,.flv,.mkv,.wmv,.mov,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.pdf">
        <div class="actions">
          <button id="choose">Choose files…</button>
          <button id="run" class="primary" disabled>Create playlists</button>
          <button id="stop" hidden>Stop after this file</button>
        </div>
        <details id="naming">
          <summary>Naming options</summary>
          <label>Suffix for all files<input id="suffix" type="text" placeholder="e.g. _V2" autocomplete="off"></label>
        </details>
        <ol id="jobs"></ol>
        <p id="summary" role="status" aria-live="polite">Ready to select files.</p>
        <div id="hint" hidden>Keep this tab open while the batch runs.</div>
      </main>
    </section>`;
  const el = id => panel.getElementById(id);
  const viewKey = "phoenix-vnnox-batch-minimised";
  el("restore").querySelector("img").src = chrome.runtime.getURL("icon128.png");
  function showPanel(open, moveFocus) {
    el("batch-panel").hidden = !open;
    el("restore").hidden = open;
    el("restore").setAttribute("aria-expanded", String(open));
    el("minimise").setAttribute("aria-expanded", String(open));
    if (moveFocus) {
      sessionStorage.setItem(viewKey, open ? "0" : "1");
      el(open ? "minimise" : "restore").focus({ preventScroll: true });
    }
  }
  showPanel(sessionStorage.getItem(viewKey) !== "1", false);
  el("minimise").addEventListener("click", () => showPanel(false, true));
  el("restore").addEventListener("click", () => showPanel(true, true));
  const allowed = new Set(el("files").accept.split(","));
  let jobs = [], running = false, stopping = false, needsReload = false;

  function setStatus(job, label, state = "") {
    job.line.dataset.state = state;
    job.status.textContent = label;
  }

  function previewNames() {
    if (el("suffix").disabled) return;
    const counts = new Map();
    for (const job of jobs) {
      job.name = job.editor.value + el("suffix").value;
      job.mediaName = job.name === api.playlistName(job.file.name) ? job.file.name : job.name + job.extension;
      const key = api.normal(job.name);
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    for (const job of jobs) {
      const renamed = job.mediaName !== job.file.name;
      job.preview.textContent = (renamed ? "Media · " + job.mediaName + "\n" : "") + "Playlist · " + job.name;
      let reason = "";
      if (!job.file.size) reason = "Empty file.";
      else if (!allowed.has(job.extension.toLowerCase())) reason = "Unsupported standalone playlist media type.";
      else if (!job.editor.value.trim()) reason = "Enter a name before adding a suffix.";
      else if (renamed && /[/\\\x00-\x1f\x7f]/.test(job.name)) reason = "Remove slashes or control characters from the name.";
      else if (counts.get(api.normal(job.name)) > 1) reason = "Two selected files would use the same playlist name.";
      job.queued = !reason;
      setStatus(job, reason ? "Skipped · " + reason : "", reason ? "warn" : "");
    }
    const ready = jobs.filter(j => j.queued).length;
    el("run").disabled = !ready;
    el("summary").textContent = jobs.length ? ready + " of " + jobs.length + " files ready." : "Ready to select files.";
  }

  function prepare(files) {
    el("jobs").replaceChildren();
    el("suffix").disabled = false;
    jobs = [...files].map(file => {
      const line = document.createElement("li"), title = document.createElement("b"), status = document.createElement("span");
      title.textContent = file.name;
      status.className = "status";
      const edit = document.createElement("label"), editor = document.createElement("input");
      edit.className = "name-edit";
      edit.textContent = "Name without extension";
      editor.type = "text";
      editor.setAttribute("aria-label", "Name without extension for " + file.name);
      editor.value = api.playlistName(file.name);
      const dot = file.name.lastIndexOf(".");
      const extension = dot < 0 ? "" : file.name.slice(dot);
      editor.addEventListener("input", previewNames);
      edit.append(editor);
      const preview = document.createElement("span");
      preview.className = "preview";
      line.append(title, edit, preview, status);
      el("jobs").append(line);
      return { file, line, status, editor, extension, preview };
    });
    previewNames();
  }

  function account() {
    return document.querySelector("header .user-item, .user-item")?.textContent.trim();
  }

  function skip(job, reason) {
    setStatus(job, "Skipped · " + reason, "warn");
  }

  // A saved ID is a resume hint. Only a row in the current list can occupy a name.
  function resolveName(records, name, savedId, label) {
    const matches = api.sameName(records, name);
    if (!matches.length) return { id: null };
    if (matches.length > 1) {
      return { conflict: "VNNOX lists " + matches.length + " " + label.toLowerCase() +
        " records matching “" + name + "”." };
    }
    const row = matches[0];
    if (savedId && String(row.id) === String(savedId) && row.name === name) return { id: row.id };
    return { conflict: label + " “" + row.name + "” (ID " + row.id + ") already exists in VNNOX." };
  }

  async function recoverUpload(job, records, checkAccount) {
    const name = job.mediaName;
    let matches = api.sameName(records, name);
    if (!matches.length) {
      setStatus(job, "Waiting up to 90 seconds for the earlier upload to appear…");
      matches = await api.waitForMedia(name, checkAccount);
    }
    if (matches.length === 1 && matches[0].name === name) {
      const id = matches[0].id;
      const reuse = window.confirm("VNNOX has one media record named “" + name + "” (ID " + id +
        ") after the interrupted upload. Use this existing media for the playlist? Choose Cancel to skip this file.");
      if (!reuse) return { conflict: "Existing media “" + name + "” (ID " + id + ") was left for review." };
      const latest = await api.list("media");
      checkAccount();
      const confirmed = resolveName(latest, name, id, "Media");
      if (!confirmed.id && !confirmed.conflict) return { conflict: "The selected VNNOX media disappeared during review. Retry this file." };
      return confirmed;
    }
    return resolveName(matches, name, null, "Media");
  }

  async function processFile(job, user) {
    const identity = [location.origin, user, job.file.name, job.file.size, job.file.lastModified];
    if (job.mediaName !== job.file.name) identity.push(job.mediaName);
    const key = JSON.stringify(identity);
    const journal = (await chrome.storage.local.get(key))[key] || {};
    const save = async patch => {
      Object.assign(journal, patch);
      await chrome.storage.local.set({ [key]: journal });
    };
    const checkAccount = () => {
      if (account() !== user) throw Error("The VNNOX account changed. Reload and select the files again.");
    };
    setStatus(job, "Checking the playlist name…");
    const playlists = await api.list("playlist");
    checkAccount();
    const playlist = resolveName(playlists, job.name, journal.playlistId, "Playlist");
    if (playlist.conflict) return skip(job, playlist.conflict);
    if (journal.playlistId && !playlist.id) await save({ playlistId: null, creating: false });

    setStatus(job, "Checking the media library…");
    const media = await api.list("media");
    checkAccount();
    const interrupted = journal.uploading && !journal.mediaId;
    const asset = interrupted
      ? await recoverUpload(job, media, checkAccount)
      : resolveName(media, job.mediaName, journal.mediaId, "Media");
    if (asset.conflict) return skip(job, asset.conflict);
    if (interrupted && asset.id) await save({ mediaId: asset.id, uploading: false });
    if (journal.mediaId && !asset.id) await save({ mediaId: null, uploading: false });

    if (!journal.mediaId) {
      setStatus(job, "Uploading media…");
      const file = job.mediaName === job.file.name ? job.file : new File([job.file], job.mediaName, {
        type: job.file.type, lastModified: job.file.lastModified
      });
      const mediaId = await api.upload(file, async () => { checkAccount(); await save({ uploading: true }); }, checkAccount);
      await save({ mediaId, uploading: false });
    }
    job.mediaId = String(journal.mediaId);
    if (!journal.playlistId) {
      setStatus(job, "Creating playlist “" + job.name + "”…");
      const latest = await api.list("playlist");
      checkAccount();
      const available = resolveName(latest, job.name, null, "Playlist");
      if (available.conflict) return skip(job, available.conflict);
      const playlistId = await api.createPlaylist(job.name, async () => { checkAccount(); await save({ creating: true }); });
      await save({ playlistId, creating: false });
    }
    job.playlistId = String(journal.playlistId);
    checkAccount();
    setStatus(job, "Checking and saving the playlist item…");
    await api.attachAndVerify(job);
    setStatus(job, "Verified · " + job.name + " · 1 media item", "ok");
  }

  const warnClose = event => { event.preventDefault(); event.returnValue = ""; };

  async function run() {
    if (running || needsReload) return;
    running = true;
    stopping = false;
    el("choose").disabled = el("run").disabled = true;
    el("suffix").disabled = true;
    for (const job of jobs) job.editor.disabled = true;
    el("stop").hidden = el("hint").hidden = false;
    el("stop").disabled = false;
    window.addEventListener("beforeunload", warnClose);
    let active;
    try {
      await navigator.locks.request("phoenix-vnnox-batch", { ifAvailable: true }, async lock => {
        if (!lock) throw Error("Another batch is running on this VNNOX server.");
        el("summary").textContent = "Connecting to VNNOX AD…";
        const user = await api.until(account, "Sign in to VNNOX AD, then reopen the extension");
        let fileProcessed = false;
        for (const [index, job] of jobs.entries()) {
          if (!job.queued) continue;
          if (stopping) break;
          if (fileProcessed) {
            el("summary").textContent = "Waiting two seconds before the next file…";
            await new Promise(resolve => setTimeout(resolve, 2000));
            if (stopping) break;
          }
          active = job;
          el("summary").textContent = "File " + (index + 1) + " of " + jobs.length + " · " + user;
          await processFile(job, user);
          fileProcessed = true;
          job.queued = false;
          active = null;
        }
        const done = jobs.filter(j => j.line.dataset.state === "ok").length;
        const skipped = jobs.filter(j => j.line.dataset.state === "warn").length;
        const left = jobs.filter(j => j.queued).length;
        el("summary").textContent = done + " verified · " + skipped + " skipped" + (left ? " · " + left + " remaining" : "");
      });
    } catch (error) {
      if (active) {
        setStatus(active, "Needs review · " + error.message, "warn");
        needsReload = true;
        el("summary").textContent = "Batch paused. Review the current file, then reload this tab and reselect your files.";
      } else el("summary").textContent = error.message;
    } finally {
      running = false;
      window.removeEventListener("beforeunload", warnClose);
      el("stop").hidden = el("hint").hidden = true;
      el("run").disabled = needsReload || !jobs.some(j => j.queued);
      el("choose").disabled = needsReload;
    }
  }

  el("choose").addEventListener("click", () => { el("files").value = ""; el("files").click(); });
  el("suffix").addEventListener("input", previewNames);
  el("files").addEventListener("change", () => prepare(el("files").files));
  el("run").addEventListener("click", run);
  el("stop").addEventListener("click", () => {
    stopping = true;
    el("stop").disabled = true;
    el("summary").textContent = "Finishing the current file before stopping.";
  });
})();
