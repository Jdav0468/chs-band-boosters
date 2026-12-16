(function () {
  var REPO = "chsbandboosters/chs-band-boosters";
  var KEY = "chsband-site-key";
  var PASS = "f5d8bc512525869da95598b9cdf947bd36f8708b6f7bd01a8278c43c53ad728a";
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var data = { dates: [] };
  var loadedCanon = "";
  function canon(text) {
    try { return JSON.stringify(JSON.parse(text)); } catch (err) { return ""; }
  }
  function decode64(b64) {
    return decodeURIComponent(escape(atob(String(b64).replace(/\s/g, ""))));
  }

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      if (c === "&") return "&" + "amp;";
      if (c === "<") return "&" + "lt;";
      if (c === ">") return "&" + "gt;";
      if (c === '"') return "&" + "quot;";
      return "&" + "#39;";
    });
  }
  function say(text, bad) {
    var el = document.getElementById("status");
    el.textContent = text || "";
    el.className = bad ? "status bad" : "status";
  }
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function pretty(date) {
    var parts = String(date || "").split("-");
    if (parts.length !== 3) return date;
    return MONTHS[Number(parts[1]) - 1] + " " + Number(parts[2]) + ", " + parts[0];
  }
  function weekday(date) {
    var parts = String(date || "").split("-");
    if (parts.length !== 3) return "";
    var names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    return names[new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).getDay()];
  }
  function rows() {
    var map = {};
    var list = [];
    function slot(date, label) {
      var key = date + "\n" + label;
      if (!map[key]) {
        map[key] = { date: date, label: label, detail: "", news: [], funds: [] };
        list.push(map[key]);
      }
      return map[key];
    }
    (data.dates || []).forEach(function (item) {
      if (item.date && item.label) slot(item.date, item.label);
    });
    (data.news || []).forEach(function (item) {
      if (!item.cal) return;
      var row = slot(item.cal, item.calLabel || item.title || "Event");
      row.news.push(item.id);
      if (!row.detail && item.homeText) row.detail = item.homeText;
    });
    (data.fundraisers || []).forEach(function (item) {
      if (!item.cal) return;
      var row = slot(item.cal, item.calLabel || item.title || "Event");
      row.funds.push(item.id);
      if (!row.detail && item.homeText) row.detail = item.homeText;
    });
    list.sort(function (a, b) {
      if (a.date === b.date) return String(a.label).localeCompare(String(b.label));
      return a.date < b.date ? -1 : 1;
    });
    return list;
  }
  function card(item) {
    var more = item.detail || item.news.length || item.funds.length
      ? '<label>Time and place for parents<input class="f-detail" type="text" value="' + esc(item.detail) + '"></label>'
      : "";
    return '<article class="key-box" data-date="' + esc(item.date) + '" data-label="' + esc(item.label) + '">' +
      '<label>Date<input class="f-date" type="date" value="' + esc(item.date) + '"></label>' +
      '<label>Name and time<input class="f-label" type="text" value="' + esc(item.label) + '"></label>' +
      more +
      '<div class="date-actions"><button type="button" class="gold-btn" data-save>Save this date</button>' +
      '<button type="button" class="text-btn" data-remove>Remove</button></div></article>';
  }
  var pickedDay = "";
  function endParts() {
    var match = String(data.calendarEnd || "2027-05").match(/^(\d{4})-(\d{2})$/);
    if (!match) return [2027, 5];
    var year = Number(match[1]);
    var month = Number(match[2]);
    if (year < 2026 || month < 1 || month > 12) return [2027, 5];
    return [year, month];
  }
  function pushEnd(count) {
    var end = endParts();
    var year = end[0];
    var month = end[1] + count;
    while (month > 12) { month -= 12; year += 1; }
    data.calendarEnd = year + "-" + String(month).padStart(2, "0");
  }
  function pushSchoolYear() {
    var end = endParts();
    var year = end[1] < 5 ? end[0] : end[0] + 1;
    data.calendarEnd = year + "-05";
  }
  function laterBox() {
    var end = endParts();
    return '<section class="key-box" id="later-months"><h2>Later months</h2><p>The calendar goes through ' +
      MONTHS[end[1] - 1] + " " + end[0] + ".</p>" +
      '<p class="mini"><button type="button" class="gold-btn" id="add-month">Add the next month</button> <button type="button" class="text-btn" id="add-year">Add the next school year</button></p></section>';
  }
  function monthList() {
    var end = endParts();
    rows().forEach(function (item) {
      if (!/^\d{4}-\d{2}/.test(item.date || "")) return;
      var year = Number(item.date.slice(0, 4));
      var month = Number(item.date.slice(5, 7));
      if (year > end[0] || (year === end[0] && month > end[1])) end = [year, month];
    });
    var pairs = [];
    var year = 2026;
    var month = 7;
    var guard = 0;
    while ((year < end[0] || (year === end[0] && month <= end[1])) && guard < 120) {
      pairs.push([year, month]);
      month += 1;
      if (month > 12) { month = 1; year += 1; }
      guard += 1;
    }
    rows().forEach(function (item) {
      if (!/^\d{4}-\d{2}/.test(item.date || "")) return;
      var y = Number(item.date.slice(0, 4));
      var m = Number(item.date.slice(5, 7));
      if (y < 2026) return;
      if (!pairs.some(function (pair) { return pair[0] === y && pair[1] === m; })) pairs.push([y, m]);
    });
    pairs.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var now = new Date();
    var year = now.getFullYear();
    var month = now.getMonth() + 1;
    var later = [];
    var earlier = [];
    pairs.forEach(function (pair) {
      if (pair[0] > year || (pair[0] === year && pair[1] >= month)) later.push(pair);
      else earlier.push(pair);
    });
    return later.concat(earlier);
  }
  function monthGrid(year, month) {
    var first = new Date(year, month - 1, 1).getDay();
    var count = new Date(year, month, 0).getDate();
    var names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    var cells = names.map(function (name) { return '<div class="dow">' + name + "</div>"; }).join("");
    for (var blank = 0; blank < first; blank++) cells += '<div class="day empty"></div>';
    for (var day = 1; day <= count; day++) {
      var key = year + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
      var labels = rows().filter(function (item) { return item.date === key; }).map(function (item) { return item.label; });
      var cls = "day can-edit" + (labels.length ? " mark" : "") + (key === pickedDay ? " picked" : "");
      cells += '<button type="button" class="' + cls + '" data-date="' + key + '"><b>' + day + "</b>" +
        (labels.length ? "<span>" + esc(labels.join(" · ")) + "</span>" : "") + "</button>";
    }
    return '<section class="section"><h2>' + MONTHS[month - 1] + " " + year + '</h2><div class="cal">' + cells + "</div></section>";
  }
  function loose(a, b) {
    a = String(a || "").toLowerCase().replace(/\s+/g, " ").trim();
    b = String(b || "").toLowerCase().replace(/\s+/g, " ").trim();
    if (!a || !b) return false;
    return a === b || a.indexOf(b) !== -1 || b.indexOf(a) !== -1;
  }
  function dayBox() {
    if (!pickedDay) return '<p class="preview-note">Click a day. Change the date or the words, or type a new one. Then click Save this date.</p>';
    var items = rows().filter(function (item) { return item.date === pickedDay; });
    var seen = [];
    items = items.filter(function (item) {
      var covered = seen.some(function (label) { return loose(label, item.label); });
      if (covered) return false;
      seen.push(item.label);
      return true;
    });
    var body = items.map(function (item) {
      return '<div class="day-row" data-date="' + esc(item.date) + '" data-label="' + esc(item.label) + '">' +
        '<label>Date<input class="day-date" type="date" value="' + esc(item.date) + '"></label>' +
        '<label>What the calendar says<input class="day-name" value="' + esc(item.label) + '"></label>' +
        '<p class="mini"><button type="button" class="gold-btn" data-save>Save this date</button> <button type="button" class="text-btn" data-remove>Take this off</button></p></div>';
    }).join("");
    return '<section class="key-box" id="day-edit"><h2>' + esc(weekday(pickedDay) + ", " + pretty(pickedDay)) + "</h2>" +
      (body || "<p>Nothing is on this day yet.</p>") +
      '<label>Add something on this day<input id="day-new" placeholder="Jazz Lab 6:30 AM"></label>' +
      '<button type="button" class="gold-btn" id="day-add">Add it to this day</button></section>';
  }
  function draw() {
    document.getElementById("date-list").innerHTML = dayBox() + laterBox() + monthList().map(function (pair) {
      return monthGrid(pair[0], pair[1]);
    }).join("");
  }
  function itemById(list, id) {
    return (list || []).filter(function (item) { return item.id === id; })[0];
  }
  function moveDate(oldDate, oldLabel, newDate, newLabel) {
    (data.dates || []).forEach(function (item) {
      if (item.date === oldDate && item.label === oldLabel) {
        item.date = newDate;
        item.label = newLabel;
      }
    });
  }
  function touchStory(item, oldDate, newDate, newLabel, detail) {
    item.cal = newDate;
    item.calLabel = newLabel;
    if (detail) item.homeText = detail;
    var oldPretty = pretty(oldDate);
    var newPretty = pretty(newDate);
    if (item.when && oldPretty && item.when.indexOf(oldPretty) !== -1 && oldDate !== newDate) {
      item.when = item.when.split(oldPretty).join(newPretty);
    } else if (oldDate !== newDate && /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),/.test(item.when || "")) {
      item.when = weekday(newDate) + ", " + newPretty;
    }
  }
  function apply(oldDate, oldLabel, newDate, newLabel, detail, remove) {
    var row = rows().filter(function (item) { return item.date === oldDate && item.label === oldLabel; })[0];
    if (!row) return;
    if (remove) {
      data.dates = (data.dates || []).filter(function (item) { return !(item.date === oldDate && item.label === oldLabel); });
      row.news.forEach(function (id) {
        var item = itemById(data.news, id);
        if (item) { item.cal = ""; item.calLabel = ""; }
      });
      row.funds.forEach(function (id) {
        var item = itemById(data.fundraisers, id);
        if (item) { item.cal = ""; item.calLabel = ""; }
      });
      return;
    }
    moveDate(oldDate, oldLabel, newDate, newLabel);
    row.news.forEach(function (id) {
      var item = itemById(data.news, id);
      if (item) touchStory(item, oldDate, newDate, newLabel, detail);
    });
    row.funds.forEach(function (id) {
      var item = itemById(data.fundraisers, id);
      if (item) touchStory(item, oldDate, newDate, newLabel, detail);
    });
  }
  function unlock() {
    localStorage.setItem("chsband-director-ok", "1");
    localStorage.setItem("chsband-edit-ok", "1");
    location.href = "update.html#calendar";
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

  function icsEsc(text) {
    return String(text || "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
  }
  function icsClock(text) {
    var match = String(text || "").trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
    if (!match) return null;
    return { h: Number(match[1]), m: Number(match[2] || 0), ap: (match[3] || "").toLowerCase() };
  }
  function icsApply(part, ap) {
    var h = part.h;
    var mi = part.m;
    if (!ap) return null;
    if (ap === "pm" && h < 12) h += 12;
    if (ap === "am" && h === 12) h = 0;
    if (h > 23 || mi > 59) return null;
    return { h: h, m: mi };
  }
  function icsOne(text) {
    var parts = String(text || "").trim().split(/\s*(?:-|–|—|to)\s*/);
    var start = icsClock(parts[0]);
    if (!start) return null;
    if (parts.length === 1) {
      var only = icsApply(start, start.ap);
      if (!only) return null;
      return { sh: only.h, sm: only.m, open: true };
    }
    var end = icsClock(parts[1]);
    if (!end) return null;
    var sap = start.ap || end.ap;
    var eap = end.ap || sap;
    var a = icsApply(start, sap);
    var b = icsApply(end, eap);
    if (!a || !b) return null;
    return { sh: a.h, sm: a.m, eh: b.h, em: b.m, next: b.h * 60 + b.m <= a.h * 60 + a.m, open: false };
  }
  function icsRanges(time) {
    var text = String(time || "").trim();
    if (!text || /^(all day|tbd|time not set)$/i.test(text)) return [];
    var chunks = text.split(/\s+and\s+/i);
    var out = [];
    for (var i = 0; i < chunks.length; i++) {
      var got = icsOne(chunks[i]);
      if (!got) return [];
      out.push(got);
    }
    return out;
  }
  function icsWords(text) {
    return String(text || "").toLowerCase().match(/[a-z0-9]+/g) || [];
  }
  function icsCovered(label, existing) {
    var words = icsWords(label);
    if (!words.length) return false;
    for (var i = 0; i < existing.length; i++) {
      var other = icsWords(existing[i]);
      if (!other.length) continue;
      var wordsIn = words.every(function (word) { return other.indexOf(word) !== -1; });
      var otherIn = other.every(function (word) { return words.indexOf(word) !== -1; });
      if (wordsIn || otherIn) return true;
    }
    return false;
  }
  function icsStamp(date, h, m) {
    var parts = date.split("-");
    var utc = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), h, m));
    var month = Number(parts[1]);
    var day = Number(parts[2]);
    var year = Number(parts[0]);
    function nthSunday(n, mon) {
      var first = new Date(Date.UTC(year, mon - 1, 1)).getUTCDay();
      return 1 + ((7 - first) % 7) + (n - 1) * 7;
    }
    var dstStart = nthSunday(2, 3);
    var dstEnd = nthSunday(1, 11);
    var key = month * 100 + day;
    var dst = key > 300 + dstStart && key < 1100 + dstEnd;
    if (month === 3 && day === dstStart) dst = h >= 3;
    if (month === 11 && day === dstEnd) dst = h < 2;
    utc.setUTCMinutes(utc.getUTCMinutes() + (dst ? 5 : 6) * 60);
    return utc.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  }
  function calendarIcs(source) {
    var events = [];
    (source.dates || []).forEach(function (item) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date || "") || !item.label) return;
      events.push({ date: item.date, label: item.label, time: item.time || "", location: item.location || "", note: item.note || "", school: !!item.school });
    });
    function addStory(item) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(item.cal || "")) return;
      var label = item.calLabel || item.title || "";
      if (!label) return;
      var detail = item.calNote || item.homeText || "";
      var same = events.filter(function (ev) { return ev.date === item.cal; });
      var covered = null;
      for (var i = 0; i < same.length; i++) {
        if (icsCovered(label, [same[i].label])) { covered = same[i]; break; }
      }
      if (covered) {
        if (!covered.time && item.calTime) covered.time = item.calTime;
        if (!covered.location && item.calLocation) covered.location = item.calLocation;
        if (!covered.note && detail) covered.note = detail;
        return;
      }
      events.push({ date: item.cal, label: label, time: item.calTime || "", location: item.calLocation || "", note: detail, school: false });
    }
    (source.news || []).forEach(addStory);
    (source.fundraisers || []).forEach(addStory);
    var lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//CHS Band Boosters//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "X-WR-CALNAME:CHS Band Boosters",
      "X-WR-TIMEZONE:America/Chicago",
      "REFRESH-INTERVAL;VALUE=DURATION:PT12H",
      "X-PUBLISHED-TTL:PT12H",
      "BEGIN:VTIMEZONE",
      "TZID:America/Chicago",
      "X-LIC-LOCATION:America/Chicago",
      "BEGIN:DAYLIGHT",
      "TZOFFSETFROM:-0600",
      "TZOFFSETTO:-0500",
      "TZNAME:CDT",
      "DTSTART:19700308T020000",
      "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU",
      "END:DAYLIGHT",
      "BEGIN:STANDARD",
      "TZOFFSETFROM:-0500",
      "TZOFFSETTO:-0600",
      "TZNAME:CST",
      "DTSTART:19701101T020000",
      "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU",
      "END:STANDARD",
      "END:VTIMEZONE"
    ];
    var stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    var seen = {};
    events.sort(function (a, b) {
      if (a.date === b.date) return String(a.label).localeCompare(String(b.label));
      return a.date < b.date ? -1 : 1;
    });
    events.forEach(function (ev) {
      var slots = icsRanges(ev.time);
      var pieces = slots.length ? slots : [null];
      pieces.forEach(function (slot) {
        var slug = String(ev.label).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "event";
        var base = ev.date + "-" + (ev.school ? "school-" : "chs-band-") + slug;
        var uid = base + "@centralbandboosters.org";
        var n = 2;
        while (seen[uid]) { uid = base + "-" + n + "@centralbandboosters.org"; n += 1; }
        seen[uid] = true;
        lines.push("BEGIN:VEVENT");
        lines.push("UID:" + uid);
        lines.push("DTSTAMP:" + stamp);
        if (slot) {
          function icsLocal(date, h, m) {
            return date.replace(/-/g, "") + "T" + String(h).padStart(2, "0") + String(m).padStart(2, "0") + "00";
          }
          lines.push("DTSTART;TZID=America/Chicago:" + icsLocal(ev.date, slot.sh, slot.sm));
          if (!slot.open) {
            var endDate = ev.date;
            var eh = slot.eh;
            var em = slot.em;
            if (slot.next || eh * 60 + em <= slot.sh * 60 + slot.sm) {
              var parts = ev.date.split("-");
              var next = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + 1));
              endDate = next.toISOString().slice(0, 10);
            }
            lines.push("DTEND;TZID=America/Chicago:" + icsLocal(endDate, eh, em));
          }
        } else {
          var ymd = ev.date.replace(/-/g, "");
          var parts = ev.date.split("-");
          var nextDay = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + 1));
          lines.push("DTSTART;VALUE=DATE:" + ymd);
          lines.push("DTEND;VALUE=DATE:" + nextDay.toISOString().slice(0, 10).replace(/-/g, ""));
        }
        lines.push("SUMMARY:" + icsEsc((ev.school ? "School: " : "CHS Band: ") + ev.label));
        if (ev.location && !/^(tbd|none|n\/a)$/i.test(String(ev.location).trim())) lines.push("LOCATION:" + icsEsc(ev.location));
        if (ev.note) lines.push("DESCRIPTION:" + icsEsc(ev.note));
        lines.push("URL:https://centralbandboosters.org/calendar.html?d=" + ev.date);
        lines.push("END:VEVENT");
      });
    });
    lines.push("END:VCALENDAR");
    function icsFoldAll(list) {
      var out = [];
      list.forEach(function (line) {
        var s = String(line);
        if (s.length <= 75) { out.push(s); return; }
        out.push(s.slice(0, 75));
        var rest = s.slice(75);
        while (rest.length > 74) {
          out.push(" " + rest.slice(0, 74));
          rest = rest.slice(74);
        }
        if (rest) out.push(" " + rest);
      });
      return out;
    }
    return icsFoldAll(lines).join("\r\n") + "\r\n";
  }

  function ics() {
    return calendarIcs(data);
  }
  async function save() {
    var typed = document.getElementById("token").value.trim();
    if (typed) {
      localStorage.setItem(KEY, typed);
      document.getElementById("token").value = "";
    }
    if (!localStorage.getItem(KEY)) {
      document.getElementById("key-setup").hidden = false;
      say("One time on this computer: follow the steps, paste the letters, then click Save this date again.", true);
      document.getElementById("key-setup").scrollIntoView({ behavior: "smooth", block: "start" });
      return false;
    }
    if (window.EditorLog && !EditorLog.readBox()) {
      say("Type your name so we know who saved this.", true);
      var nameBox = document.getElementById("editor-name");
      if (nameBox) nameBox.focus();
      return false;
    }
    say("Saving. Please wait.");
    var token = localStorage.getItem(KEY);
    var headers = { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" };
    var body = JSON.stringify(data, null, 2) + "\n";
    var current = await fetch("https://api.github.com/repos/" + REPO + "/contents/updates.json", { headers: headers });
    if (!current.ok) {
      localStorage.removeItem(KEY);
      document.getElementById("key-setup").hidden = false;
      say("Those letters did not work. Do the steps, then click Save this date again.", true);
      return false;
    }
    var file = await current.json();
    var remote = decode64(file.content);
    if (loadedCanon && canon(remote) !== loadedCanon) {
      say("Someone else saved while this page was open. Refresh this page, then make the change again.", true);
      return false;
    }
    var who = window.EditorLog ? EditorLog.readBox() : "";
    var files = [
      { path: "updates.json", content: body },
      { path: "band-calendar.ics", content: ics() }
    ];
    if (who && window.EditorLog && EditorLog.logText) {
      var log = await EditorLog.logText(token, "website", who);
      if (log) files.push({ path: "last-edit.json", content: log });
    }
    var saved = window.EditorLog && EditorLog.commit
      ? await EditorLog.commit(token, "Update the band calendar" + (who ? " (" + who + ")" : ""), files)
      : { ok: false, status: 0 };
    if (!saved.ok) {
      if (saved.status === 401) {
        localStorage.removeItem(KEY);
        document.getElementById("key-setup").hidden = false;
        say("Those letters did not work. Do the steps, then click Save this date again.", true);
      } else if (saved.status === 422 || saved.status === 409) {
        say("Someone else saved while this page was open. Refresh this page, then make the change again.", true);
      } else {
        say("It did not save. Wait a minute and try again.", true);
      }
      return false;
    }
    loadedCanon = canon(body);
    document.getElementById("key-setup").hidden = true;
    if (window.EditorLog) EditorLog.show();
    say("Saved" + (who ? " by " + who : "") + ". The website will show it in about a minute.");
    draw();
    return true;
  }
  document.getElementById("date-list").addEventListener("click", function (event) {
    if (event.target.id === "add-month" || event.target.id === "add-year") {
      if (event.target.id === "add-month") pushEnd(1);
      else pushSchoolYear();
      save();
      return;
    }
    var dayBtn = event.target.closest("button.day");
    if (dayBtn && dayBtn.getAttribute("data-date")) {
      pickedDay = dayBtn.getAttribute("data-date");
      draw();
      var open = document.getElementById("day-edit");
      if (open) open.scrollIntoView({ behavior: "smooth", block: "start" });
      var firstName = document.querySelector("#day-edit .day-name");
      var typed = document.getElementById("day-new");
      if (firstName) {
        firstName.focus();
        firstName.select();
      } else if (typed) typed.focus();
      return;
    }
    if (event.target.id === "day-add") {
      var name = (document.getElementById("day-new").value || "").trim();
      if (!pickedDay) return;
      if (!name) { say("Type the name and time.", true); return; }
      var same = (data.dates || []).some(function (item) { return item.date === pickedDay && item.label === name; });
      if (!same) data.dates.push({ date: pickedDay, label: name });
      save();
      return;
    }
    var card = event.target.closest(".day-row");
    if (!card) return;
    var oldDate = card.getAttribute("data-date");
    var oldLabel = card.getAttribute("data-label");
    if (event.target.closest("[data-remove]")) {
      apply(oldDate, oldLabel, "", "", "", true);
      data.dates = (data.dates || []).filter(function (entry) {
        return !(entry.date === oldDate && loose(entry.label, oldLabel));
      });
      save();
      return;
    }
    if (!event.target.closest("[data-save]")) return;
    var nextDate = (card.querySelector(".day-date").value || "").trim();
    var next = (card.querySelector(".day-name").value || "").trim();
    if (!nextDate) { say("Pick the date.", true); return; }
    if (!next) { say("Type what the calendar should say.", true); return; }
    apply(oldDate, oldLabel, nextDate, next, "", false);
    (data.dates || []).forEach(function (entry) {
      if (entry.date === oldDate && loose(entry.label, oldLabel) && entry.label !== next) {
        entry.date = nextDate;
        entry.label = next;
      }
    });
    pickedDay = nextDate;
    save();
  });
  document.getElementById("gate-go").addEventListener("click", function () {
    var nameField = document.getElementById("editor-name");
    var who = nameField ? nameField.value.trim() : "";
    var el = document.getElementById("gate-status");
    if (!who) {
      el.textContent = "Type your name, then log in.";
      el.className = "status bad";
      if (nameField) nameField.focus();
      return;
    }
    if (window.EditorLog) EditorLog.setName(who);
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
  fetch("updates.json?v=46", { cache: "no-store" }).then(function (r) { return r.text(); }).then(function (text) {
    loadedCanon = canon(text);
    data = JSON.parse(text);
    if (!data.dates) data.dates = [];
    if (!document.getElementById("ready").hidden) draw();
  });
})();
