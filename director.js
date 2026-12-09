(function () {
  var REPO = "Jdav0468/chs-band-boosters";
  var KEY = "chsband-site-key";
  var PASS = "ae0335e3ec0514512909c34d2861bba3cd9456e107b04d4756a3cd7106a1418e";
  var data = { dates: [] };

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&", "<": "<", ">": ">", '"': """, "'": "&#39;" }[c];
    });
  }
  function say(text, bad) {
    var el = document.getElementById("status");
    el.textContent = text || "";
    el.className = bad ? "status bad" : "status";
  }
  function pretty(date) {
    var parts = String(date || "").split("-");
    if (parts.length !== 3) return date;
    var names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    return names[Number(parts[1]) - 1] + " " + Number(parts[2]) + ", " + parts[0];
  }
  function draw() {
    var list = (data.dates || []).slice().sort(function (a, b) {
      if (a.date === b.date) return String(a.label).localeCompare(String(b.label));
      return a.date < b.date ? -1 : 1;
    });
    document.getElementById("date-list").innerHTML = list.map(function (item, index) {
      return '<article class="card"><p class="kicker">' + esc(pretty(item.date)) + "</p><h3>" + esc(item.label) +
        '</h3><p class="mini"><button type="button" class="text-btn" data-remove="' + index + '">Remove</button></p></article>';
    }).join("");
  }
  function unlock() {
    document.getElementById("gate").hidden = true;
    document.getElementById("ready").hidden = false;
    localStorage.setItem("chsband-director-ok", "1");
    draw();
  }
  function hex(buf) {
    return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }
  function slug(s) {
    return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "event";
  }
  function stamp() {
    return new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  }
  function nextDay(date) {
    var parts = date.split("-");
    var d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + 1));
    return d.toISOString().slice(0, 10).replace(/-/g, "");
  }
  function ics() {
    var lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//CHS Band Boosters//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "X-WR-CALNAME:CHS Band Boosters",
      "X-WR-TIMEZONE:America/Chicago",
      "REFRESH-INTERVAL;VALUE=DURATION:PT12H",
      "X-PUBLISHED-TTL:PT12H"
    ];
    var seen = {};
    function add(date, label) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !label) return;
      var id = date + "-chs-band-" + slug(label);
      if (seen[id]) return;
      seen[id] = true;
      lines.push("BEGIN:VEVENT");
      lines.push("UID:" + id + "@centralbandboosters.org");
      lines.push("DTSTAMP:" + stamp());
      lines.push("DTSTART;VALUE=DATE:" + date.replace(/-/g, ""));
      lines.push("DTEND;VALUE=DATE:" + nextDay(date));
      lines.push("SUMMARY:CHS Band: " + String(label).replace(/[,;\\]/g, " "));
      lines.push("END:VEVENT");
    }
    (data.dates || []).forEach(function (item) { add(item.date, item.label); });
    (data.news || []).forEach(function (item) { if (item.cal) add(item.cal, item.calLabel || item.title); });
    (data.fundraisers || []).forEach(function (item) { if (item.cal) add(item.cal, item.calLabel || item.title); });
    lines.push("END:VCALENDAR");
    return lines.join("\r\n") + "\r\n";
  }
  async function putFile(path, text, message) {
    var token = localStorage.getItem(KEY);
    var headers = { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" };
    var content = btoa(unescape(encodeURIComponent(text)));
    var current = await fetch("https://api.github.com/repos/" + REPO + "/contents/" + path, { headers: headers });
    if (!current.ok) {
      localStorage.removeItem(KEY);
      document.getElementById("key-setup").hidden = false;
      say("Those letters did not work. Do the steps, then click Add this date again.", true);
      return false;
    }
    var sha = (await current.json()).sha;
    var put = await fetch("https://api.github.com/repos/" + REPO + "/contents/" + path, {
      method: "PUT",
      headers: headers,
      body: JSON.stringify({ message: message, content: content, sha: sha })
    });
    if (!put.ok) {
      say("It did not save. Wait a minute and try again.", true);
      return false;
    }
    return true;
  }
  async function save() {
    var typed = document.getElementById("token").value.trim();
    if (typed) {
      localStorage.setItem(KEY, typed);
      document.getElementById("token").value = "";
    }
    if (!localStorage.getItem(KEY)) {
      document.getElementById("key-setup").hidden = false;
      say("One time on this computer: follow the steps, paste the letters, then click Add this date again.", true);
      document.getElementById("key-setup").scrollIntoView({ behavior: "smooth", block: "start" });
      return false;
    }
    say("Saving. Please wait.");
    var body = JSON.stringify(data, null, 2) + "\n";
    if (!await putFile("updates.json", body, "Add a band date")) return false;
    if (!await putFile("band-calendar.ics", ics(), "Update the band calendar file")) return false;
    document.getElementById("key-setup").hidden = true;
    say("Saved. The website will show it in about a minute.");
    return true;
  }
  document.getElementById("add-date").addEventListener("click", function () {
    var date = document.getElementById("event-date").value;
    var name = document.getElementById("event-name").value.trim();
    if (!date) { say("Pick the date.", true); return; }
    if (!name) { say("Type what parents should see.", true); return; }
    var same = (data.dates || []).some(function (item) { return item.date === date && item.label === name; });
    if (!same) data.dates.push({ date: date, label: name });
    draw();
    save();
  });
  document.getElementById("date-list").addEventListener("click", function (event) {
    var button = event.target.closest("[data-remove]");
    if (!button) return;
    var index = Number(button.getAttribute("data-remove"));
    var list = (data.dates || []).slice().sort(function (a, b) {
      if (a.date === b.date) return String(a.label).localeCompare(String(b.label));
      return a.date < b.date ? -1 : 1;
    });
    var item = list[index];
    if (!item) return;
    data.dates = data.dates.filter(function (row) { return !(row.date === item.date && row.label === item.label); });
    draw();
    save();
  });
  document.getElementById("gate-go").addEventListener("click", function () {
    var pw = document.getElementById("gate-pw").value;
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(pw)).then(function (buf) {
      if (hex(buf) === PASS) unlock();
      else {
        var el = document.getElementById("gate-status");
        el.textContent = "That password is not right. Use the director password from the Logins sheet.";
        el.className = "status bad";
      }
    });
  });
  document.getElementById("gate-pw").addEventListener("keydown", function (event) {
    if (event.key === "Enter") document.getElementById("gate-go").click();
  });
  if (localStorage.getItem("chsband-director-ok")) unlock();
  fetch("updates.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (json) {
    data = json;
    if (!data.dates) data.dates = [];
    if (!document.getElementById("ready").hidden) draw();
  });
})();
