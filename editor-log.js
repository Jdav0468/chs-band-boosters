(function () {
  var NAME = "chsband-editor-name";
  var REPO = "Jdav0468/chs-band-boosters";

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
    el.innerHTML = [line("website change", log.website), line("paper change", log.papers)].map(escapeHtml).join("<br>");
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

  window.EditorLog = { readBox: readBox, fillBox: fillBox, setName: setName, show: show, write: write };
})();
