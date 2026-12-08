(function () {
  var REPO = "Jdav0468/chs-band-boosters";
  var KEY = "chsband-site-key";
  var MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  var PASS = "8f5a0e5308a0fa997c3bccd07e1a4db9c5bf16fd85d0b993cb1ec5c0d8e12067";
  var data = { helpUrl: "", news: [], fundraisers: [], notes: [] };
  var view = "home";

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function say(text, bad) {
    var el = document.getElementById("status");
    el.textContent = text || "";
    el.className = bad ? "status bad" : "status";
  }
  function plain(el) {
    var t = (el && el.innerText || "").replace(/\u00a0/g, " ").trim();
    if (t === "Type the day" || t === "Type the name" || t === "Type what parents should read") return "";
    return t;
  }
  function harvest() {
    document.querySelectorAll("#preview article.live").forEach(function (card) {
      var kind = card.getAttribute("data-kind");
      var id = card.getAttribute("data-id");
      var name = kind === "fund" ? "fundraisers" : kind === "note" ? "notes" : "news";
      if (!data[name]) data[name] = [];
      var when = plain(card.querySelector(".kicker"));
      var title = plain(card.querySelector("h3"));
      var text = plain(card.querySelector(".body"));
      var linkEl = card.querySelector(".f-link");
      var link = linkEl ? linkEl.value.trim() : "";
      var homeEl = card.querySelector(".f-home");
      var onHome = homeEl ? homeEl.checked : false;
      if (id === "new") {
        if (!title && !text) return;
        var made = {
          id: "item-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
          when: when,
          title: title || "New item",
          text: text,
          link: link,
          linkLabel: link ? "Open the link" : "",
          onHome: onHome,
          homeText: (text || title).split("\n")[0],
          cal: "",
          calLabel: ""
        };
        data[name].unshift(made);
        card.setAttribute("data-id", made.id);
        return;
      }
      var index = data[name].findIndex(function (row) { return row.id === id; });
      if (index < 0) return;
      var item = data[name][index];
      item.when = when;
      item.title = title;
      item.text = text;
      item.link = link;
      item.linkLabel = link ? (item.linkLabel || "Open the link") : "";
      item.onHome = onHome;
      item.homeText = (text || title).split("\n")[0];
      if (item.cal) item.calLabel = title;
    });
    document.querySelectorAll(".day.mark[data-id] span").forEach(function (span) {
      var id = span.parentNode.getAttribute("data-id");
      var label = plain(span);
      ["news", "fundraisers"].forEach(function (name) {
        var index = data[name].findIndex(function (row) { return row.id === id; });
        if (index >= 0 && label) data[name][index].calLabel = label;
      });
    });
  }
  function liveCard(item, kind) {
    return '<article class="card live" data-kind="' + kind + '" data-id="' + esc(item.id) + '">' +
      '<p class="kicker" contenteditable="true">' + esc(item.when) + "</p>" +
      "<h3 contenteditable=\"true\">" + esc(item.title) + "</h3>" +
      '<p class="body" contenteditable="true">' + esc(item.text) + "</p>" +
      (kind === "note" ? "" : '<label class="check"><input class="f-home" type="checkbox"' + (item.onHome ? " checked" : "") + "> Show this on the home page</label>") +
      '<label>Link, if you have one<input class="f-link" value="' + esc(item.link || "") + '"></label>' +
      '<p class="mini"><button type="button" class="text-btn remove">Take this off</button></p></article>';
  }
  function blankCard(kind) {
    return '<article class="card live add-card" data-kind="' + kind + '" data-id="new">' +
      '<p class="kicker" contenteditable="true">Type the day</p>' +
      "<h3 contenteditable=\"true\">Type the name</h3>" +
      '<p class="body" contenteditable="true">Type what parents should read</p>' +
      (kind === "note" ? "" : '<label class="check"><input class="f-home" type="checkbox"> Show this on the home page</label>') +
      '<label>Link, if you have one<input class="f-link" value=""></label></article>';
  }
  function monthGrid(year, month) {
    var first = new Date(year, month - 1, 1).getDay();
    var count = new Date(year, month, 0).getDate();
    var names = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
    var cells = names.map(function (n) { return '<div class="dow">' + n + "</div>"; }).join("");
    for (var b = 0; b < first; b++) cells += '<div class="day empty"></div>';
    for (var d = 1; d <= count; d++) {
      var key = year + "-" + String(month).padStart(2, "0") + "-" + String(d).padStart(2, "0");
      var hit = null;
      var extra = [];
      (data.dates || []).forEach(function (item) {
        if (item.date === key) extra.push(item.label);
      });
      (data.news || []).concat(data.fundraisers || []).forEach(function (item) { if (item.cal === key) hit = item; });
      if (hit) {
        cells += '<div class="day mark" data-id="' + esc(hit.id) + '"><b>' + d + '</b><span contenteditable="true">' + esc(hit.calLabel || hit.title) + "</span></div>";
      } else if (extra.length) {
        cells += '<div class="day mark"><b>' + d + "</b><span>" + esc(extra.join(" · ")) + "</span></div>";
      } else cells += '<div class="day"><b>' + d + "</b></div>";
    }
    return '<section class="section"><h2>' + MONTHS[month - 1] + " " + year + '</h2><div class="cal">' + cells + "</div></section>";
  }
  function draw() {
    var box = document.getElementById("preview");
    var shown = {};
    var home = [];
    (data.news || []).forEach(function (item) {
      if (!item.onHome) return;
      shown[item.id] = true;
      home.push(liveCard(item, "news"));
    });
    (data.fundraisers || []).forEach(function (item) {
      if (!item.onHome) return;
      shown[item.id] = true;
      home.push(liveCard(item, "fund"));
    });
    var news = (data.news || []).filter(function (item) { return !shown[item.id]; }).map(function (item) {
      return liveCard(item, "news");
    }).join("") + blankCard("news");
    var funds = (data.fundraisers || []).filter(function (item) { return !shown[item.id]; }).map(function (item) {
      return liveCard(item, "fund");
    }).join("") + blankCard("fund");
    var notes = (data.notes || []).map(function (item) { return liveCard(item, "note"); }).join("") + blankCard("note");
    box.innerHTML =
      '<section><h2>Next up</h2><div class="grid cards">' + home.join("") + "</div></section>" +
      '<section class="section"><h2>News</h2><p class="preview-note">Type in the empty box to add news. Click Take this off to remove it.</p><div class="grid cards">' + news + "</div></section>" +
      '<section class="section"><h2>Fundraising</h2><div class="grid cards">' + funds + "</div></section>" +
      '<section class="section"><h2>Other notes</h2><p class="preview-note">These show on the Parents page.</p><div class="grid cards">' + notes + "</div></section>" +
      '<section class="section"><h2>Calendar</h2>' +
      [[2026,7],[2026,8],[2026,9],[2026,10],[2026,11],[2026,12],[2027,1],[2027,2],[2027,3],[2027,4],[2027,5]].map(function (pair) { return monthGrid(pair[0], pair[1]); }).join("") +
      '<p class="preview-note">On the calendar, click the words in a blue square and type.</p></section>';
  }
  async function putData() {
    var token = localStorage.getItem(KEY);
    say("Saving. Please wait.");
    var body = JSON.stringify(data, null, 2) + "\n";
    var content = btoa(unescape(encodeURIComponent(body)));
    var headers = { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" };
    var current = await fetch("https://api.github.com/repos/" + REPO + "/contents/updates.json", { headers: headers });
    if (!current.ok) {
      localStorage.removeItem(KEY);
      document.getElementById("key-setup").hidden = false;
      say("Those letters did not work. Do the steps under the button, then click Save again.", true);
      return;
    }
    var sha = (await current.json()).sha;
    var put = await fetch("https://api.github.com/repos/" + REPO + "/contents/updates.json", {
      method: "PUT",
      headers: headers,
      body: JSON.stringify({ message: "Update the band site", content: content, sha: sha })
    });
    if (!put.ok) { say("It did not save. Wait a minute and click Save again.", true); return; }
    document.getElementById("key-setup").hidden = true;
    say("Saved. The website will show it in about a minute.");
    draw();
  }
  document.getElementById("save-all").addEventListener("click", function () {
    var typed = document.getElementById("token").value.trim();
    if (typed) {
      localStorage.setItem(KEY, typed);
      document.getElementById("token").value = "";
    }
    if (!localStorage.getItem(KEY)) {
      document.getElementById("key-setup").hidden = false;
      say("One time on this computer: follow the steps, paste the letters, then click Save again.", true);
      document.getElementById("key-setup").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    harvest();
    putData();
  });
  document.getElementById("forget").addEventListener("click", function () {
    localStorage.removeItem(KEY);
    document.getElementById("key-setup").hidden = false;
    say("This computer was reset. Click Save and follow the steps.");
  });
  document.getElementById("preview").addEventListener("click", function (event) {
    if (!event.target.classList.contains("remove")) return;
    var card = event.target.closest("article");
    var kind = card.getAttribute("data-kind");
    var id = card.getAttribute("data-id");
    var name = kind === "fund" ? "fundraisers" : kind === "note" ? "notes" : "news";
    if (id !== "new") data[name] = data[name].filter(function (item) { return item.id !== id; });
    harvest();
    draw();
    say("Taken off. Click Save.");
  });
  document.getElementById("preview").addEventListener("focusin", function (event) {
    var t = event.target;
    if (!t || t.getAttribute("contenteditable") !== "true") return;
    var words = ["Type the day", "Type the name", "Type what parents should read"];
    if (words.indexOf((t.innerText || "").trim()) < 0) return;
    var range = document.createRange();
    range.selectNodeContents(t);
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  });
  function hex(buf) {
    return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }
  function unlock() {
    document.getElementById("gate").hidden = true;
    document.getElementById("ready").hidden = false;
    localStorage.setItem("chsband-edit-ok", "1");
    if (data.news) draw();
  }
  document.getElementById("gate-go").addEventListener("click", function () {
    var pw = document.getElementById("gate-pw").value;
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(pw)).then(function (buf) {
      if (hex(buf) === PASS) unlock();
      else {
        var el = document.getElementById("gate-status");
        el.textContent = "That password is not right. Look on the Logins sheet.";
        el.className = "status bad";
      }
    });
  });
  document.getElementById("gate-pw").addEventListener("keydown", function (event) {
    if (event.key === "Enter") document.getElementById("gate-go").click();
  });
  if (localStorage.getItem("chsband-edit-ok")) unlock();
  fetch("updates.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (json) {
    data = json;
    if (!data.notes) data.notes = [];
    if (!document.getElementById("ready").hidden) draw();
  }).catch(function () { say("The page did not load. Refresh and try again.", true); });
})();
