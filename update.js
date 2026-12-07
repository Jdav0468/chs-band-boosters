(function () {
  var REPO = "Jdav0468/chs-band-boosters";
  var KEY = "chsband-site-key";
  var MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  var data = { helpUrl: "", news: [], fundraisers: [] };
  var view = "home";
  var editing = null;

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function say(text, bad) {
    var el = document.getElementById("status");
    el.textContent = text;
    el.className = bad ? "status bad" : "status";
  }

  function showReady() {
    var has = !!localStorage.getItem(KEY);
    document.getElementById("key-setup").hidden = has;
    document.getElementById("ready").hidden = !has;
  }

  function listFor(kind) {
    return kind === "fund" ? data.fundraisers : data.news;
  }

  function findItem(kind, id) {
    return listFor(kind).filter(function (item) { return item.id === id; })[0];
  }

  function formCard(item, kind) {
    var onCal = !!item.cal;
    return '<article class="card">' +
      '<label>The date line<input class="f-when" value="' + esc(item.when) + '"></label>' +
      '<label>The title<input class="f-title" value="' + esc(item.title) + '"></label>' +
      '<label>What parents read<textarea class="f-text" rows="4">' + esc(item.text) + '</textarea></label>' +
      '<label class="check"><input class="f-home" type="checkbox"' + (item.onHome ? " checked" : "") + '> Show this on the home page</label>' +
      '<label class="check"><input class="f-cal" type="checkbox"' + (onCal ? " checked" : "") + '> Show this on the calendar</label>' +
      '<label>Calendar day<input class="f-day" type="date" value="' + esc(item.cal) + '"></label>' +
      '<label>Words on the calendar square<input class="f-label" value="' + esc(item.calLabel) + '"></label>' +
      '<p><button type="button" class="gold-btn save-one">Save this</button> ' +
      '<button type="button" class="text-btn cancel">Leave it</button> ' +
      (item.id ? '<button type="button" class="text-btn remove">Remove this</button>' : '') +
      '</p></article>';
  }

  function viewCard(item, kind) {
    if (editing && editing.kind === kind && editing.id === item.id) return formCard(item, kind);
    return '<article class="card"><p class="kicker">' + esc(item.when) + '</p><h3>' + esc(item.title) +
      '</h3><p>' + esc(item.text) + '</p><button type="button" class="change" data-edit="' + kind + ':' + esc(item.id) + '">Change this</button></article>';
  }

  function addCard(kind) {
    if (editing && editing.kind === kind && editing.id === "new") return formCard({ when:"", title:"", text:"", onHome:true, cal:"", calLabel:"", id:"" }, kind);
    var word = kind === "fund" ? "Add a fundraiser here" : "Add something here";
    return '<article class="card add-card"><button type="button" data-add="' + kind + '">' + word + '</button></article>';
  }

  function monthGrid(year, month) {
    var first = new Date(year, month - 1, 1).getDay();
    var count = new Date(year, month, 0).getDate();
    var names = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
    var cells = names.map(function (n) { return '<div class="dow">' + n + '</div>'; }).join("");
    for (var b = 0; b < first; b++) cells += '<div class="day empty"></div>';
    for (var d = 1; d <= count; d++) {
      var key = year + "-" + String(month).padStart(2, "0") + "-" + String(d).padStart(2, "0");
      var hit = null;
      var hitKind = "";
      (data.news || []).forEach(function (item) { if (item.cal === key) { hit = item; hitKind = "news"; } });
      (data.fundraisers || []).forEach(function (item) { if (item.cal === key) { hit = item; hitKind = "fund"; } });
      if (hit) {
        cells += '<button type="button" class="day mark can-edit" data-edit="' + hitKind + ':' + esc(hit.id) + '"><b>' + d + '</b><span>' + esc(hit.calLabel || hit.title) + '</span></button>';
      } else {
        cells += '<div class="day"><b>' + d + '</b></div>';
      }
    }
    return '<section class="section"><h2>' + MONTHS[month - 1] + ' ' + year + '</h2><div class="cal">' + cells + '</div></section>';
  }

  function draw() {
    var box = document.getElementById("preview");
    if (!box) return;
    document.querySelectorAll(".edit-nav button").forEach(function (btn) {
      btn.classList.toggle("on", btn.getAttribute("data-view") === view);
    });
    var html = "";
    if (view === "home") {
      var cards = [];
      (data.news || []).forEach(function (item) { if (item.onHome) cards.push(viewCard(item, "news")); });
      (data.fundraisers || []).forEach(function (item) { if (item.onHome) cards.push(viewCard(item, "fund")); });
      cards.push(addCard("news"));
      var rows = (data.news || []).map(function (item) {
        return '<button type="button" data-edit="news:' + esc(item.id) + '"><span>' + esc(item.when) + '</span><strong>' + esc(item.title) + '</strong></button>';
      }).join("");
      html = '<div class="grid two"><section><h2>Next up</h2><div class="grid cards">' + cards.join("") +
        '</div></section><section><h2>News</h2><div class="news-list">' + rows + '</div></section></div>' +
        monthGrid(2026, 12) + '<p class="preview-note">Click a gold day to change it.</p>';
    } else if (view === "news") {
      html = '<h2>News</h2><div class="grid cards">' + (data.news || []).map(function (item) { return viewCard(item, "news"); }).join("") + addCard("news") + '</div>';
    } else if (view === "fund") {
      html = '<h2>Fundraising</h2><div class="grid cards">' + (data.fundraisers || []).map(function (item) { return viewCard(item, "fund"); }).join("") + addCard("fund") + '</div>';
    } else {
      html = monthGrid(2026, 12) + monthGrid(2027, 1) + monthGrid(2027, 2) + '<p class="preview-note">Click a gold day to change it.</p>';
    }
    box.innerHTML = html;
  }

  async function putData() {
    var token = localStorage.getItem(KEY);
    if (!token) { say("Do the one-time steps first.", true); return; }
    say("Saving. Please wait.");
    var body = JSON.stringify(data, null, 2) + "\n";
    var content = btoa(unescape(encodeURIComponent(body)));
    var headers = { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" };
    var current = await fetch("https://api.github.com/repos/" + REPO + "/contents/updates.json", { headers: headers });
    if (!current.ok) {
      say("Those letters did not work. Do the one-time steps again.", true);
      localStorage.removeItem(KEY);
      showReady();
      return;
    }
    var sha = (await current.json()).sha;
    var put = await fetch("https://api.github.com/repos/" + REPO + "/contents/updates.json", {
      method: "PUT",
      headers: headers,
      body: JSON.stringify({ message: "Update the band site", content: content, sha: sha })
    });
    if (!put.ok) { say("It did not save. Wait a minute and try again.", true); return; }
    editing = null;
    say("Saved. The website will show it in about a minute.");
    draw();
  }

  function readForm(card, kind, id) {
    var onCal = card.querySelector(".f-cal").checked;
    return {
      id: id || ("item-" + Date.now()),
      when: card.querySelector(".f-when").value.trim(),
      title: card.querySelector(".f-title").value.trim(),
      text: card.querySelector(".f-text").value.trim(),
      link: "",
      linkLabel: "",
      onHome: card.querySelector(".f-home").checked,
      homeText: "",
      cal: onCal ? card.querySelector(".f-day").value : "",
      calLabel: onCal ? card.querySelector(".f-label").value.trim() : ""
    };
  }

  document.getElementById("save-key").addEventListener("click", function () {
    var value = document.getElementById("token").value.trim();
    if (!value) { say("Paste the letters into the box first.", true); return; }
    localStorage.setItem(KEY, value);
    document.getElementById("token").value = "";
    showReady();
    say("Click the part of the page you want to change.");
    draw();
  });
  document.getElementById("forget").addEventListener("click", function () {
    localStorage.removeItem(KEY);
    showReady();
  });
  document.querySelector(".edit-nav").addEventListener("click", function (event) {
    var btn = event.target.closest("button");
    if (!btn) return;
    view = btn.getAttribute("data-view");
    editing = null;
    say("");
    draw();
  });
  document.getElementById("preview").addEventListener("click", function (event) {
    var edit = event.target.closest("[data-edit]");
    var add = event.target.closest("[data-add]");
    if (edit) {
      var parts = edit.getAttribute("data-edit").split(":");
      editing = { kind: parts[0], id: parts[1] };
      if (parts[0] === "fund") view = "fund";
      else if (view === "cal") view = "news";
      draw();
      return;
    }
    if (add) {
      editing = { kind: add.getAttribute("data-add"), id: "new" };
      view = editing.kind === "fund" ? "fund" : "news";
      draw();
    }
  });
  document.getElementById("preview").addEventListener("click", function (event) {
    if (event.target.classList.contains("cancel")) { editing = null; draw(); return; }
    if (event.target.classList.contains("remove")) {
      var list = listFor(editing.kind);
      data[editing.kind === "fund" ? "fundraisers" : "news"] = list.filter(function (item) { return item.id !== editing.id; });
      putData();
      return;
    }
    if (!event.target.classList.contains("save-one")) return;
    var card = event.target.closest(".card");
    var item = readForm(card, editing.kind, editing.id === "new" ? "" : editing.id);
    if (!item.title || !item.text) { say("Fill in the title and what parents should read.", true); return; }
    if (!item.homeText) item.homeText = item.text.split("\n")[0];
    var name = editing.kind === "fund" ? "fundraisers" : "news";
    if (editing.id === "new") data[name].unshift(item);
    else {
      var index = data[name].findIndex(function (row) { return row.id === editing.id; });
      if (index >= 0) {
        item.link = data[name][index].link || "";
        item.linkLabel = data[name][index].linkLabel || "";
        data[name][index] = item;
      }
    }
    putData();
  });

  showReady();
  fetch("updates.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (json) {
    data = json;
    if (localStorage.getItem(KEY)) draw();
  }).catch(function () { say("The page did not load. Refresh and try again.", true); });
})();
