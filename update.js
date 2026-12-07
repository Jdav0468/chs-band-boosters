(function () {
  var REPO = "Jdav0468/chs-band-boosters";
  var KEY = "chsband-site-key";
  var data = { helpUrl: "", news: [], fundraisers: [] };

  function blank() {
    return { id: "item-" + Date.now(), when: "", title: "", text: "", link: "", linkLabel: "", onHome: false, homeText: "", cal: "", calLabel: "" };
  }

  function field(label, value, kind) {
    var tag = kind === "area" ? "textarea" : "input";
    var type = kind === "date" ? "date" : kind === "check" ? "checkbox" : "text";
    if (kind === "area") return '<label>' + label + '<textarea rows="4">' + escapeHtml(value) + "</textarea></label>";
    if (kind === "check") return '<label class="check"><input type="checkbox"' + (value ? " checked" : "") + "> " + label + "</label>";
    return '<label>' + label + '<input type="' + type + '" value="' + escapeHtml(value) + '"></label>';
  }

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function card(item) {
    return '<article class="edit-card">' +
      field("Date line", item.when) +
      field("Title", item.title) +
      field("Details", item.text, "area") +
      field("Short line for the home page", item.homeText) +
      field("Link, if there is one", item.link) +
      field("Link words", item.linkLabel) +
      field("Calendar day", item.cal, "date") +
      field("Words on that calendar day", item.calLabel) +
      field("Show on the home page", item.onHome, "check") +
      '<button type="button" class="text-btn remove">Remove</button></article>';
  }

  function readCard(node) {
    var inputs = node.querySelectorAll("input, textarea");
    return {
      id: node.dataset.id,
      when: inputs[0].value.trim(),
      title: inputs[1].value.trim(),
      text: inputs[2].value.trim(),
      homeText: inputs[3].value.trim(),
      link: inputs[4].value.trim(),
      linkLabel: inputs[5].value.trim(),
      cal: inputs[6].value,
      calLabel: inputs[7].value.trim(),
      onHome: inputs[8].checked
    };
  }

  function draw() {
    document.getElementById("help-url").value = data.helpUrl || "";
    document.getElementById("news-edit").innerHTML = data.news.map(card).join("");
    document.getElementById("fund-edit").innerHTML = data.fundraisers.map(card).join("");
    document.querySelectorAll("#news-edit .edit-card").forEach(function (node, i) { node.dataset.id = data.news[i].id; });
    document.querySelectorAll("#fund-edit .edit-card").forEach(function (node, i) { node.dataset.id = data.fundraisers[i].id; });
  }

  function collect() {
    data.helpUrl = document.getElementById("help-url").value.trim();
    data.news = Array.prototype.map.call(document.querySelectorAll("#news-edit .edit-card"), readCard).filter(function (item) { return item.title; });
    data.fundraisers = Array.prototype.map.call(document.querySelectorAll("#fund-edit .edit-card"), readCard).filter(function (item) { return item.title; });
  }

  function showKeyState() {
    var has = !!localStorage.getItem(KEY);
    document.getElementById("key-setup").hidden = has;
    document.getElementById("key-ready").hidden = !has;
  }

  function say(text, bad) {
    var el = document.getElementById("status");
    el.textContent = text;
    el.className = bad ? "status bad" : "status";
  }

  async function save() {
    var token = localStorage.getItem(KEY);
    if (!token) {
      say("Save the key first. That is the one-time step at the top.", true);
      return;
    }
    collect();
    if (!data.news.length && !data.fundraisers.length) {
      say("Add a title before saving.", true);
      return;
    }
    say("Saving…");
    var body = JSON.stringify(data, null, 2) + "\n";
    var content = btoa(unescape(encodeURIComponent(body)));
    var headers = { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" };
    var current = await fetch("https://api.github.com/repos/" + REPO + "/contents/updates.json", { headers: headers });
    if (!current.ok) {
      say("That key did not work. Make a new one and paste it again.", true);
      return;
    }
    var sha = (await current.json()).sha;
    var put = await fetch("https://api.github.com/repos/" + REPO + "/contents/updates.json", {
      method: "PUT",
      headers: headers,
      body: JSON.stringify({ message: "Update the band site", content: content, sha: sha })
    });
    if (!put.ok) {
      say("The save did not go through. Try again in a minute.", true);
      return;
    }
    say("Saved. The website will show it in about a minute.");
  }

  document.getElementById("save-key").addEventListener("click", function () {
    var value = document.getElementById("token").value.trim();
    if (!value) return;
    localStorage.setItem(KEY, value);
    document.getElementById("token").value = "";
    showKeyState();
    say("This computer can update the site now.");
  });
  document.getElementById("forget").addEventListener("click", function () {
    localStorage.removeItem(KEY);
    showKeyState();
    say("This computer is signed out.");
  });
  document.getElementById("add-news").addEventListener("click", function () {
    collect();
    data.news.unshift(blank());
    draw();
  });
  document.getElementById("add-fund").addEventListener("click", function () {
    collect();
    data.fundraisers.unshift(blank());
    draw();
  });
  document.getElementById("editor").addEventListener("click", function (event) {
    if (!event.target.classList.contains("remove")) return;
    event.target.closest(".edit-card").remove();
  });
  document.getElementById("save").addEventListener("click", save);

  showKeyState();
  fetch("updates.json", { cache: "no-store" })
    .then(function (r) { return r.json(); })
    .then(function (json) { data = json; draw(); })
    .catch(function () { say("The current page did not load. Refresh and try again.", true); });
})();
