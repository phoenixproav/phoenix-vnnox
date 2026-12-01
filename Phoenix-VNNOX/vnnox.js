// VNNOX AD adapter. All changes go through the signed-in site's own forms.
const PhoenixVNNOX = (() => {
  const selector = {
    media: "table.media-list",
    playlist: "table.playlist-list",
    upload: "#creatMediaModal",
    newList: "#createModal",
    picker: "#addMediaModal",
    items: "table.playlist-media-item",
    addItem: ".js-test-pro-playlist-attr-addMediaBtn",
    save: ".js-test-pro-playlist-attr-saveBtn"
  };
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const viewQuietMs = 1500;
  const buttonReadyMs = 1000;
  const visible = el => Boolean(el && el.getClientRects().length && getComputedStyle(el).visibility !== "hidden");
  const shown = (css, root = document) => [...root.querySelectorAll(css)].find(visible);
  const normal = name => name.normalize("NFC").toLowerCase();
  const playlistName = name => name.lastIndexOf(".") > 0 ? name.slice(0, name.lastIndexOf(".")) : name;

  async function until(read, description, timeout = 45000) {
    const end = Date.now() + timeout;
    do {
      const result = read();
      if (result) return result;
      await wait(160);
    } while (Date.now() < end);
    const notice = shown(".alert-danger, .popover.in .popover-content, .alert-warning");
    throw Error(description + (notice?.innerText.trim() ? " — " + notice.innerText.trim().slice(0, 170) : "."));
  }

  function control(css, root = document) {
    const el = shown(css, root);
    return el && !el.disabled ? el : null;
  }

  // VNNOX can briefly enable a button before validation or transfer starts.
  // Restart the timer if the button is replaced, disabled, or masked.
  function readyToSubmit(read, description, timeout) {
    let previous = null;
    let since = 0;
    return until(() => {
      const current = shown("#ajax-container.show") ? null : read();
      if (current !== previous) {
        previous = current;
        since = performance.now();
      }
      return current && performance.now() - since >= buttonReadyMs && current;
    }, description, timeout);
  }

  // The router mounts controls before the view model and its plug-ins finish loading.
  // Wait for the actual processing mask and for the rendered view to settle.
  async function settle(root = document.querySelector("#container") || document.body) {
    let changed = performance.now();
    const observer = new MutationObserver(() => { changed = performance.now(); });
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    try {
      await until(() => {
        if (shown("#ajax-container.show")) changed = performance.now();
        return performance.now() - changed >= viewQuietMs;
      }, "VNNOX is still loading this view");
    } finally { observer.disconnect(); }
  }

  async function go(hash, ready) {
    if (location.hash !== hash) location.hash = hash;
    await until(() => location.hash === hash && shown(ready), "VNNOX did not open " + hash);
    await settle();
  }

  // Read only a complete page. VNNOX redraws rows and pagination separately.
  function snapshot(root, kind) {
    const table = shown(selector[kind], root);
    if (!table) return null;
    let section = table.parentElement;
    while (section && !section.querySelector(".data-list-foot")) section = section.parentElement;
    const footer = section && shown(".data-list-foot", section);
    if (!footer) return null;
    const countText = footer.querySelector(".records-info")?.textContent || "";
    const count = /^\s*([\d,]+)\s+record/i.exec(countText);
    const empty = footer.querySelector(".js-page-info")?.textContent.trim() === "No results found.";
    if (!count && !empty) return null;
    const total = count ? Number(count[1].replace(/,/g, "")) : 0;
    const pages = /Page\s+(\d+)\s*\/\s*(\d+)/i.exec(footer.querySelector(".pages-info")?.textContent || "");
    if (total && !pages) return null;
    const page = total ? Number(pages[1]) : 1;
    const last = total ? Number(pages[2]) : 1;
    const pageSize = Number(footer.querySelector("select.js-page-select")?.value);
    const records = [];
    for (const tr of table.querySelectorAll("tbody tr")) {
      if (kind === "media") {
        const check = tr.querySelector("input[data-mid][data-medianame]");
        if (check) records.push({ id: check.dataset.mid, name: check.dataset.medianame, check });
      } else {
        const link = tr.querySelector("a.jumpAttr[href*='#/playlist/']");
        const id = link?.hash.match(/^#\/playlist\/(\d+)$/)?.[1];
        if (id) records.push({ id, name: link.title || link.textContent.trim() });
      }
    }
    const expected = total === 0 ? 0 : Math.min(pageSize, total - (page - 1) * pageSize);
    if (records.length !== expected || (total && last !== Math.ceil(total / pageSize))) return null;
    return { records, page, last, total, footer };
  }

  async function scan(kind, root = document, wantedId = null) {
    let desired = 1;
    let previous = "";
    const records = [];
    for (;;) {
      const state = await until(() => {
        const data = snapshot(root, kind);
        if (!data) return null;
        const signature = data.records.map(row => row.id).join(",");
        return data.page === desired && (!previous || previous !== signature) && data;
      }, "Could not read page " + desired + " of the VNNOX " + kind + " list");
      const found = wantedId && state.records.find(row => row.id === wantedId);
      if (found) return found;
      records.push(...state.records);
      if (state.page === state.last) {
        if (new Set(records.map(r => r.id)).size !== state.total) {
          throw Error("The VNNOX list changed during the scan. Run again to refresh it.");
        }
        return wantedId ? null : records;
      }
      ++desired;
      previous = state.records.map(row => row.id).join(",");
      const links = [...state.footer.querySelectorAll(".js-page-nums a, .js-page-nums span")]
        .filter(el => visible(el) && !el.matches(".disabled,.current"));
      const next = links.find(el => el.textContent.trim() === String(desired))
        || links.find(el => el.textContent.trim() === ">>");
      if (!next) throw Error("Cannot advance to the next VNNOX list page.");
      next.click();
      await settle(state.footer.parentElement);
    }
  }

  async function list(kind) {
    // Always enter a fresh list with its first page and no previous row selection.
    await go("#/dashboard", "#container a.model-ico-one[href='#/media']");
    await go("#/" + kind, selector[kind]);
    return scan(kind);
  }

  function sameName(records, name) {
    return records.filter(rec => normal(rec.name) === normal(name));
  }

  async function dismissWait(dialog) {
    await until(() => !visible(dialog) && !shown(".modal-backdrop"), "VNNOX did not close the dialog");
    await settle();
  }

  // VNNOX may index a submitted upload after its dialog has closed.
  async function waitForMedia(name, checkAccount) {
    const deadline = Date.now() + 90000;
    for (;;) {
      const matches = sameName(await list("media"), name);
      checkAccount();
      if (matches.length || Date.now() >= deadline) return matches;
      await wait(1500);
    }
  }

  async function upload(file, beforeSubmit, checkAccount) {
    const add = await until(() => control(".js-test-pro-media-list-add"), "Cannot find Add on the Media page");
    add.click();
    const uploadLink = await until(() => [...document.querySelectorAll("a")].find(el =>
      visible(el) && el.textContent.trim().toLowerCase() === "upload file"), "Cannot find Upload File");
    uploadLink.click();
    const dialog = await until(() => shown(selector.upload), "Cannot find the upload form");
    await settle(dialog);
    const input = await until(() => dialog.querySelector("input[type=file]"), "Cannot find the native file chooser");
    const transfer = new DataTransfer();
    transfer.items.add(file);
    await beforeSubmit(); // VNNOX starts transferring bytes as soon as the chooser changes.
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await until(() => [...dialog.querySelectorAll(".info-upload")].some(el =>
      el.title === file.name || el.textContent.trim() === file.name), "VNNOX did not accept " + file.name);
    const confirm = await readyToSubmit(() => control(".js-test-pro-media-list-upload-confirm", dialog),
      "VNNOX did not finish transferring " + file.name, 60 * 60 * 1000);
    checkAccount();
    confirm.click();
    await dismissWait(dialog);
    const matches = await waitForMedia(file.name, checkAccount);
    if (matches.length > 1) throw Error("Multiple media records match the uploaded filename.");
    if (matches.length === 1 && matches[0].name === file.name) return matches[0].id;
    throw Error("The upload was submitted, but the media record could not be verified.");
  }

  function inEditor(id, name) {
    return location.hash === "#/playlist/" + id &&
      document.querySelector("#depthMenu .step-attr-name")?.title === name && shown(selector.items);
  }

  async function createPlaylist(name, beforeSubmit) {
    (await until(() => control(".js-test-pro-playlist-list-create"), "Cannot find New Playlist")).click();
    const dialog = await until(() => shown(selector.newList), "Cannot find Create Playlist");
    await until(() => dialog.classList.contains("in") && dialog.contains(document.activeElement),
      "The playlist form did not finish opening");
    await settle();
    const input = await until(() => shown("#inputName", dialog), "Cannot find the playlist name field");
    input.focus();
    input.value = name;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    dialog.querySelector("#inputDescribe").focus();
    await settle();
    await beforeSubmit();
    (await readyToSubmit(() => input.value === name && control(".js-test-pro-playlist-list-createModal-confirmBtn", dialog),
      "VNNOX did not enable Create Playlist")).click();
    return until(() => {
      const id = location.hash.match(/^#\/playlist\/(\d+)$/)?.[1];
      return id && inEditor(id, name) && id;
    }, "Could not verify creation of playlist “" + name + "”");
  }

  function items() {
    return [...document.querySelectorAll(selector.items + " tbody tr input[mid]")].map(el => ({
      id: el.getAttribute("mid"), savedId: el.getAttribute("pamid"),
      name: el.closest("tr").querySelector("a[title]")?.title
    }));
  }

  async function openEditor(job) {
    await go("#/playlist/" + job.playlistId, selector.items);
    await until(() => inEditor(job.playlistId, job.name) && shown(selector.addItem), "Cannot verify the target playlist");
  }

  function matchesItem(job, entries, persisted = false) {
    return entries.length === 1 && entries[0].id === job.mediaId && entries[0].name === job.mediaName &&
      (!persisted || /^[1-9]\d*$/.test(entries[0].savedId || ""));
  }

  async function attachAndVerify(job) {
    await openEditor(job);
    // Wait for the editable table, its rows, and its own summary to agree.
    await until(() => editorReady(), "Could not verify the current playlist contents");
    const current = items();
    if (current.length) {
      if (matchesItem(job, current, true)) return;
      throw Error("This playlist already contains different or unsaved media. Review it in VNNOX.");
    }
    (await until(() => control(selector.addItem), "Cannot find Add media")).click();
    const dialog = await until(() => shown(selector.picker), "Cannot find the playlist media picker");
    await settle();
    const row = await scan("media", dialog, job.mediaId);
    if (!row || row.name !== job.mediaName) throw Error("The uploaded media ID is missing from this playlist's picker.");
    if (!row.check.checked) row.check.click();
    const confirm = await readyToSubmit(() => {
      const selected = dialog.querySelectorAll("table.media-list tbody input:checked");
      if (selected.length !== 1 || selected[0].dataset.mid !== job.mediaId) return null;
      return control(".js-test-pro-playlist-attr-addMediaModal-confirmBtn", dialog);
    }, "VNNOX did not enable Add media with exactly the requested item selected. Check its approval status");
    confirm.click();
    await dismissWait(dialog);
    const save = await readyToSubmit(() => matchesItem(job, items()) && control(selector.save),
      "The editor did not show the requested media with Save enabled");
    save.click();
    await until(() => document.querySelector(selector.save)?.disabled, "VNNOX did not confirm the save");
    await settle();
    await go("#/playlist", selector.playlist);
    await openEditor(job);
    await until(() => matchesItem(job, items(), true), "The saved playlist could not be verified after reopening");
  }

  function editorReady() {
    const table = shown(selector.items);
    if (!table) return false;
    const summary = table.closest(".content-right")?.querySelector(".page-area [data-bind='text:totalNums']")
      ?.textContent.trim();
    const count = summary === "No items returned." ? 0 : Number(summary?.match(/^(\d+)\s+record/i)?.[1]);
    return count === items().length && document.querySelector(selector.save)?.disabled;
  }

  return { until, normal, playlistName, list, sameName, waitForMedia, upload, createPlaylist, attachAndVerify };
})();
