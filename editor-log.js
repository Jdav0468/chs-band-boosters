(function () {
  var NAME = "chsband-editor-name";
  var REPO = "chsbandboosters/chs-band-boosters";

  function savedName() {
    try { return (localStorage.getItem(NAME) || "").trim(); } catch (err) { return ""; }
  }
  function setName(value) {
    try { localStorage.setItem(NAME, String(value || "").trim()); } catch (err) {}
  }
  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&")
      .replace(/</g, "<")
      .replace(/>/g, ">");
  }
  function box() {
    return document.getElementById("editor-name-save") || document.getElementById("editor-name");
  }
  function readBox() {
    var ids = ["editor-name-save", "editor-name"];
    var value = "";
    ids.forEach(function (id) {
      var field = document.getElementById(id);
      if (!value && field && field.value.trim()) value = field.value.trim();
    });
    if (!value) value = savedName();
    if (value) setName(value);
    return value;
  }
  function fillBox() {
    var value = savedName();
    ["editor-name", "editor-name-save"].forEach(function (id) {
      var field = document.getElementById(id);
      if (field && !field.value && value) field.value = value;
    });
  }
  function spoken(iso) {
    try {
      return new Date(iso).toLocaleString("en-US", {
        timeZone: "America/Chicago",
        month: "long",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit"
      });
    } catch (err) {
      return "";
    }
  }
  function line(label, row) {
    if (!row || !row.name) return "Last " + label + ": no one has saved this yet.";
    return "Last " + label + ": " + row.name + ", " + spoken(row.at) + ".";
  }
  async function load() {
    try {
      var res = await fetch("last-edit.json?t=" + Date.now(), { cache: "no-store" });
      if (!res.ok) return {};
      return await res.json();
    } catch (err) {
      return {};
    }
  }
  async function show(el) {
    el = el || document.getElementById("last-change");
    if (!el) return;
    var log = await load();
    el.innerHTML = [line("update", log.website), line("paper", log.papers)].map(escapeHtml).join("<br>");
  }
  function decode64(b64) {
    return decodeURIComponent(escape(atob(String(b64).replace(/\s/g, ""))));
  }
  async function write(token, kind, who) {
    if (!token || !who) return false;
    var headers = { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" };
    var current = await fetch("https://api.github.com/repos/" + REPO + "/contents/last-edit.json", { headers: headers });
    var log = {};
    var sha = "";
    if (current.ok) {
      var file = await current.json();
      sha = file.sha;
      try { log = JSON.parse(decode64(file.content)); } catch (err) { log = {}; }
    } else if (current.status !== 404) {
      return false;
    }
    log[kind] = { name: who, at: new Date().toISOString() };
    var body = JSON.stringify(log, null, 2) + "\n";
    var payload = {
      message: "Note who saved (" + who + ")",
      content: btoa(unescape(encodeURIComponent(body)))
    };
    if (sha) payload.sha = sha;
    var put = await fetch("https://api.github.com/repos/" + REPO + "/contents/last-edit.json", {
      method: "PUT",
      headers: headers,
      body: JSON.stringify(payload)
    });
    return put.ok;
  }
  async function logText(token, kind, who) {
    if (!token || !who) return "";
    var headers = { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" };
    var current = await fetch("https://api.github.com/repos/" + REPO + "/contents/last-edit.json", { headers: headers });
    var log = {};
    if (current.ok) {
      try { log = JSON.parse(decode64((await current.json()).content)); } catch (err) { log = {}; }
    } else if (current.status !== 404) {
      return "";
    }
    log[kind] = { name: who, at: new Date().toISOString() };
    return JSON.stringify(log, null, 2) + "\n";
  }
  async function commit(token, message, files) {
    var headers = {
      Authorization: "Bearer " + token,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json"
    };
    var refRes = await fetch("https://api.github.com/repos/" + REPO + "/git/ref/heads/main", { headers: headers });
    if (!refRes.ok) return { ok: false, status: refRes.status };
    var parent = (await refRes.json()).object.sha;
    var parentRes = await fetch("https://api.github.com/repos/" + REPO + "/git/commits/" + parent, { headers: headers });
    if (!parentRes.ok) return { ok: false, status: parentRes.status };
    var base = (await parentRes.json()).tree.sha;
    var tree = [];
    for (var i = 0; i < files.length; i++) {
      if (files[i].delete) {
        tree.push({ path: files[i].path, mode: "100644", type: "blob", sha: null });
        continue;
      }
      var blobRes = await fetch("https://api.github.com/repos/" + REPO + "/git/blobs", {
        method: "POST",
        headers: headers,
        body: JSON.stringify({ content: files[i].content, encoding: files[i].encoding || "utf-8" })
      });
      if (!blobRes.ok) return { ok: false, status: blobRes.status };
      tree.push({ path: files[i].path, mode: "100644", type: "blob", sha: (await blobRes.json()).sha });
    }
    var treeRes = await fetch("https://api.github.com/repos/" + REPO + "/git/trees", {
      method: "POST",
      headers: headers,
      body: JSON.stringify({ base_tree: base, tree: tree })
    });
    if (!treeRes.ok) return { ok: false, status: treeRes.status };
    var madeRes = await fetch("https://api.github.com/repos/" + REPO + "/git/commits", {
      method: "POST",
      headers: headers,
      body: JSON.stringify({ message: message, tree: (await treeRes.json()).sha, parents: [parent] })
    });
    if (!madeRes.ok) return { ok: false, status: madeRes.status };
    var update = await fetch("https://api.github.com/repos/" + REPO + "/git/refs/heads/main", {
      method: "PATCH",
      headers: headers,
      body: JSON.stringify({ sha: (await madeRes.json()).sha })
    });
    if (!update.ok) return { ok: false, status: update.status };
    return { ok: true };
  }

  window.EditorLog = { readBox: readBox, fillBox: fillBox, setName: setName, show: show, write: write, logText: logText, commit: commit };
})();
