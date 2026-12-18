(function () {
  var REPO = "chsbandboosters/chs-band-boosters";
  var KEY = "chsband-site-key";
  var MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  var PASS = "8f5a0e5308a0fa997c3bccd07e1a4db9c5bf16fd85d0b993cb1ec5c0d8e12067";
  var DIRECTOR_PASS = "f5d8bc512525869da95598b9cdf947bd36f8708b6f7bd01a8278c43c53ad728a";
  var data = { helpUrl: "", news: [], fundraisers: [], notes: [] };
  var loadedCanon = "";
  function canon(text) {
    try { return JSON.stringify(JSON.parse(text)); } catch (err) { return ""; }
  }
  function decode64(b64) {
    return decodeURIComponent(escape(atob(String(b64).replace(/\s/g, ""))));
  }
  var view = location.hash === "#calendar" ? "calendar" : location.hash === "#tabs" ? "tabs" : location.hash === "#store" ? "store" : location.hash === "#facebook" ? "facebook" : "home";
  var pickedDay = "";
  var shownMonth = -1;
  var keepMonthOpen = window.matchMedia("(min-width: 761px)").matches;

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
  function spoken(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
    var parts = iso.split("-");
    var names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    var day = names[new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).getDay()];
    return day + ", " + MONTHS[Number(parts[1]) - 1] + " " + Number(parts[2]) + ", " + parts[0];
  }
  function isoOf(item) {
    if (item.cal && /^\d{4}-\d{2}-\d{2}$/.test(item.cal)) return item.cal;
    var w = String(item.when || "");
    var match = w.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(\d{4})/i);
    if (!match) return "";
    var month = MONTHS.findIndex(function (name) { return name.toLowerCase() === match[1].toLowerCase(); }) + 1;
    return match[3] + "-" + String(month).padStart(2, "0") + "-" + String(match[2]).padStart(2, "0");
  }
  function dateFields(item) {
    var iso = isoOf(item);
    var words = item.when || "";
    var shown = iso ? "This shows on the site as " + spoken(iso) + "." : "Pick a day. If it is not one day, type the words.";
    var wordBox = iso ? "" : '<label><span class="where">Words, if this is not one day</span><input class="f-words" value="' + esc(words) + '"></label>';
    return '<label><span class="where">Date</span><input class="f-date" type="date" value="' + esc(iso) + '"></label>' +
      '<p class="date-shown">' + esc(shown) + "</p>" + wordBox +
      '<p class="kicker" hidden>' + esc(iso ? spoken(iso) : words) + "</p>";
  }
  function plain(el) {
    var t = (el && el.innerText || "").replace(/\u00a0/g, " ").trim();
    if (t === "Type the day" || t === "Type the name" || t === "Type what shows here" || t === "Type what parents should read" || t === "Type the details" || t === "Type the job" || t === "Type the caption") return "";
    return t;
  }
  function listFor(kind) {
    if (kind === "fund") return "fundraisers";
    if (kind === "note") return "notes";
    if (kind === "homenote") return "homeNotes";
    if (kind === "panel") return "panels";
    if (kind === "person") return "people";
    if (kind === "job") return "jobs";
    if (kind === "director") return "directors";
    if (kind === "email") return "emails";
    if (kind === "photo") return "photos";
    if (kind === "letter") return "newsletters";
    if (kind === "tab") return "tabs";
    if (kind === "store") return "storeItems";
    return "news";
  }
  function readCopy() {
    data.copy = data.copy || {};
    document.querySelectorAll("[data-copy]").forEach(function (el) {
      data.copy[el.getAttribute("data-copy")] = el.value.replace(/^\s+|\s+$/g, "");
    });
    var about = aboutFromDom();
    if (about !== null) data.copy.about = about;
  }
  function copyBox(fields) {
    data.copy = data.copy || {};
    return '<section class="key-box">' + fields.map(function (field) {
      var value = data.copy[field[0]] || "";
      if (field[2] > 1) {
        return '<label><span class="where">' + esc(field[1]) + '</span><textarea data-copy="' + field[0] + '" rows="' + field[2] + '">' + esc(value) + "</textarea></label>";
      }
      return '<label><span class="where">' + esc(field[1]) + '</span><input data-copy="' + field[0] + '" value="' + esc(value) + '"></label>';
    }).join("") + "</section>";
  }
  function parseAbout(text) {
    var blocks = String(text || "").split(/\n\n+/).map(function (block) { return block.replace(/^\s+|\s+$/g, ""); }).filter(Boolean);
    var open = blocks.shift() || "";
    var boxes = blocks.map(function (block) {
      var lines = block.split(/\n/).map(function (line) { return line.trim(); }).filter(Boolean);
      var title = lines.length && !/^[-•]\s+/.test(lines[0]) ? lines.shift() : "";
      var prose = [];
      var items = [];
      lines.forEach(function (line) {
        if (/^[-•]\s+/.test(line)) items.push(line.replace(/^[-•]\s+/, ""));
        else prose.push(line);
      });
      return { title: title, prose: prose.join(" "), items: items.join("\n") };
    });
    return { open: open, boxes: boxes };
  }
  function aboutBoxHtml(box) {
    return '<article class="card live" data-about-box>' +
      '<label><span class="where">Title</span><input class="about-title" value="' + esc(box.title || "") + '"></label>' +
      '<label><span class="where">Words</span><textarea class="about-prose" rows="8">' + esc(box.prose || "") + "</textarea></label>" +
      '<label><span class="where">List. One idea on each line. Leave this empty if there is no list.</span><textarea class="about-list" rows="6">' + esc(box.items || "") + "</textarea></label>" +
      '<p class="mini"><button type="button" class="text-btn about-remove">Take this box off</button></p></article>';
  }
  function aboutEditor() {
    var parsed = parseAbout((data.copy && data.copy.about) || "");
    return '<section class="key-box" id="about-boxes">' +
      '<p class="preview-note">These boxes are the writing on the home page. Change a title or the words. For a list, put one idea on each line.</p>' +
      '<label><span class="where">Opening line. This is the first paragraph.</span><textarea class="about-open" rows="5">' + esc(parsed.open) + "</textarea></label>" +
      parsed.boxes.map(aboutBoxHtml).join("") +
      '<p><button type="button" class="text-btn" id="about-add">Add a box</button></p></section>';
  }
  function aboutFromDom() {
    var root = document.getElementById("about-boxes");
    if (!root) return null;
    var openEl = root.querySelector(".about-open");
    var open = openEl ? openEl.value.replace(/^\s+|\s+$/g, "") : "";
    var parts = [open || " "];
    root.querySelectorAll("[data-about-box]").forEach(function (box) {
      var title = (box.querySelector(".about-title").value || "").trim();
      var prose = (box.querySelector(".about-prose").value || "").trim();
      var items = (box.querySelector(".about-list").value || "").split(/\n/).map(function (line) {
        return line.trim().replace(/^[-•]\s+/, "");
      }).filter(Boolean);
      if (!title && !prose && !items.length) return;
      var chunk = [];
      if (title) chunk.push(title);
      if (prose) chunk.push(prose);
      items.forEach(function (item) { chunk.push("- " + item); });
      parts.push(chunk.join("\n"));
    });
    return parts.join("\n\n");
  }
  function harvest() {
    readCopy();
    readStoreSwitch();
    readDayEditor();
    document.querySelectorAll("#preview article.live").forEach(function (card) {
      var kind = card.getAttribute("data-kind");
      if (!kind) return;
      var id = card.getAttribute("data-id");
      var name = listFor(kind);
      if (!data[name]) data[name] = [];
      var dateEl = card.querySelector(".f-date");
      var picked = dateEl ? dateEl.value : "";
      var wordsEl = card.querySelector(".f-words");
      var kick = card.querySelector(".kicker");
      var when = wordsEl ? wordsEl.value.trim() : (kick ? (kick.textContent || "").replace(/\u00a0/g, " ").trim() : plain(kick));
      if (picked) when = spoken(picked);
      if (when === "Type the day") when = "";
      var title = plain(card.querySelector("h3"));
      var text = plain(card.querySelector(".body"));
      var linkEl = card.querySelector(".f-link");
      var link = linkEl ? linkEl.value.trim() : "";
      if (kind === "letter") {
        if (!link) return;
        if (id === "new") {
          if (!title && !when) return;
          data[name].push({ id: "letter-" + Date.now(), when: when, title: title || "Newsletter", link: link });
          return;
        }
        var letterAt = data[name].findIndex(function (row) { return row.id === id; });
        if (letterAt < 0) return;
        data[name][letterAt].when = when;
        data[name][letterAt].title = title || "Newsletter";
        data[name][letterAt].link = link;
        return;
      }
      if (kind === "tab") {
        var showEl = card.querySelector(".f-show");
        var labelEl = card.querySelector(".f-label");
        var showing = showEl ? showEl.checked : true;
        var linkWords = labelEl ? labelEl.value.trim() : "";
        if (!data.tabs) data.tabs = [];
        if (id === "new") {
          if (!title) return;
          data.tabs.push({
            id: "tab-" + Date.now(),
            title: title,
            text: text,
            link: link,
            linkLabel: linkWords,
            show: showing
          });
          card.setAttribute("data-id", data.tabs[data.tabs.length - 1].id);
          return;
        }
        var tabAt = data.tabs.findIndex(function (row) { return row.id === id; });
        if (tabAt < 0) return;
        data.tabs[tabAt].title = title || data.tabs[tabAt].title;
        data.tabs[tabAt].text = text;
        data.tabs[tabAt].link = link;
        data.tabs[tabAt].linkLabel = linkWords;
        data.tabs[tabAt].show = showing;
        return;
      }
      var homeEl = card.querySelector(".f-home");
      var onHome = homeEl ? homeEl.checked : false;
      if (id === "new") {
        if (kind === "email") {
          if (!link) return;
        } else if (!title && !text) return;
        var made = {
          id: (kind === "homenote" ? "home-" : kind === "fund" ? "fund-" : kind === "store" ? "store-" : kind === "job" ? "job-" : kind === "person" ? "person-" : kind === "panel" ? "panel-" : kind === "email" ? "email-" : "item-") + Date.now() + "-" + Math.floor(Math.random() * 1000),
          when: when,
          title: title || "New item",
          text: text,
          link: link,
          linkLabel: link ? "Open the link" : "",
          email: kind === "director" ? link : "",
          label: kind === "email" ? (title || "Boosters") : "",
          address: kind === "email" ? link : "",
          onHome: onHome,
          homeText: (text || title).split("\n")[0],
          cal: picked,
          calLabel: picked ? (title || "") : "",
          name: kind === "job" ? text : (title || "New person"),
          role: kind === "job" ? (title || "New job") : text
        };
        if (kind === "fund") {
          var logoNew = card.querySelector(".f-logo");
          if (logoNew && logoNew.checked) made.imageKind = "logo";
        }
        if (kind === "store") data[name].unshift(made);
        else data[name].push(made);
        if (kind !== "person" && kind !== "panel" && kind !== "job" && onHome) {
          data.homeOrder = data.homeOrder || [];
          data.homeOrder.push(made.id);
        }
        card.setAttribute("data-id", made.id);
        return;
      }
      var index = data[name].findIndex(function (row) { return row.id === id; });
      if (index < 0) return;
      var item = data[name][index];
      if (kind === "job") {
        item.role = title || item.role;
        item.name = text;
        return;
      }
      if (kind === "person" || kind === "director") {
        item.name = title || item.name;
        item.role = text;
        if (kind === "director") item.email = link;
        return;
      }
      if (kind === "email") {
        item.label = title || "Boosters";
        item.address = link;
        return;
      }
      if (kind === "panel") {
        item.title = title || item.title;
        item.text = text;
        item.link = link;
        item.linkLabel = link ? (item.linkLabel || "Open the link") : "";
        if (item.id === "help") data.helpUrl = link;
        return;
      }
      if (kind === "photo") {
        item.caption = text;
        return;
      }
      item.when = when;
      item.title = title;
      item.text = text;
      item.link = link;
      item.linkLabel = link ? (item.linkLabel || "Open the link") : "";
      item.onHome = onHome;
      data.homeOrder = data.homeOrder || [];
      var spot = data.homeOrder.indexOf(item.id);
      if (onHome && spot < 0) data.homeOrder.push(item.id);
      if (!onHome && spot >= 0) data.homeOrder.splice(spot, 1);
      item.homeText = (text || title).split("\n")[0];
      if (dateEl) item.cal = picked;
      if (item.cal) item.calLabel = item.calLabel || title;
      if (kind === "fund") {
        var logoNow = card.querySelector(".f-logo");
        if (logoNow && logoNow.checked) item.imageKind = "logo";
        else delete item.imageKind;
      }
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
  function moves() {
    return '<p class="mini"><button type="button" class="text-btn up">Move up</button> <button type="button" class="text-btn down">Move down</button> <button type="button" class="text-btn remove">Take this off</button></p>';
  }
  function liveCard(item, kind) {
    if (kind === "letter") {
      return '<article class="card live" data-kind="letter" data-id="' + esc(item.id) + '">' +
        '<label>Name<h3 contenteditable="true">' + esc(item.title || "Newsletter") + "</h3></label>" +
        '<label>Month<input class="f-words" value="' + esc(item.when || "") + '"></label>' +
        '<label>Newsletter link<input class="f-link" value="' + esc(item.link || "") + '"></label>' +
        moves() + "</article>";
    }
    if (kind === "tab") {
      return '<article class="card live" data-kind="tab" data-id="' + esc(item.id) + '">' +
        '<label>Name at the top<h3 contenteditable="true">' + esc(item.title || "") + "</h3></label>" +
        '<label><span class="where">Details</span><p class="body" contenteditable="true">' + esc(item.text || "") + "</p></label>" +
        '<label>Link, if this page should also open another site<input class="f-link" value="' + esc(item.link || "") + '"></label>' +
        '<label>Words on that link<input class="f-label" value="' + esc(item.linkLabel || "") + '"></label>' +
        '<label class="check"><input class="f-show" type="checkbox"' + (item.show === false ? "" : " checked") + "> Show this tab</label>" +
        moves() + "</article>";
    }
    if (kind === "photo") {
      return '<article class="card live" data-kind="photo" data-id="' + esc(item.id) + '">' +
        '<img src="' + esc(item.src) + '" alt="">' +
        '<label>Caption<p class="body" contenteditable="true">' + esc(item.caption || "") + "</p></label>" +
        moves() + "</article>";
    }
    if (kind === "homenote") {
      return '<article class="card live" data-kind="homenote" data-id="' + esc(item.id) + '">' +
        '<label><span class="where">Title</span><h3 contenteditable="true">' + esc(item.title) + "</h3></label>" +
        '<label><span class="where">Details</span><p class="body" contenteditable="true">' + esc(item.text) + "</p></label>" +
        '<label><span class="where">Link, if you have one</span><input class="f-link" value="' + esc(item.link || "") + '"></label>' +
        moves() + "</article>";
    }
    if (kind === "email") {
      return '<article class="card live" data-kind="email" data-id="' + esc(item.id) + '">' +
        '<label>Who it is for<h3 contenteditable="true">' + esc(item.label || "Boosters") + "</h3></label>" +
        '<label>Email address<input class="f-link" value="' + esc(item.address || "") + '"></label>' +
        moves() + "</article>";
    }
    if (kind === "job") {
      return '<article class="card live" data-kind="job" data-id="' + esc(item.id) + '">' +
        '<label>Job<h3 contenteditable="true">' + esc(item.role || "New job") + "</h3></label>" +
        '<label>Who has it<p class="body" contenteditable="true">' + esc(item.name || "") + "</p></label>" +
        moves() + "</article>";
    }
    if (kind === "person" || kind === "director") {
      var mail = kind === "director"
        ? '<label>School email<input class="f-link" value="' + esc(item.email || "") + '"></label>'
        : "";
      return '<article class="card live" data-kind="' + kind + '" data-id="' + esc(item.id) + '">' +
        '<label>Name<h3 contenteditable="true">' + esc(item.name) + "</h3></label>" +
        '<label>Title. Leave this blank unless you need one.<p class="body" contenteditable="true">' + esc(item.role) + "</p></label>" + mail + moves() + "</article>";
    }
    if (kind === "panel") {
      var link = item.id === "month" ? "" : '<label><span class="where">Link, if you have one</span><input class="f-link" value="' + esc(item.link || "") + '"></label>';
      var body = item.id === "month" ? '<p class="preview-note">This box fills itself with the dates.</p>' : '<label><span class="where">Details</span><p class="body" contenteditable="true">' + esc(item.text) + "</p></label>";
      return '<article class="card live" data-kind="panel" data-id="' + esc(item.id) + '">' +
        '<label><span class="where">Title</span><h3 contenteditable="true">' + esc(item.title) + "</h3></label>" + body + link + moves() + "</article>";
    }
    return '<article class="card live" data-kind="' + kind + '" data-id="' + esc(item.id) + '">' +
      dateFields(item) +
      '<label><span class="where">Title</span><h3 contenteditable="true">' + esc(item.title) + "</h3></label>" +
      '<label><span class="where">Details</span><p class="body" contenteditable="true">' + esc(item.text) + "</p></label>" +
      (kind === "fund" ? fundPicture(item) : "") +
      '<label><span class="where">Link, if you have one</span><input class="f-link" value="' + esc(item.link || "") + '"></label>' +
      moves() + "</article>";
  }
  function fundPicture(item) {
    var src = item.preview || "";
    if (!src && item.image && String(item.image).indexOf("images/") === 0) src = item.image;
    var logo = item.imageKind === "logo";
    var img = src ? '<img class="fund-shot ' + (logo ? "fund-logo" : "flyer") + '" src="' + esc(src) + '" alt="">' : "";
    return img +
      '<label>Picture. A logo or a flyer. Leave this if the picture is already right.<input class="f-photo" type="file" accept="image/*"></label>' +
      '<label class="check"><input class="f-logo" type="checkbox"' + (logo ? " checked" : "") + "> This is a logo. Leave it unchecked for a flyer parents can open.</label>";
  }
  function blankCard(kind) {
    if (kind === "letter") {
      return '<article class="card live add-card" data-kind="letter" data-id="new"><p class="preview-note">Add a newsletter. Type the month, like December 2026, and paste the Canva link. The newest month shows on the home page.</p><label>Name<h3 contenteditable="true">Type the name</h3></label><label>Month<input class="f-words" value=""></label><label>Newsletter link<input class="f-link" value=""></label></article>';
    }
    var day = kind === "note" || kind === "panel" || kind === "homenote" ? "" : '<label><span class="where">Date</span><input class="f-date" type="date"></label><p class="date-shown">Pick a day. If it is not one day, type the words.</p><label><span class="where">Words, if this is not one day</span><input class="f-words" value=""></label><p class="kicker" hidden></p>';
    var picture = kind === "fund" ? fundPicture({}) : "";
    var hint = kind === "fund" ? "Add a fundraiser. Pick the date, type the name, then tap Save and publish."
      : kind === "homenote" ? "Add a short note at the bottom of the home page. This is not a date. Dates go on Calendar."
      : kind === "panel" ? "Add a section on the Parents page, like a sign-up link."
      : kind === "note" ? "Add a dated note on the Parents page. Leave this if you do not need one."
      : "Add something new. Type it, then tap Save and publish.";
    return '<article class="card live add-card" data-kind="' + kind + '" data-id="new">' +
      '<p class="preview-note">' + hint + "</p>" + day +
      '<label><span class="where">Title</span><h3 contenteditable="true">Type what shows here</h3></label>' +
      '<label><span class="where">Details</span><p class="body" contenteditable="true">Type the details</p></label>' +
      picture +
      '<label><span class="where">Link, if you have one</span><input class="f-link" value=""></label></article>';
  }
  function loose(a, b) {
    a = String(a || "").toLowerCase().replace(/\s+/g, " ").trim();
    b = String(b || "").toLowerCase().replace(/\s+/g, " ").trim();
    if (!a || !b) return false;
    return a === b || a.indexOf(b) !== -1 || b.indexOf(a) !== -1;
  }
  function bestLabel(item) {
    var base = item.calLabel || item.title || "";
    var longer = base;
    (data.dates || []).forEach(function (entry) {
      if (entry.date === item.cal && loose(entry.label, base) && String(entry.label).length > longer.length) longer = entry.label;
    });
    return longer;
  }
  function dayEvents(key) {
    var list = [];
    function addStory(source, item) {
      if (item.cal !== key) return;
      var match = (data.dates || []).filter(function (entry) {
        return entry.date === item.cal && (loose(entry.label, item.calLabel || "") || loose(entry.label, item.title || ""));
      })[0];
      list.push({
        source: source,
        id: item.id,
        oldDate: item.cal,
        oldLabel: item.calLabel || item.title || "",
        show: bestLabel(item),
        time: item.calTime || (match && match.time) || "",
        location: item.calLocation || (match && match.location) || "",
        note: item.calNote || (match && match.note) || ""
      });
    }
    (data.news || []).forEach(function (item) { addStory("news", item); });
    (data.fundraisers || []).forEach(function (item) { addStory("fund", item); });
    (data.dates || []).forEach(function (item, index) {
      if (item.date !== key || !item.label) return;
      var covered = list.some(function (row) { return loose(row.oldLabel, item.label) || loose(row.show, item.label); });
      if (covered) return;
      list.push({ source: "date", index: index, oldDate: item.date, oldLabel: item.label, show: item.label, time: item.time || "", location: item.location || "", note: item.note || "", school: !!item.school });
    });
    return list;
  }
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function clockLabel(value) {
    if (!/^\d{2}:\d{2}$/.test(value || "")) return "";
    var h = Number(value.slice(0, 2));
    var mi = value.slice(3, 5);
    if (h > 23 || Number(mi) > 59) return "";
    var ap = h >= 12 ? "PM" : "AM";
    var h12 = h % 12;
    if (h12 === 0) h12 = 12;
    return h12 + ":" + mi + " " + ap;
  }
  function joinTime(start, end) {
    var a = clockLabel(start);
    var b = clockLabel(end);
    if (!a) return "";
    if (!b || a === b) return a;
    return a + "–" + b;
  }
  function to24(chunk, fallbackAp) {
    var match = String(chunk || "").trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
    if (!match) return "";
    var h = Number(match[1]);
    var mi = match[2] || "00";
    var ap = (match[3] || fallbackAp || "").toLowerCase();
    if (!ap || h > 12 || Number(mi) > 59) return "";
    if (ap === "pm" && h < 12) h += 12;
    if (ap === "am" && h === 12) h = 0;
    if (h > 23) return "";
    return String(h).padStart(2, "0") + ":" + mi;
  }
  function splitTime(text) {
    var raw = String(text || "").trim();
    if (!raw || /^(all day|tbd|time not set)$/i.test(raw)) return { start: "", end: "", extra: "" };
    if (/\sand\s/i.test(raw)) return { start: "", end: "", extra: raw };
    var parts = raw.split(/\s*(?:-|–|—|to)\s*/);
    if (parts.length > 2) return { start: "", end: "", extra: raw };
    if (parts.length === 1) {
      var only = to24(parts[0], "");
      return only ? { start: only, end: "", extra: "" } : { start: "", end: "", extra: raw };
    }
    var endAp = (parts[1].match(/am|pm/i) || [""])[0];
    var startAp = (parts[0].match(/am|pm/i) || [""])[0] || endAp;
    var start = to24(parts[0], startAp);
    var end = to24(parts[1], endAp || startAp);
    if (!start || !end) return { start: "", end: "", extra: raw };
    return { start: start, end: end, extra: "" };
  }
  function timeInputs(classPrefix, time) {
    var parts = splitTime(time);
    if (parts.extra) {
      return '<label>Time. Write it the way parents should read it.<input class="' + classPrefix + '-time" value="' + esc(time) + '" placeholder="5:30–6:30 PM and 7:00–8:00 PM"></label>';
    }
    return '<label>Starts<input class="' + classPrefix + '-start" type="time" value="' + esc(parts.start) + '"></label>' +
      '<label>Ends. Leave this empty if you do not know when it ends.<input class="' + classPrefix + '-end" type="time" value="' + esc(parts.end) + '"></label>';
  }
  function applyDayRow(rowEl) {
    var source = rowEl.getAttribute("data-source");
    var id = rowEl.getAttribute("data-id");
    var oldDate = rowEl.getAttribute("data-old-date");
    var oldLabel = rowEl.getAttribute("data-old-label");
    var newDate = (rowEl.querySelector(".day-date").value || "").trim();
    var newLabel = (rowEl.querySelector(".day-name").value || "").trim();
    var textTime = rowEl.querySelector(".day-time");
    var newTime = textTime ? textTime.value.trim() : joinTime((rowEl.querySelector(".day-start") || {}).value, (rowEl.querySelector(".day-end") || {}).value);
    if (!newTime) {
      var originalTime = (rowEl.getAttribute("data-old-time") || "").trim();
      if (/^(all day|tbd|time not set)$/i.test(originalTime)) newTime = originalTime;
    }
    var newWhere = (rowEl.querySelector(".day-where") || { value: "" }).value.trim();
    var newNote = (rowEl.querySelector(".day-note") || { value: "" }).value.trim();
    if (!newDate || !newLabel) return;
    if (source === "date") {
      (data.dates || []).forEach(function (item) {
        if (item.date === oldDate && item.label === oldLabel) {
          item.date = newDate;
          item.label = newLabel;
          item.time = newTime;
          item.location = newWhere;
          item.note = newNote;
          var schoolBox = rowEl.querySelector(".day-school");
          if (schoolBox) item.school = schoolBox.checked;
        }
      });
      return;
    }
    var list = source === "fund" ? data.fundraisers : data.news;
    var item = (list || []).filter(function (row) { return row.id === id; })[0];
    if (!item) return;
    var previous = item.calLabel || item.title || "";
    item.cal = newDate;
    item.calLabel = newLabel;
    item.calTime = newTime;
    item.calLocation = newWhere;
    item.calNote = newNote;
    if (!item.title || item.title === previous) item.title = newLabel;
    if (!item.when || /^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday),/.test(item.when)) item.when = spoken(newDate);
    (data.dates || []).forEach(function (entry) {
      if (entry.date === oldDate && (entry.label === oldLabel || loose(entry.label, oldLabel) || loose(entry.label, previous))) {
        entry.date = newDate;
        entry.label = newLabel;
        entry.time = newTime;
        entry.location = newWhere;
        entry.note = newNote;
      }
    });
  }
  function removeDayRow(rowEl) {
    var source = rowEl.getAttribute("data-source");
    var id = rowEl.getAttribute("data-id");
    var oldDate = rowEl.getAttribute("data-old-date");
    var oldLabel = rowEl.getAttribute("data-old-label");
    if (source === "date") {
      data.dates = (data.dates || []).filter(function (item) { return !(item.date === oldDate && item.label === oldLabel); });
      return;
    }
    var list = source === "fund" ? data.fundraisers : data.news;
    var item = (list || []).filter(function (row) { return row.id === id; })[0];
    var previous = item ? (item.calLabel || item.title || "") : oldLabel;
    if (item) {
      item.cal = "";
      item.calLabel = "";
      item.calTime = "";
      item.calLocation = "";
      item.calNote = "";
    }
    data.dates = (data.dates || []).filter(function (entry) {
      return !(entry.date === oldDate && (entry.label === oldLabel || loose(entry.label, oldLabel) || loose(entry.label, previous)));
    });
  }
  function readQuickAdd() {
    var nameEl = document.getElementById("quick-name");
    var dateEl = document.getElementById("quick-date");
    if (!nameEl || !dateEl) return;
    var name = nameEl.value.trim();
    var date = (dateEl.value || "").trim();
    if (!name || !date) return;
    var time = joinTime((document.getElementById("quick-start") || {}).value, (document.getElementById("quick-end") || {}).value);
    var where = (document.getElementById("quick-where").value || "").trim();
    var note = (document.getElementById("quick-note").value || "").trim();
    var school = document.getElementById("quick-school");
    data.dates = data.dates || [];
    var same = data.dates.some(function (item) { return item.date === date && item.label === name; });
    if (!same) {
      var made = { date: date, label: name, time: time, location: where, note: note };
      if (school && school.checked) made.school = true;
      data.dates.push(made);
    }
    nameEl.value = "";
    dateEl.value = "";
    document.getElementById("quick-start").value = "";
    document.getElementById("quick-end").value = "";
    document.getElementById("quick-where").value = "";
    document.getElementById("quick-note").value = "";
    if (school) school.checked = false;
    pickedDay = date;
    showMonthOf(date);
  }
  function readDayEditor() {
    var box = document.getElementById("day-edit");
    if (box) {
      var moved = "";
      box.querySelectorAll(".day-row").forEach(function (rowEl) {
        var next = rowEl.querySelector(".day-date");
        if (next && next.value) moved = next.value;
        applyDayRow(rowEl);
      });
      var added = box.querySelector("#day-new");
      var name = added ? added.value.trim() : "";
      var time = joinTime((box.querySelector("#day-new-start") || {}).value, (box.querySelector("#day-new-end") || {}).value);
      var whereEl = box.querySelector("#day-new-where");
      var noteEl = box.querySelector("#day-new-note");
      var school = box.querySelector("#day-new-school");
      var where = whereEl ? whereEl.value.trim() : "";
      var note = noteEl ? noteEl.value.trim() : "";
      if (name && pickedDay) {
        data.dates = data.dates || [];
        var same = data.dates.some(function (item) { return item.date === pickedDay && item.label === name; });
        if (!same) {
          var made = { date: pickedDay, label: name, time: time, location: where, note: note };
          if (school && school.checked) made.school = true;
          data.dates.push(made);
        }
        added.value = "";
        var startEl = box.querySelector("#day-new-start");
        var endEl = box.querySelector("#day-new-end");
        if (startEl) startEl.value = "";
        if (endEl) endEl.value = "";
        if (whereEl) whereEl.value = "";
        if (noteEl) noteEl.value = "";
        if (school) school.checked = false;
      }
      if (moved) pickedDay = moved;
    }
    readQuickAdd();
  }
  function dayBox() {
    if (!pickedDay) return "";
    var rows = dayEvents(pickedDay).map(function (item) {
      var school = item.school
        ? '<label class="check"><input class="day-school" type="checkbox" checked> School district day, not a band event</label>'
        : "";
      return '<div class="day-row" data-source="' + esc(item.source) + '" data-id="' + esc(item.id || "") + '" data-old-date="' + esc(item.oldDate) + '" data-old-label="' + esc(item.oldLabel) + '" data-old-time="' + esc(item.time || "") + '">' +
        '<label>Date<input class="day-date" type="date" value="' + esc(item.oldDate) + '"></label>' +
        '<label>Event name<input class="day-name" value="' + esc(item.show) + '"></label>' +
        timeInputs("day", item.time || "") +
        '<label>Place<input class="day-where" value="' + esc(item.location || "") + '" placeholder="Band room"></label>' +
        '<label>Note for parents. Leave this empty if you do not need one.<input class="day-note" value="' + esc(item.note || "") + '"></label>' +
        school +
        '<p class="mini"><button type="button" class="text-btn day-remove">Take this off the calendar</button></p></div>';
    }).join("");
    return '<section class="key-box" id="day-edit"><h2>' + esc(spoken(pickedDay)) + "</h2>" +
      (rows || "<p>Nothing is on this day yet.</p>") +
      (rows ? '<p><button type="button" class="gold-btn" id="day-add-more">Add another thing on this day</button></p>' : "") +
      '<div id="day-more"' + (rows ? " hidden" : "") + ">" +
      '<label>Event name<input id="day-new" placeholder="Booster meeting"></label>' +
      '<label>Starts<input id="day-new-start" type="time"></label>' +
      '<label>Ends. Leave this empty if you do not know when it ends.<input id="day-new-end" type="time"></label>' +
      '<label>Place<input id="day-new-where" placeholder="Band room"></label>' +
      '<label>Note for parents. Leave this empty if you do not need one.<input id="day-new-note"></label>' +
      '<label class="check"><input id="day-new-school" type="checkbox"> This is a school district day, like no school. Leave it off for band events.</label>' +
      '<p class="preview-note">Then tap Save and publish.</p></div></section>';
  }
  function comingUpBox() {
    var today = todayKey();
    var keys = {};
    function consider(date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "") || date < today) return;
      var events = dayEvents(date).filter(function (item) { return !item.school; });
      if (events.length) keys[date] = events;
    }
    (data.dates || []).forEach(function (item) { consider(item.date); });
    (data.news || []).forEach(function (item) { consider(item.cal); });
    (data.fundraisers || []).forEach(function (item) { consider(item.cal); });
    var dates = Object.keys(keys).sort().slice(0, 8);
    if (!dates.length) return '<section class="key-box"><h2>Change a date</h2><p>No band dates are left. Add one above.</p></section>';
    var buttons = dates.map(function (key) {
      var line = keys[key].map(function (item) {
        var bits = [item.show];
        if (item.time && !/^(all day|tbd|time not set)$/i.test(item.time)) bits.push(item.time);
        if (item.location && !/^(tbd|none|n\/a)$/i.test(String(item.location).trim())) bits.push(item.location);
        return bits.join(", ");
      }).join(" · ");
      return '<button type="button" class="upcoming-day" data-date="' + esc(key) + '"><strong>' + esc(spoken(key)) + "</strong><span>" + esc(line) + "</span></button>";
    }).join("");
    return '<section class="key-box"><h2>Change a date</h2><p class="preview-note">Tap the date. Change the words, then tap Save and publish. School days are on the month below.</p><div class="upcoming-list">' + buttons + "</div></section>";
  }
  function quickAddBox() {
    return '<section class="key-box" id="quick-add"><h2>Add an event</h2>' +
      '<label>Date<input id="quick-date" type="date"></label>' +
      '<label>Event name<input id="quick-name" placeholder="Central Bands Winter Concert"></label>' +
      '<label>Starts<input id="quick-start" type="time"></label>' +
      '<label>Ends. Leave this empty if you do not know when it ends.<input id="quick-end" type="time"></label>' +
      '<label>Place<input id="quick-where" placeholder="CHS Auditorium"></label>' +
      '<label>Note for parents. Leave this empty if you do not need one.<input id="quick-note"></label>' +
      '<label class="check"><input id="quick-school" type="checkbox"> This is a school district day, like no school. Leave it off for band events.</label>' +
      '<p class="preview-note">Leave the times empty for an all-day date. Then tap Save and publish. Phone calendars update from this too.</p></section>';
  }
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
      '<p class="mini"><button type="button" class="gold-btn" id="add-month">Add the next month</button> <button type="button" class="text-btn" id="add-year">Add the next school year</button></p>' +
      '<p class="preview-note">Then tap Save and publish. The new months show on the dates page.</p></section>';
  }
  function monthList() {
    var end = endParts();
    function consider(date) {
      if (!/^\d{4}-\d{2}/.test(date || "")) return;
      var year = Number(date.slice(0, 4));
      var month = Number(date.slice(5, 7));
      if (year > end[0] || (year === end[0] && month > end[1])) end = [year, month];
    }
    (data.dates || []).forEach(function (item) { consider(item.date); });
    (data.news || []).forEach(function (item) { consider(item.cal); });
    (data.fundraisers || []).forEach(function (item) { consider(item.cal); });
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
    function keep(date) {
      if (!/^\d{4}-\d{2}/.test(date || "")) return;
      var y = Number(date.slice(0, 4));
      var m = Number(date.slice(5, 7));
      if (y < 2026) return;
      if (!pairs.some(function (pair) { return pair[0] === y && pair[1] === m; })) pairs.push([y, m]);
    }
    (data.dates || []).forEach(function (item) { keep(item.date); });
    (data.news || []).forEach(function (item) { keep(item.cal); });
    (data.fundraisers || []).forEach(function (item) { keep(item.cal); });
    pairs.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    return pairs;
  }
  function showMonthOf(date) {
    if (!/^\d{4}-\d{2}/.test(date || "")) return;
    var y = Number(date.slice(0, 4));
    var m = Number(date.slice(5, 7));
    monthList().forEach(function (pair, index) {
      if (pair[0] === y && pair[1] === m) shownMonth = index;
    });
  }
  function calendarBoard() {
    var months = monthList();
    if (!months.length) return "";
    if (shownMonth < 0 || shownMonth >= months.length) {
      var now = new Date();
      var y = now.getFullYear();
      var m = now.getMonth() + 1;
      shownMonth = 0;
      months.forEach(function (pair, index) {
        if (pair[0] < y || (pair[0] === y && pair[1] <= m)) shownMonth = index;
      });
    }
    var pair = months[shownMonth];
    return '<div class="cal-board" id="edit-cal"><div class="cal-head">' +
      '<button type="button" class="month-btn" id="edit-prev" aria-label="Previous month"' + (shownMonth === 0 ? " disabled" : "") + ">&#8249;</button>" +
      "<h2>" + MONTHS[pair[1] - 1] + " " + pair[0] + "</h2>" +
      '<button type="button" class="month-btn" id="edit-next" aria-label="Next month"' + (shownMonth === months.length - 1 ? " disabled" : "") + ">&#8250;</button>" +
      "</div>" + monthGrid(pair[0], pair[1]) + "</div>";
  }
  function monthGrid(year, month) {
    var first = new Date(year, month - 1, 1).getDay();
    var count = new Date(year, month, 0).getDate();
    var names = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
    var cells = names.map(function (n) { return '<div class="dow">' + n + "</div>"; }).join("");
    for (var b = 0; b < first; b++) cells += '<div class="day empty"></div>';
    for (var d = 1; d <= count; d++) {
      var key = year + "-" + String(month).padStart(2, "0") + "-" + String(d).padStart(2, "0");
      var items = dayEvents(key);
      var blocks = items.map(function (item) {
        var html = esc(item.show || "");
        if (item.time) html += "<br>" + esc(item.time);
        if (item.location) html += "<br>" + esc(item.location);
        return html;
      }).filter(Boolean);
      var school = items.length && items.every(function (item) { return item.school; });
      var both = items.some(function (item) { return item.school; }) && items.some(function (item) { return !item.school; });
      var cls = "day can-edit" + (blocks.length ? " mark" : "") + (school ? " school" : "") + (both ? " both" : "") + (key === pickedDay ? " picked" : "");
      cells += '<button type="button" class="' + cls + '" data-date="' + key + '"><b>' + d + "</b>" +
        (blocks.length ? "<span>" + blocks.join("<br>") + "</span>" : "") + "</button>";
    }
    return '<div class="cal">' + cells + "</div>";
  }
  function tabs() {
    var names = [["home", "Home"], ["calendar", "Calendar"], ["parents", "Parents"], ["fund", "Fundraising"], ["contact", "Contacts"], ["facebook", "Facebook"], ["store", "Store"], ["tabs", "Add a tab"]];
    return '<div class="page-picks">' + names.map(function (pair) {
      return '<button type="button" class="pick' + (view === pair[0] ? " on" : "") + '" data-view="' + pair[0] + '">' + pair[1] + "</button>";
    }).join("") + "</div>";
  }
  function homeItems() {
    var items = [];
    (data.news || []).forEach(function (item) { if (item.onHome) items.push({ kind: "news", item: item }); });
    (data.fundraisers || []).forEach(function (item) { if (item.onHome) items.push({ kind: "fund", item: item }); });
    var order = data.homeOrder || [];
    items.sort(function (a, b) {
      var ia = order.indexOf(a.item.id);
      var ib = order.indexOf(b.item.id);
      if (ia < 0) ia = 999;
      if (ib < 0) ib = 999;
      return ia - ib;
    });
    return items;
  }
  function draw() {
    if (view === "news") view = "home";
    var box = document.getElementById("preview");
    var body = "";
    if (view === "home") {
      body = '<p class="preview-note">This is the home page. Change the writing in the boxes below. Do not type dates here. Tap Calendar to change a date.</p>' + copyBox([
        ["tagline", "The small line under CHS Band Boosters", 1]
      ]) + aboutEditor() + '<div class="grid cards">' +
        blankCard("homenote") + (data.homeNotes || []).map(function (item) { return liveCard(item, "homenote"); }).join("") + "</div>";
    } else if (view === "news") {
      body = '<p class="preview-note">Add something new is at the top. Pick the date. After that date, it moves under Already happened. Current ones also show on the home page. Newest date first.</p><div class="grid cards">' +
        blankCard("news") +
        (data.news || []).slice().sort(function (a, b) {
          var da = isoOf(a);
          var db = isoOf(b);
          if (da && db && da !== db) return da < db ? 1 : -1;
          if (da && !db) return -1;
          if (!da && db) return 1;
          return 0;
        }).map(function (item) { return liveCard(item, "news"); }).join("") + "</div>";
    } else if (view === "fund") {
      body = '<p class="preview-note">This is the Fundraising page. Add a fundraiser at the top. Pick the date. After that date, it moves under Already happened. Add a picture if you have a logo or a flyer. Then tap Save and publish.</p><div class="grid cards">' +
        blankCard("fund") +
        (data.fundraisers || []).map(function (item) { return liveCard(item, "fund"); }).join("") + "</div>";
    } else if (view === "store") {
      body = '<p class="preview-note">This is the Store page. Use the box above to open or close the store and set the fees. The cards are the words on the Store page. Then tap Save and publish.</p><div class="grid cards">' +
        blankCard("store") +
        (data.storeItems || []).map(function (item) { return liveCard(item, "store"); }).join("") + "</div>";
    } else if (view === "parents") {
      body = '<p class="preview-note">This is the Parents page. The big boxes are the long writing. The cards are the smaller sections, like a sign-up link. Change the words, then tap Save and publish. After an event, replace the sign-up link with the next one.</p>' + copyBox([
        ["marching", "Marching band season. What to bring, shoes, and physicals. Clear it only if that box should come off the page.", 5],
        ["marchingMusic", "Marching music link. Leave this empty until the new music is ready. Then paste the link.", 1],
        ["year", "What happens in band. Write it for a parent who is new. One idea in each paragraph. Dates belong on the calendar.", 8]
      ]) + '<div class="grid cards">' +
        blankCard("panel") +
        (data.panels || []).filter(function (item) {
          return item.id !== "store" && item.id !== "membership" && item.id !== "month" && item.id !== "facebook" && item.id !== "calendar";
        }).map(function (item) { return liveCard(item, "panel"); }).join("") +
        blankCard("note") +
        (data.notes || []).map(function (item) { return liveCard(item, "note"); }).join("") + "</div>";
    } else if (view === "tabs") {
      body = '<p class="preview-note">You do not need this for a normal change. This adds a new name at the top of the site, next to Calendar and Parents. Type the name and the words, then tap Save and publish. Uncheck Show this tab to hide it.</p><div class="grid cards">' +
        (data.tabs || []).map(function (item) { return liveCard(item, "tab"); }).join("") +
        '<article class="card live add-card" data-kind="tab" data-id="new"><p class="preview-note">Add a tab</p><label><span class="where">Name at the top</span><h3 contenteditable="true">Type the name</h3></label><label><span class="where">Details</span><p class="body" contenteditable="true">Type the details</p></label><label>Link, if this page should also open another site<input class="f-link" value=""></label><label>Words on that link<input class="f-label" value=""></label><label class="check"><input class="f-show" type="checkbox" checked> Show this tab</label></article></div>';
    } else if (view === "facebook") {
      body = '<p class="preview-note">This is the Facebook button in the menu and at the bottom of each page. Paste a new link only if the group changes. The words show after Join the parent Facebook group on the Parents page. Then tap Save and publish.</p>' +
        copyBox([
          ["facebookUrl", "Facebook link. It has to start with https://", 1],
          ["facebookNote", "The words after Join the parent Facebook group", 2]
        ]);
    } else if (view === "contact") {
      body = copyBox([
        ["schoolName", "School name", 1],
        ["schoolAddress", "School address. One line for the street, the next line for the city.", 3],
        ["schoolUrl", "School website", 1],
        ["boardNote", "The note under the board", 2],
        ["directorNote", "Extra words under the directors. The site already names the first director and their email. Leave this blank unless parents need another sentence.", 3]
      ]) + '<p class="preview-note">This is the Contacts page. Change a name or an email, or add someone at the top of that list. Then tap Save and publish. Do not list every school a director teaches. Leave Title blank unless you need one. The first director is who people are told to email about the music.</p><h2>Boosters email</h2><div class="grid cards">' +
        '<article class="card live add-card" data-kind="email" data-id="new"><p class="preview-note">Add an email</p><label>Who it is for<h3 contenteditable="true">Boosters</h3></label><label>Email address<input class="f-link" value=""></label></article>' +
        (data.emails || []).map(function (item) { return liveCard(item, "email"); }).join("") + "</div>" +
        '<h2 class="section">Board and committees</h2><div class="grid cards">' +
        '<article class="card live add-card" data-kind="person" data-id="new"><p class="preview-note">Add a person</p><label>Name<h3 contenteditable="true">Type the name</h3></label><label>Job<p class="body" contenteditable="true">Type the job</p></label></article>' +
        (data.people || []).map(function (item) { return liveCard(item, "person"); }).join("") + "</div>" +
        '<h2 class="section">Band directors</h2><div class="grid cards">' +
        '<article class="card live add-card" data-kind="director" data-id="new"><p class="preview-note">Add a director. Keep the lead director first.</p><label>Name<h3 contenteditable="true">Type the name</h3></label><label>Title. Leave this blank unless you need one.<p class="body" contenteditable="true"></p></label><label>School email<input class="f-link" value=""></label></article>' +
        (data.directors || []).map(function (item) { return liveCard(item, "director"); }).join("") + "</div>";
    } else {
      body = quickAddBox() + '<p class="preview-note">Add an event here, or tap a date in the list. You do not have to put them in order. The site sorts them. On a phone, tap Show the month if you need the calendar grid.</p>' + comingUpBox() + dayBox() +
        '<details class="month-fold" id="month-fold"' + (keepMonthOpen ? " open" : "") + '><summary>Show the month</summary>' + calendarBoard() + laterBox() + "</details>";
    }
    var storeBox = document.getElementById("store-switch");
    var lastChange = document.getElementById("last-change");
    if (storeBox && lastChange && storeBox.parentNode === box) lastChange.parentNode.insertBefore(storeBox, lastChange);
    box.innerHTML = tabs() + body;
    if (storeBox) {
      if (view === "store") {
        storeBox.hidden = false;
        var picks = box.querySelector(".page-picks");
        if (picks) picks.insertAdjacentElement("afterend", storeBox);
      } else {
        storeBox.hidden = true;
        if (lastChange && lastChange.parentNode) lastChange.parentNode.insertBefore(storeBox, lastChange);
      }
    }
    bindDrag();
    var fold = document.getElementById("month-fold");
    if (fold) fold.addEventListener("toggle", function () { keepMonthOpen = fold.open; });
  }
  function bindDrag() {
    var dragged = null;
    document.querySelectorAll("#preview article.live").forEach(function (card) {
      if (card.getAttribute("data-id") === "new" || card.hasAttribute("data-about-box")) return;
      var bar = document.createElement("p");
      bar.className = "drag-bar";
      bar.textContent = "Drag to move";
      bar.draggable = true;
      card.insertBefore(bar, card.firstChild);
      bar.addEventListener("dragstart", function (event) {
        dragged = card;
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", card.getAttribute("data-id") || "");
        card.classList.add("dragging");
      });
      bar.addEventListener("dragend", function () {
        card.classList.remove("dragging");
        if (!dragged) return;
        var kind = dragged.getAttribute("data-kind");
        dragged = null;
        applyOrder(kind);
        draw();
        say("Moved. Tap Save and publish.");
      });
      card.addEventListener("dragover", function (event) {
        if (!dragged || dragged === card) return;
        var same = dragged.getAttribute("data-kind") === card.getAttribute("data-kind");
        var ontoNew = card.getAttribute("data-id") === "new" && dragged.getAttribute("data-kind") === card.getAttribute("data-kind");
        if (!same && !ontoNew) return;
        event.preventDefault();
        var box = card.getBoundingClientRect();
        var after = event.clientY > box.top + box.height / 2;
        if (card.getAttribute("data-id") === "new" || !after) card.parentNode.insertBefore(dragged, card);
        else card.parentNode.insertBefore(dragged, card.nextSibling);
      });
    });
  }
  function applyOrder(kind) {
    harvest();
    var name = listFor(kind);
    var arr = data[name] || [];
    var ids = [];
    document.querySelectorAll("#preview article.live").forEach(function (card) {
      if (card.getAttribute("data-kind") !== kind) return;
      var id = card.getAttribute("data-id");
      if (id && id !== "new") ids.push(id);
    });
    var byId = {};
    arr.forEach(function (item) { byId[item.id] = item; });
    var next = [];
    ids.forEach(function (id) { if (byId[id]) next.push(byId[id]); });
    arr.forEach(function (item) {
      if (ids.indexOf(item.id) < 0) next.push(item);
    });
    data[name] = next;
  }
  function shrinkPhoto(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var max = 1400;
        var w = img.width;
        var h = img.height;
        if (w > max || h > max) {
          if (w > h) { h = Math.round(h * max / w); w = max; }
          else { w = Math.round(w * max / h); h = max; }
        }
        var canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        canvas.toBlob(function (blob) {
          var reader = new FileReader();
          reader.onload = function () {
            resolve({ url: URL.createObjectURL(blob), b64: String(reader.result).split(",")[1] });
          };
          reader.readAsDataURL(blob);
        }, "image/jpeg", 0.82);
      };
      img.onerror = function () { reject(); };
      img.src = URL.createObjectURL(file);
    });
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

  async function putData() {
    var token = localStorage.getItem(KEY);
    var headers = { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" };
    say("Saving. Please wait.");
    var body = JSON.stringify(data, function (key, value) {
      if (key === "fileData" || key === "pending") return undefined;
      return value;
    }, 2) + "\n";
    var current = await fetch("https://api.github.com/repos/" + REPO + "/contents/updates.json", { headers: headers });
    if (!current.ok) {
      localStorage.removeItem(KEY);
      document.getElementById("key-setup").hidden = false;
      say("Those letters did not work. Do the steps above your name, then tap Save and publish again.", true);
      return;
    }
    var file = await current.json();
    var remote = decode64(file.content);
    if (loadedCanon && canon(remote) !== loadedCanon) {
      say("Someone else saved while this page was open. Refresh this page, then make the change again.", true);
      return;
    }
    var files = [
      { path: "updates.json", content: body },
      { path: "band-calendar.ics", content: calendarIcs(data) }
    ];
    var photos = data.photos || [];
    for (var i = 0; i < photos.length; i++) {
      var photo = photos[i];
      if (!photo.pending || !photo.fileData) continue;
      files.push({ path: "images/" + photo.id + ".jpg", content: photo.fileData, encoding: "base64" });
    }
    document.querySelectorAll("#preview article.live[data-kind='fund']").forEach(function (card) {
      var shot = window.__fundShots && window.__fundShots.get(card);
      if (!shot) return;
      var id = card.getAttribute("data-id");
      if (!id || id === "new") return;
      var item = (data.fundraisers || []).filter(function (row) { return row.id === id; })[0];
      if (!item) return;
      var safe = String(id).replace(/[^a-z0-9-]/gi, "") || "fund";
      item.image = "images/" + safe + ".jpg";
      item.fileData = shot.b64;
      item.pending = true;
    });
    var fundFiles = data.fundraisers || [];
    for (var f = 0; f < fundFiles.length; f++) {
      var fund = fundFiles[f];
      if (!fund.pending || !fund.fileData) continue;
      files.push({ path: fund.image, content: fund.fileData, encoding: "base64" });
    }
    body = JSON.stringify(data, function (key, value) {
      if (key === "fileData" || key === "pending") return undefined;
      return value;
    }, 2) + "\n";
    files[0].content = body;
    var who = window.EditorLog ? EditorLog.readBox() : "";
    if (who && window.EditorLog && EditorLog.logText) {
      var log = await EditorLog.logText(token, "website", who);
      if (log) files.push({ path: "last-edit.json", content: log });
    }
    var saved = window.EditorLog && EditorLog.commit
      ? await EditorLog.commit(token, "Update the band site" + (who ? " (" + who + ")" : ""), files)
      : { ok: false, status: 0 };
    if (!saved.ok) {
      if (saved.status === 401) {
        localStorage.removeItem(KEY);
        document.getElementById("key-setup").hidden = false;
        say("Those letters did not work. Do the steps above your name, then tap Save and publish again.", true);
      } else if (saved.status === 422 || saved.status === 409) {
        say("Someone else saved while this page was open. Refresh this page, then make the change again.", true);
      } else {
        say("It did not save. Wait a minute and tap Save and publish again.", true);
      }
      return;
    }
    photos.forEach(function (photo) {
      if (!photo.pending || !photo.fileData) return;
      photo.src = "images/" + photo.id + ".jpg";
      delete photo.pending;
      delete photo.fileData;
    });
    (data.fundraisers || []).forEach(function (item) {
      delete item.pending;
      delete item.fileData;
    });
    loadedCanon = canon(body);
    document.getElementById("key-setup").hidden = true;
    if (window.EditorLog) EditorLog.show();
    say("Saved" + (who ? " by " + who : "") + ". The website will show it in about a minute.");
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
      say("One time on this computer: follow the steps, paste the letters, then tap Save and publish again.", true);
      document.getElementById("key-setup").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (window.EditorLog && !EditorLog.readBox()) {
      say("Type your name so we know who saved this.", true);
      var nameBox = document.getElementById("editor-name-save");
      if (nameBox) nameBox.focus();
      return;
    }
    harvest();
    putData();
  });
  document.getElementById("preview").addEventListener("change", function (event) {
    if (event.target.classList && event.target.classList.contains("f-photo")) {
      var input = event.target;
      var file = input.files && input.files[0];
      var shotCard = input.closest("article");
      if (!file || !shotCard) return;
      shrinkPhoto(file).then(function (shot) {
        if (!window.__fundShots) window.__fundShots = new WeakMap();
        window.__fundShots.set(shotCard, shot);
        var img = shotCard.querySelector("img.fund-shot");
        if (!img) {
          img = document.createElement("img");
          img.className = "fund-shot fund-logo";
          input.parentNode.insertBefore(img, input);
        }
        var logoBox = shotCard.querySelector(".f-logo");
        img.className = "fund-shot " + (logoBox && logoBox.checked ? "fund-logo" : "flyer");
        img.src = shot.url;
      }).catch(function () {
        say("That picture did not open. Try a different one.", true);
      });
      return;
    }
    if (event.target.classList && event.target.classList.contains("f-logo")) {
      var logoCard = event.target.closest("article");
      var logoImg = logoCard && logoCard.querySelector("img.fund-shot");
      if (logoImg) logoImg.className = "fund-shot " + (event.target.checked ? "fund-logo" : "flyer");
      return;
    }
    if (!event.target.classList || !event.target.classList.contains("f-date")) return;
    var card = event.target.closest("article");
    if (!card) return;
    var shown = card.querySelector(".date-shown");
    var words = card.querySelector(".f-words");
    var kick = card.querySelector(".kicker");
    if (event.target.value) {
      var line = spoken(event.target.value);
      if (shown) shown.textContent = "This shows on the site as " + line + ".";
      if (kick) kick.textContent = line;
      if (words) words.parentNode.hidden = true;
    } else {
      if (shown) shown.textContent = "Pick a day. If it is not one day, type the words.";
      if (words) words.parentNode.hidden = false;
      else {
        var label = document.createElement("label");
        label.innerHTML = '<span class="where">Words, if this is not one day</span><input class="f-words" value="">';
        if (shown) shown.insertAdjacentElement("afterend", label);
      }
    }
  });
  document.getElementById("preview").addEventListener("click", function (event) {
    if (event.target.id === "about-add") {
      var addRow = event.target.closest("p");
      if (addRow) addRow.insertAdjacentHTML("beforebegin", aboutBoxHtml({ title: "", prose: "", items: "" }));
      return;
    }
    if (event.target.closest(".about-remove")) {
      var gone = event.target.closest("[data-about-box]");
      if (gone) gone.remove();
      return;
    }
    var pick = event.target.closest(".pick");
    if (pick) {
      harvest();
      view = pick.getAttribute("data-view");
      var nextHash = view === "calendar" ? "#calendar" : view === "tabs" ? "#tabs" : view === "store" ? "#store" : view === "facebook" ? "#facebook" : "";
      history.replaceState(null, "", location.pathname + location.search + nextHash);
      draw();
      return;
    }
    if (event.target.id === "add-month" || event.target.id === "add-year") {
      readDayEditor();
      if (event.target.id === "add-month") pushEnd(1);
      else pushSchoolYear();
      shownMonth = monthList().length - 1;
      draw();
      say("Month added. Tap Save and publish.");
      var board = document.getElementById("edit-cal");
      if (board) board.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    var monthMove = event.target.closest("#edit-prev, #edit-next");
    if (monthMove && !monthMove.disabled) {
      readDayEditor();
      if (monthMove.id === "edit-prev" && shownMonth > 0) shownMonth -= 1;
      if (monthMove.id === "edit-next" && shownMonth < monthList().length - 1) shownMonth += 1;
      draw();
      return;
    }
    var dayBtn = event.target.closest("button.day, button.upcoming-day");
    if (dayBtn && dayBtn.getAttribute("data-date")) {
      readDayEditor();
      pickedDay = dayBtn.getAttribute("data-date");
      showMonthOf(pickedDay);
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
    if (event.target.id === "day-add-more") {
      var more = document.getElementById("day-more");
      if (more) more.hidden = false;
      event.target.hidden = true;
      var addedName = document.getElementById("day-new");
      if (addedName) addedName.focus();
      return;
    }
    if (event.target.classList.contains("day-remove")) {
      var row = event.target.closest(".day-row");
      if (!row) return;
      removeDayRow(row);
      draw();
      say("Taken off that day. Tap Save and publish.");
      return;
    }
    if (event.target.classList.contains("add-link")) {
      var linkCard = event.target.closest("article");
      var box = linkCard && linkCard.querySelector(".link-box");
      if (box) box.hidden = false;
      event.target.parentNode.hidden = true;
      return;
    }
    var card = event.target.closest("article");
    if (!card) return;
    var kind = card.getAttribute("data-kind");
    var id = card.getAttribute("data-id");
    var dir = event.target.classList.contains("up") ? -1 : event.target.classList.contains("down") ? 1 : 0;
    if (dir) {
      harvest();
      var listName = listFor(kind);
      var arr = data[listName] || [];
        var i2 = arr.findIndex(function (row) { return row.id === id; });
        var j2 = i2 + dir;
        if (i2 < 0 || j2 < 0 || j2 >= arr.length) return;
        var swap2 = arr[i2];
        arr[i2] = arr[j2];
        arr[j2] = swap2;
      draw();
      say("Moved. Tap Save and publish.");
      return;
    }
    if (!event.target.classList.contains("remove")) return;
    harvest();
    if (id === "new") return;
    var listName2 = listFor(kind);
    data[listName2] = (data[listName2] || []).filter(function (item) { return item.id !== id; });
    draw();
    say("Taken off. Tap Save and publish.");
  });
  document.getElementById("preview").addEventListener("focusin", function (event) {
    var t = event.target;
    if (!t || t.getAttribute("contenteditable") !== "true") return;
    var words = ["Type the day", "Type the name", "Type what shows here", "Type what parents should read", "Type the details", "Type the job", "Type the caption"];
    if (words.indexOf((t.innerText || "").trim()) < 0) return;
    var range = document.createRange();
    range.selectNodeContents(t);
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  });
  function moneyAmount(value, fallback) {
    var raw = String(value == null || value === "" ? fallback : value).replace(/[^0-9.]/g, "");
    var n = Number(raw);
    if (!raw || !isFinite(n) || n < 0) return String(fallback);
    if (Math.round(n) === n) return String(Math.round(n));
    return n.toFixed(2).replace(/\.?0+$/, "");
  }
  function readStoreSwitch() {
    var box = document.getElementById("store-open");
    var urlBox = document.getElementById("store-url");
    var bandBox = document.getElementById("band-fee");
    var memberBox = document.getElementById("member-fee");
    if (!box) return;
    var url = (urlBox && urlBox.value.trim()) || "https://www.zeffy.com/en-US/ticketing/chs-band-store";
    data.storeOpen = box.checked;
    data.storeUrl = url;
    if (bandBox) data.bandFee = moneyAmount(bandBox.value, "35");
    if (memberBox) data.membershipFee = moneyAmount(memberBox.value, "15");
    (data.panels || []).forEach(function (item) {
      if (item.id !== "store" && item.id !== "membership") return;
      item.link = box.checked ? url : "";
      item.linkLabel = box.checked ? (item.id === "store" ? "Open the band store" : "Pay membership") : "";
    });
  }
  function showStoreSwitch() {
    var box = document.getElementById("store-open");
    var urlBox = document.getElementById("store-url");
    var note = document.getElementById("store-switch-note");
    var urlLabel = document.getElementById("store-url-label");
    var bandBox = document.getElementById("band-fee");
    var memberBox = document.getElementById("member-fee");
    if (!box) return;
    box.checked = !!data.storeOpen;
    if (urlBox) urlBox.value = data.storeUrl || "https://www.zeffy.com/en-US/ticketing/chs-band-store";
    if (bandBox) bandBox.value = data.bandFee || "35";
    if (memberBox) memberBox.value = data.membershipFee || "15";
    if (urlLabel) urlLabel.hidden = !box.checked;
    if (note) note.textContent = box.checked ? "The store is open. Parents can buy and pay." : "The store is closed. Parents cannot buy or pay.";
  }
  function hex(buf) {
    return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }
  function unlock() {
    document.getElementById("gate").hidden = true;
    document.getElementById("ready").hidden = false;
    localStorage.setItem("chsband-edit-ok", "1");
    if (window.EditorLog) {
      EditorLog.fillBox();
      EditorLog.show();
    }
    if (data.news) draw();
  }
  document.getElementById("store-open").addEventListener("change", function () {
    var urlLabel = document.getElementById("store-url-label");
    var note = document.getElementById("store-switch-note");
    if (urlLabel) urlLabel.hidden = !this.checked;
    if (note) note.textContent = this.checked ? "The store is open. Parents can buy and pay. Tap Save and publish." : "The store is closed. Parents cannot buy or pay. Tap Save and publish.";
  });
  document.getElementById("gate-go").addEventListener("click", function () {
    var nameField = document.getElementById("editor-name");
    var who = nameField ? nameField.value.trim() : "";
    var el = document.getElementById("gate-status");
    if (!who) {
      el.textContent = "Type your name, then open the page.";
      el.className = "status bad";
      if (nameField) nameField.focus();
      return;
    }
    if (window.EditorLog) EditorLog.setName(who);
    var pw = document.getElementById("gate-pw").value;
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(pw)).then(function (buf) {
      if (hex(buf) === PASS || hex(buf) === DIRECTOR_PASS) unlock();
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
  var tokenBox = document.getElementById("token");
  if (tokenBox) tokenBox.addEventListener("keydown", function (event) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    document.getElementById("save-all").click();
  });
  if (localStorage.getItem("chsband-edit-ok")) unlock();
  fetch("updates.json?v=46", { cache: "no-store" }).then(function (r) { return r.text(); }).then(function (text) {
    loadedCanon = canon(text);
    var json = JSON.parse(text);
    data = json;
    if (!data.notes) data.notes = [];
    if (!data.newsletters) data.newsletters = [];
    if (!data.homeNotes) data.homeNotes = [];
    if (!data.tabs) data.tabs = [];
    if (!data.emails || !data.emails.length) {
      data.emails = [{ id: "info", label: "Boosters", address: "info@centralbandboosters.org" }];
    }
    if (!data.storeItems) data.storeItems = [];
    if (!data.copy) data.copy = {};
    if (!data.storeUrl) data.storeUrl = "https://www.zeffy.com/en-US/ticketing/chs-band-store";
    showStoreSwitch();
    if (!document.getElementById("ready").hidden) draw();
  }).catch(function () { say("The page did not load. Refresh and try again.", true); });
})();
