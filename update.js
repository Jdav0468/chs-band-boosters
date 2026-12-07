(function () {
  var REPO = "Jdav0468/chs-band-boosters";
  var KEY = "chsband-site-key";
  var MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  var data = { helpUrl: "", news: [], fundraisers: [] };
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
    var t = (el && el.innerText || "").replace(/\s+/g, " ").trim();
    if (t === "Type the day" || t === "Type the name" || t === "Type what parents should read") return "";
    return t;
  }
  function harvest() {
    document.querySelectorAll("#preview article.live").forEach(function (card) {
      var kind = card.getAttribute("data-kind");
      var id = card.getAttribute("data-id");
      var name = kind === "fund" ? "fundraisers" : "news";
      var when = plain(card.querySelector(".kicker"));
      var title = plain(card.querySelector("h3"));
      var text = plain(card.querySelector(".body"));
      if (id === "new") {
        if (!title && !text) return;
        var made = {
          id: "item-" + Date.now(),
          when: when,
          title: title || "New item",
          text: text,
          link: "",
          linkLabel: "",
          onHome: true,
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
      item.homeText = (text || title).split("\n")[0];
      if (item.cal) item.calLabel = title;
    });
  }
  function liveCard(item, kind) {
    return '<article class="card live" data-kind="' + kind + '" data-id="' + esc(item.id) + '">' +
      '<p class="kicker" contenteditable="true">' + esc(item.when) + "</p>" +
      "<h3 contenteditable=\"true\">" + esc(item.title) + "</h3>" +
      '<p class="body" contenteditable="true">' + esc(item.text) + "</p>" +
      '<p class="mini"><button type="button" class="text-btn remove">Take this off</button></p></article>';
  }
  function blankCard(kind) {
    return '<article class="card live add-card" data-kind="' + kind + '" data-id="new">' +
      '<p class="kicker" contenteditable="true">Type the day</p>' +
      "<h3 contenteditable=\"true\">Type the name</h3>" +
      '<p class="body" contenteditable="true">Type what parents should read</p></article>';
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
      (data.news || []).concat(data.fundraisers || []).forEach(function (item) { if (item.cal === key) hit = item; });
      if (hit) cells += '<div class="day mark"><b>' + d + "</b><span>" + esc(hit.calLabel || hit.title) + "</span></div>";
      else cells += '<div class="day"><b>' + d + "</b></div>";
    }
    return '<section class="section"><h2>' + MONTHS[month - 1] + " " + year + '</h2><div class="cal">' + cells + "</div></section>";
  }
  function draw() {
    var box = document.getElementById("preview");
    document.querySelectorAll(".edit-nav button").forEach(function (btn) {
      btn.classList.toggle("on", btn.getAttribute("data-view") === view);
    });
    var html = "";
    if (view === "home") {
      var cards = [];
      (data.news || []).forEach(function (item) { if (item.onHome) cards.push(liveCard(item, "news")); });
      (data.fundraisers || []).forEach(function (item) { if (item.onHome) cards.push(liveCard(item, "fund")); });
      cards.push(blankCard("news"));
      var rows = (data.news || []).map(function (item) {
        return "<div><span>" + esc(item.when) + "</span><strong>" + esc(item.title) + "</strong></div>";
      }).join("");
      html = '<div class="grid two"><section><h2>Next up</h2><div class="grid cards">' + cards.join("") +
        '</div></section><section><h2>News</h2><div class="news-list">' + rows + "</div></section></div>" + monthGrid(2026, 12);
    } else if (view === "news") {
      html = "<h2>News</h2><div class=\"grid cards\">" + (data.news || []).map(function (item) { return liveCard(item, "news"); }).join("") + blankCard("news") + "</div>";
    } else if (view === "fund") {
      html = "<h2>Fundraising</h2><div class=\"grid cards\">" + (data.fundraisers || []).map(function (item) { return liveCard(item, "fund"); }).join("") + blankCard("fund") + "</div>";
    } else {
      html = monthGrid(2026, 12) + monthGrid(2027, 1) + monthGrid(2027, 2);
    }
    box.innerHTML = html;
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
      say("Those letters did not work. Do the steps under the button, then click Save the website again.", true);
      return;
    }
    var sha = (await current.json()).sha;
    var put = await fetch("https://api.github.com/repos/" + REPO + "/contents/updates.json", {
      method: "PUT",
      headers: headers,
      body: JSON.stringify({ message: "Update the band site", content: content, sha: sha })
    });
    if (!put.ok) { say("It did not save. Wait a minute and click Save the website again.", true); return; }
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
      say("One time on this computer: follow the steps, paste the letters, then click Save the website again.", true);
      document.getElementById("key-setup").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    harvest();
    putData();
  });
  document.getElementById("forget").addEventListener("click", function () {
    localStorage.removeItem(KEY);
    document.getElementById("key-setup").hidden = false;
    say("This computer was reset. Click Save the website and follow the steps.");
  });
  document.querySelector(".edit-nav").addEventListener("click", function (event) {
    var btn = event.target.closest("button");
    if (!btn) return;
    harvest();
    view = btn.getAttribute("data-view");
    say("");
    draw();
  });
  document.getElementById("preview").addEventListener("click", function (event) {
    if (!event.target.classList.contains("remove")) return;
    var card = event.target.closest("article");
    var kind = card.getAttribute("data-kind");
    var id = card.getAttribute("data-id");
    var name = kind === "fund" ? "fundraisers" : "news";
    if (id !== "new") data[name] = data[name].filter(function (item) { return item.id !== id; });
    harvest();
    draw();
    say("Taken off. Click Save the website.");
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
  fetch("updates.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (json) {
    data = json;
    draw();
  }).catch(function () { say("The page did not load. Refresh and try again.", true); });
})();
