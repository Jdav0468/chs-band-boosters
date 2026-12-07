(function () {
  var REPO = "Jdav0468/chs-band-boosters";
  var KEY = "chsband-site-key";
  var data = { helpUrl: "", news: [], fundraisers: [] };
  var editing = null;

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

  function fillOldList() {
    var select = document.getElementById("old-list");
    var html = '<option value="">Choose one</option>';
    (data.news || []).forEach(function (item, i) {
      html += '<option value="news:' + i + '">News: ' + item.title + "</option>";
    });
    (data.fundraisers || []).forEach(function (item, i) {
      html += '<option value="fund:' + i + '">Fundraiser: ' + item.title + "</option>";
    });
    select.innerHTML = html;
  }

  function loadItem(item, kind) {
    editing = { kind: kind, id: item.id };
    document.getElementById("kind").value = kind;
    document.getElementById("when").value = item.when || "";
    document.getElementById("title").value = item.title || "";
    document.getElementById("text").value = item.text || "";
    document.getElementById("on-home").checked = !!item.onHome;
    document.getElementById("on-cal").checked = !!item.cal;
    document.getElementById("cal-fields").hidden = !item.cal;
    document.getElementById("cal").value = item.cal || "";
    document.getElementById("cal-label").value = item.calLabel || "";
    document.getElementById("old").hidden = false;
  }

  async function putData() {
    var token = localStorage.getItem(KEY);
    if (!token) {
      say("Do the one-time steps at the top first.", true);
      return;
    }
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
    if (!put.ok) {
      say("It did not save. Wait a minute and click the gold button again.", true);
      return;
    }
    say("Saved. Look at the website in about a minute.");
    editing = null;
    fillOldList();
  }

  document.getElementById("save-key").addEventListener("click", function () {
    var value = document.getElementById("token").value.trim();
    if (!value) {
      say("Paste the letters into the box first.", true);
      return;
    }
    localStorage.setItem(KEY, value);
    document.getElementById("token").value = "";
    showReady();
    say("This computer is ready. Fill in the boxes below.");
  });

  document.getElementById("forget").addEventListener("click", function () {
    localStorage.removeItem(KEY);
    showReady();
  });

  document.getElementById("on-cal").addEventListener("change", function () {
    document.getElementById("cal-fields").hidden = !document.getElementById("on-cal").checked;
  });

  document.getElementById("show-old").addEventListener("click", function () {
    document.getElementById("old").hidden = false;
  });

  document.getElementById("old-list").addEventListener("change", function () {
    var value = document.getElementById("old-list").value;
    if (!value) return;
    var parts = value.split(":");
    var list = parts[0] === "news" ? data.news : data.fundraisers;
    loadItem(list[Number(parts[1])], parts[0]);
  });

  document.getElementById("save").addEventListener("click", function () {
    var title = document.getElementById("title").value.trim();
    var text = document.getElementById("text").value.trim();
    if (!title || !text) {
      say("Fill in what it is called and what parents should read.", true);
      return;
    }
    var onCal = document.getElementById("on-cal").checked;
    var item = {
      id: editing ? editing.id : "item-" + Date.now(),
      when: document.getElementById("when").value.trim(),
      title: title,
      text: text,
      link: "",
      linkLabel: "",
      onHome: document.getElementById("on-home").checked,
      homeText: text.split("\n")[0],
      cal: onCal ? document.getElementById("cal").value : "",
      calLabel: onCal ? (document.getElementById("cal-label").value.trim() || title) : ""
    };
    var kind = document.getElementById("kind").value;
    var listName = kind === "news" ? "news" : "fundraisers";
    var list = data[listName];
    if (editing && editing.kind === kind) {
      var index = list.findIndex(function (row) { return row.id === editing.id; });
      if (index >= 0) list[index] = Object.assign({}, list[index], item);
      else list.unshift(item);
    } else if (editing) {
      var oldName = editing.kind === "news" ? "news" : "fundraisers";
      data[oldName] = data[oldName].filter(function (row) { return row.id !== editing.id; });
      list.unshift(item);
    } else {
      list.unshift(item);
    }
    putData();
  });

  showReady();
  fetch("updates.json", { cache: "no-store" })
    .then(function (r) { return r.json(); })
    .then(function (json) {
      data = json;
      fillOldList();
    })
    .catch(function () { say("The page did not load. Refresh and try again.", true); });
})();
