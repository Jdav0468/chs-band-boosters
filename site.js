(function () {
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function safeLink(url) {
    var u = String(url || "").trim();
    if (/^https:\/\//i.test(u) || /^mailto:/i.test(u)) return u;
    return "";
  }

  function paragraphs(text) {
    return String(text || "").split(/\n\n+/).filter(Boolean).map(function (p) {
      var html = esc(p).replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, function (_, label, url) {
        return '<a href="' + url + '">' + label + "</a>";
      }).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, function (mail) {
        return '<a href="mailto:' + mail + '">' + mail + "</a>";
      });
      return "<p>" + html + "</p>";
    }).join("");
  }

  function linkHtml(item) {
    var href = safeLink(item.link);
    if (!href) return "";
    var label = item.linkLabel || href;
    return '<p><a href="' + esc(href) + '">' + esc(label) + "</a></p>";
  }

  function todayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function dateOf(item) {
    if (item.cal && /^\d{4}-\d{2}-\d{2}$/.test(item.cal)) return item.cal;
    var w = String(item.when || "");
    var names = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
    var m = w.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(\d{4})/i);
    if (!m) return "";
    var month = names.indexOf(m[1].toLowerCase()) + 1;
    return m[3] + "-" + String(month).padStart(2, "0") + "-" + String(m[2]).padStart(2, "0");
  }

  function happened(item) {
    if (item.past) return true;
    var d = dateOf(item);
    return Boolean(d) && d < todayKey();
  }

  function current(item) {
    return !happened(item);
  }

  function bySoonest(a, b) {
    var da = dateOf(a);
    var db = dateOf(b);
    if (da && db) return da < db ? -1 : da > db ? 1 : 0;
    if (da) return -1;
    if (db) return 1;
    return 0;
  }

  function byFund(a, b) {
    function ongoing(item) {
      return /^ongoing$/i.test(String(item.when || "").trim());
    }
    var ao = ongoing(a) ? 0 : 1;
    var bo = ongoing(b) ? 0 : 1;
    if (ao !== bo) return ao - bo;
    return bySoonest(a, b);
  }

  function byLatest(a, b) {
    var da = dateOf(a);
    var db = dateOf(b);
    if (da && db) return da > db ? -1 : da < db ? 1 : 0;
    if (da) return -1;
    if (db) return 1;
    return 0;
  }

  function splitByDate(list) {
    var soon = [];
    var past = [];
    list.forEach(function (item) {
      if (happened(item)) past.push(item);
      else soon.push(item);
    });
    soon.sort(bySoonest);
    past.sort(byLatest);
    return { soon: soon, past: past };
  }

  function card(item, href, share, foot) {
    var title = href
      ? '<h3><a href="' + esc(href) + '">' + esc(item.title) + "</a></h3>"
      : "<h3>" + esc(item.title) + "</h3>";
    var pic = "";
    if (item.image && String(item.image).indexOf("images/") === 0) {
      var file = esc(item.image);
      if (item.imageKind === "logo") {
        pic = '<img class="fund-logo' + (item.imageWide ? " wide" : "") + '" src="' + file + '" alt="' + esc(item.title) + ' logo">';
      } else {
        pic = '<a href="' + file + '" target="_blank" rel="noopener"><img class="flyer" src="' + file + '" alt="' + esc(item.title) + ' flyer"></a>' +
          '<p><a href="' + file + '" target="_blank" rel="noopener">Open, save, or share the flyer</a></p>';
      }
    }
    var shareBtn = share
      ? '<p><button type="button" class="share-fund" data-share="' + esc(item.id) + '">Share this fundraiser</button></p>'
      : "";
    return '<article class="card" id="' + esc(item.id) + '">' +
      '<p class="kicker">' + esc(item.when) + "</p>" + title +
      pic + paragraphs(item.text) + linkHtml(item) + shareBtn + (foot || "") + "</article>";
  }

  function timePhrase(text) {
    var bits = [];
    var re = /(\d{1,2}:\d{2})\s*(?:(?:to|–|-)\s*(\d{1,2}(?::\d{2})?)\s*)?(AM|PM|am|pm)?/g;
    var match;
    var source = String(text || "");
    while ((match = re.exec(source))) {
      var ap = match[3] ? " " + match[3].toUpperCase() : "";
      var bit = match[2] ? match[1] + "–" + match[2] + ap : match[1] + ap;
      if (bits.indexOf(bit) === -1) bits.push(bit);
      if (bits.length === 2) break;
    }
    return bits.join(", ");
  }
  function labelHasTime(label) {
    return /\d{1,2}:\d{2}/.test(label) || /\d\s*(am|pm)/i.test(label) || /\d[–-]\d/.test(label);
  }
  function lineIsItem(line) {
    return /^[-•]\s+/.test(line);
  }
  function splitDash(label) {
    var text = String(label || "");
    var bits = text.split(/\s+[—–]\s+/);
    if (bits.length < 2) return { name: text, time: "" };
    return { name: bits[0], time: bits.slice(1).join(" ") };
  }
  function withTime(label, item) {
    if (!label || labelHasTime(label)) return label;
    var time = timePhrase(item.homeText) || timePhrase(item.text);
    return time ? label + " " + time : label;
  }
  function plainLabel(text) {
    return String(text || "").toLowerCase().replace(/[·•|]/g, " ").replace(/[–—-]/g, "-").replace(/\s+/g, " ").trim();
  }
  function labelWords(text) {
    return plainLabel(text).split(" ").filter(Boolean);
  }
  function covers(hay, needle) {
    var bag = labelWords(hay);
    return labelWords(needle).every(function (word) {
      var index = bag.indexOf(word);
      if (index < 0) return false;
      bag.splice(index, 1);
      return true;
    });
  }
  function fold(prev, label) {
    if (!prev) return label;
    if (!label) return prev;
    var same = covers(prev, label) && covers(label, prev);
    if (same) return label.length < prev.length ? label : prev;
    if (covers(prev, label)) return prev;
    if (covers(label, prev)) return label;
    return prev + " · " + label;
  }
  function eventName(label) {
    return splitDash(label).name;
  }
  function summarize(mark) {
    mark.label = mark.events.map(function (ev) { return eventName(ev.label); }).join(" · ");
    mark.time = mark.events.map(function (ev) { return ev.time; }).filter(Boolean).join(" · ");
    mark.location = mark.events.map(function (ev) { return ev.location; }).filter(function (value, index, list) {
      return value && list.indexOf(value) === index;
    }).join(" · ");
    mark.note = mark.events.map(function (ev) { return ev.note; }).filter(Boolean).join(" · ");
    var linked = mark.events.filter(function (ev) { return ev.href; })[0];
    mark.href = linked ? linked.href : "";
  }
  function dayEventsHtml(mark, dayNum) {
    var events = mark.events && mark.events.length ? mark.events : [{
      label: mark.label,
      time: mark.time,
      location: mark.location,
      note: mark.note,
      href: mark.href
    }];
    var shared = onlyHref(mark);
    var blocks = events.map(function (ev) {
      var parts = splitDash(ev.label);
      var time = ev.time || parts.time;
      var extra = [time, ev.location, ev.note].filter(Boolean).map(esc).join("<br>");
      var inner = esc(parts.name) + (extra ? "<small>" + extra + "</small>" : "");
      if (!shared && ev.href) return '<a class="ev" href="' + esc(ev.href) + '">' + inner + "</a>";
      return '<span class="ev">' + inner + "</span>";
    }).join("");
    return "<b>" + dayNum + "</b><span>" + blocks + "</span>";
  }
  function onlyHref(mark) {
    var hrefs = (mark.events || []).map(function (ev) { return ev.href || ""; }).filter(Boolean);
    if (!hrefs.length) return "";
    return hrefs.every(function (href) { return href === hrefs[0]; }) ? hrefs[0] : "";
  }
  function marks(data) {
    var out = {};
    function put(date, label, href, school, extra) {
      if (!date || !label) return;
      extra = extra || {};
      var ev = {
        label: label,
        time: String(extra.time || "").trim(),
        location: String(extra.location || "").trim(),
        note: String(extra.note || "").trim(),
        href: href || "",
        school: !!school
      };
      var prev = out[date];
      if (!prev) {
        out[date] = {
          href: ev.href,
          label: eventName(ev.label),
          school: ev.school,
          band: !ev.school,
          time: ev.time,
          location: ev.location,
          note: ev.note,
          events: [ev]
        };
        return;
      }
      var merged = false;
      prev.events.forEach(function (old) {
        if (merged) return;
        var same = covers(old.label, ev.label) && covers(ev.label, old.label);
        var oldBroader = covers(old.label, ev.label);
        var evBroader = covers(ev.label, old.label);
        if (!(same || oldBroader || evBroader)) return;
        if (same) {
          if (eventName(ev.label).length < eventName(old.label).length) old.label = ev.label;
        } else if (evBroader) old.label = ev.label;
        if (!old.time && ev.time) old.time = ev.time;
        if (!old.location && ev.location) old.location = ev.location;
        if (!old.note && ev.note) old.note = ev.note;
        if (ev.href) old.href = ev.href;
        if (ev.school) old.school = true;
        merged = true;
      });
      if (!merged) prev.events.push(ev);
      if (school) prev.school = true;
      else prev.band = true;
      summarize(prev);
    }
    (data.dates || []).forEach(function (item) {
      put(item.date, item.label, "", !!item.school, { time: item.time, location: item.location, note: item.note });
    });
    function add(item, page) {
      if (!item.cal) return;
      var label = item.calLabel || item.title;
      var time = String(item.calTime || "").trim() || timePhrase(item.homeText) || timePhrase(item.text);
      put(item.cal, label, page + ".html#" + item.id, String(item.id || "").indexOf("school-") === 0, {
        time: time,
        location: item.calLocation,
        note: item.calNote
      });
      if (!item.calEnd || item.calEnd <= item.cal) return;
      var href = page + ".html#" + item.id;
      var cursor = item.cal;
      while (cursor < item.calEnd) {
        var bits = cursor.split("-");
        var next = new Date(Date.UTC(Number(bits[0]), Number(bits[1]) - 1, Number(bits[2]) + 1));
        cursor = next.toISOString().slice(0, 10);
        var mark = out[cursor];
        if (!mark) continue;
        mark.events.forEach(function (ev) {
          if (ev.href) return;
          if (covers(ev.label, label) && covers(label, ev.label)) ev.href = href;
        });
        summarize(mark);
      }
    }
    (data.news || []).forEach(function (item) { add(item, "news"); });
    (data.fundraisers || []).forEach(function (item) { add(item, "fundraising"); });
    return out;
  }

  function monthBlock(year, month, marked) {
    var first = new Date(year, month - 1, 1).getDay();
    var count = new Date(year, month, 0).getDate();
    var cells = "";
    var names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    for (var i = 0; i < 7; i++) cells += '<div class="dow">' + names[i] + "</div>";
    for (var b = 0; b < first; b++) cells += '<div class="day empty"></div>';
    for (var d = 1; d <= count; d++) {
      var key = year + "-" + String(month).padStart(2, "0") + "-" + String(d).padStart(2, "0");
      var mark = marked[key];
      if (mark) {
        var kind = mark.school && mark.band ? " both" : (mark.school ? " school" : "");
        var inner = dayEventsHtml(mark, d);
        var href = onlyHref(mark);
        if (href) cells += '<a class="day mark' + kind + '" href="' + esc(href) + '">' + inner + "</a>";
        else cells += '<div class="day mark' + kind + '">' + inner + "</div>";
      } else {
        cells += '<div class="day"><b>' + d + "</b></div>";
      }
    }
    return '<section class="section"><h2>' + MONTHS[month - 1] + " " + year + "</h2>" +
      '<div class="cal" aria-label="' + MONTHS[month - 1] + " " + year + '">' + cells + "</div></section>";
  }

  function leadDirector(data) {
    var list = data.directors || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && String(list[i].name || "").trim() && String(list[i].email || "").trim()) return list[i];
    }
    return null;
  }
  function boostersEmail(data) {
    var list = data.emails || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && String(list[i].address || "").trim()) return String(list[i].address).trim();
    }
    return "info@centralbandboosters.org";
  }
  function musicSentence(data) {
    var person = leadDirector(data);
    var mail = boostersEmail(data);
    if (!person) return "Questions about the music go to the band directors. Booster questions go to " + mail + ".";
    return "Questions about the music go to " + String(person.name).trim() + " at " + String(person.email).trim() + ". Booster questions go to " + mail + ".";
  }
  function sameDaySentence(data) {
    var person = leadDirector(data);
    var who = person ? (String(person.name).trim() + " at " + String(person.email).trim()) : "a band director";
    return "For same-day changes, check ParentSquare or the director's email. Those will not be posted on Facebook. This website is not updated that fast. If you are not getting director emails, email " + who + ".";
  }
  function linkEmails(text) {
    return esc(text).replace(/([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, function (addr) {
      return '<a href="mailto:' + addr + '">' + addr + "</a>";
    });
  }
  function looksLikeMusic(title, id) {
    return /concert|rehearsal|playing test|audition|jazz|parade|contest|festival|camp|recital|performance|clinic/i.test(String(title || "") + " " + String(id || ""));
  }
  function moneyAmount(value, fallback) {
    var raw = String(value == null || value === "" ? fallback : value).replace(/[^0-9.]/g, "");
    var n = Number(raw);
    if (!raw || !isFinite(n) || n < 0) return String(fallback);
    if (Math.round(n) === n) return String(Math.round(n));
    return n.toFixed(2).replace(/\.?0+$/, "");
  }

  function fillCopy(data) {
    var copy = data.copy || {};
    function putText(id, key) {
      var el = document.getElementById(id);
      if (el && copy[key]) el.textContent = copy[key];
    }
    putText("home-line", "homeLine");
    document.querySelectorAll(".marching-block").forEach(function (block) {
      var box = block.querySelector(".marching-copy");
      if (!box) return;
      if (copy.marching) {
        block.hidden = false;
        var marchingText = String(copy.marching)
          .replace(/\n+Questions go to Ms\. Wootten[\s\S]*$/i, "")
          .replace(/\n+Questions about the music[\s\S]*$/i, "")
          .trim();
        box.innerHTML = paragraphs(marchingText) + '<p class="music-ask">' + linkEmails(musicSentence(data)) + "</p>";
      } else {
        block.hidden = true;
        box.innerHTML = "";
      }
    });
    var musicUrl = String(copy.marchingMusic || "").trim();
    document.querySelectorAll(".marching-music").forEach(function (el) {
      if (/^https?:\/\//i.test(musicUrl)) {
        el.hidden = false;
        el.innerHTML = 'This year\'s music is ready. <a href="' + esc(musicUrl) + '">Open the marching music</a>. If you are not sure which part to play, ask a director.';
      } else {
        el.hidden = true;
        el.innerHTML = "";
      }
    });
    var yearBox = document.getElementById("year-copy");
    if (yearBox && copy.year) yearBox.innerHTML = paragraphs(copy.year);
    putText("calendar-line", "calendarLine");
    putText("board-note", "boardNote");
    var directorNote = document.getElementById("director-note");
    if (directorNote) {
      var extra = String(copy.directorNote || "").trim();
      if (/^Questions about music/i.test(extra)) extra = "";
      var noteHtml = "<p>" + linkEmails(musicSentence(data)) + "</p>";
      if (extra) noteHtml += paragraphs(extra);
      directorNote.innerHTML = noteHtml;
    }
    putText("facebook-join", "facebookNote");
    var about = document.getElementById("about-copy");
    var waysHelp = document.getElementById("ways-help");
    if (waysHelp) waysHelp.remove();
    if (about && copy.about) {
      about.innerHTML = String(copy.about).split(/\n\n+/).filter(Boolean).map(function (block, index) {
        if (index === 0) return "<p>" + esc(block) + "</p>";
        var lines = block.split(/\n/).map(function (line) { return line.trim(); }).filter(Boolean);
        var title = lines.length && lineIsItem(lines[0]) ? "" : (lines.shift() || "");
        var items = [];
        var prose = [];
        lines.forEach(function (line) {
          if (lineIsItem(line)) items.push(line.replace(/^[-•]\s+/, ""));
          else prose.push(line);
        });
        var body = "";
        if (prose.length) body += "<p>" + esc(prose.join(" ")) + "</p>";
        if (items.length) body += '<ul class="about-list">' + items.map(function (item) { return "<li>" + esc(item) + "</li>"; }).join("") + "</ul>";
        return '<div class="about-point">' + (title ? "<h3>" + esc(title) + "</h3>" : "") + body + "</div>";
      }).join("");
    }
    if (about && waysHelp) about.appendChild(waysHelp);
    var rules = document.getElementById("concert-rules");
    if (rules && copy.concert) {
      rules.innerHTML = String(copy.concert).split(/\n+/).filter(Boolean).map(function (line) {
        return "<li>" + esc(line) + "</li>";
      }).join("");
    }
    if (copy.facebookUrl && /^https:\/\//i.test(copy.facebookUrl)) {
      document.querySelectorAll("a.fb").forEach(function (link) { link.href = copy.facebookUrl; });
    }
    var schoolName = document.getElementById("school-name");
    if (schoolName && copy.schoolName) schoolName.textContent = copy.schoolName;
    var schoolAddress = document.getElementById("school-address");
    if (schoolAddress && copy.schoolAddress) {
      schoolAddress.innerHTML = esc(copy.schoolAddress).replace(/\n/g, "<br>");
    }
    var schoolUrl = document.getElementById("school-url");
    if (schoolUrl && copy.schoolUrl && /^https:\/\//i.test(copy.schoolUrl)) {
      schoolUrl.href = copy.schoolUrl;
      schoolUrl.textContent = String(copy.schoolUrl).replace(/^https?:\/\//, "");
    }
    if (copy.schoolName || copy.schoolAddress) {
      var place = [copy.schoolName, String(copy.schoolAddress || "").replace(/\n+/g, ", ")].filter(Boolean).join(", ");
      document.querySelectorAll(".footer-school").forEach(function (el) { el.textContent = place; });
    }
    var tag = document.querySelector(".brand small");
    if (tag && copy.tagline) tag.textContent = copy.tagline;
  }
  function paint(data) {
    addTabs(data);
    fillCopy(data);
    document.querySelectorAll(".same-day").forEach(function (el) {
      el.innerHTML = linkEmails(sameDaySentence(data));
    });
    document.querySelectorAll(".director-ask").forEach(function (el) {
      var person = leadDirector(data);
      if (!person) {
        el.textContent = "Talk to a director.";
        return;
      }
      el.innerHTML = "Talk to a director. Questions go to " + esc(String(person.name).trim()) + ' at <a href="mailto:' + esc(String(person.email).trim()) + '">' + esc(String(person.email).trim()) + "</a>.";
    });
    var news = data.news || [];
    var funds = data.fundraisers || [];
    window.__chsFunds = funds;
    var marked = marks(data);
    var nextMeet = document.getElementById("next-meet");
    if (nextMeet) {
      var meetToday = todayKey();
      var meetKeys = Object.keys(marked).filter(function (key) {
        return /^\d{4}-\d{2}-\d{2}$/.test(key) && key >= meetToday && /booster meeting/i.test(marked[key].label || "");
      }).sort();
      if (!meetKeys.length) {
        nextMeet.innerHTML = "<h2>Next booster meeting</h2><p>The next meeting is not on the calendar yet.</p>";
      } else {
        var meetKey = meetKeys[0];
        var meet = marked[meetKey];
        var meetParts = meetKey.split("-");
        var meetNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
        var meetDay = meetNames[new Date(Number(meetParts[0]), Number(meetParts[1]) - 1, Number(meetParts[2])).getDay()];
        var meetWhen = meetDay + ", " + MONTHS[Number(meetParts[1]) - 1] + " " + Number(meetParts[2]) + ", " + meetParts[0];
        var meetTitle = esc(meet.label);
        nextMeet.innerHTML = "<h2>Next booster meeting</h2><p class=\"meet-when\">" + esc(meetWhen) + "</p><p>" + meetTitle + "</p>";
      }
    }
    var storeUrl = safeLink(data.storeUrl);
    var storeOpen = !!data.storeOpen && !!storeUrl;
    document.querySelectorAll("a.store").forEach(function (link) {
      link.setAttribute("href", "store.html");
      link.innerHTML = storeOpen ? 'Store <span class="store-word">open</span>' : 'Store <span class="store-word">closed</span>';
      if (storeOpen) link.classList.remove("closed");
      else link.classList.add("closed");
    });
    function feeCopy(open) {
      var band = moneyAmount(data.bandFee, "35");
      var memberAmt = moneyAmount(data.membershipFee, "15");
      var payMail = boostersEmail(data);
      var fee = "Every band student pays a $" + band + " band fee, including Color Guard. Pay the fee for each student. The show shirt is included. The fee also covers accessories, food, and other band costs. It is separate from school fees.";
      var member = " The $" + memberAmt + " booster membership is optional. It is one payment for the family, and it lets you vote at booster meetings. It does not take the place of the band fee.";
      var closed = " The band store is where both are paid. The store is closed right now, and no reopening date is set. Questions about paying go to " + payMail + ".";
      var opened = " The band store is open. Pay the band fee for each student there. The optional family membership is paid there too.";
      return fee + member + (open ? opened : closed);
    }
    var homeMember = document.getElementById("home-member");
    if (homeMember) homeMember.textContent = feeCopy(storeOpen);
    var homeBoard = document.getElementById("home-board");
    if (homeBoard && data.people && data.people.length) {
      homeBoard.innerHTML = data.people.map(function (item) {
        return "<div><b>" + esc(item.name) + "</b><span>" + esc(item.role) + "</span></div>";
      }).join("");
    }
    var homeStore = document.getElementById("store-home");
    if (homeStore) {
      homeStore.setAttribute("href", storeOpen ? storeUrl : "parents.html#store");
      homeStore.textContent = storeOpen ? "Open the band store" : "Band store is closed";
    }
    var storeNote = document.getElementById("store-note");
    if (storeNote) {
      storeNote.textContent = feeCopy(storeOpen);
      var storeLink = document.getElementById("store-note-link");
      if (storeOpen) {
        if (!storeLink) {
          storeLink = document.createElement("p");
          storeLink.id = "store-note-link";
          storeNote.insertAdjacentElement("afterend", storeLink);
        }
        storeLink.innerHTML = '<a href="' + esc(storeUrl) + '">Open the band store</a>';
      } else if (storeLink) {
        storeLink.remove();
      }
    }
    var storeStart = document.getElementById("store-start");
    if (storeStart) {
      storeStart.textContent = feeCopy(storeOpen);
    }

    function showHashed() {
      var id = "";
      try { id = decodeURIComponent(String(location.hash || "").replace(/^#/, "")); } catch (err) { return; }
      if (!id) return;
      var tries = 0;
      function go() {
        var target = document.getElementById(id);
        if (target) {
          var list = target.closest("#news-list, #fund-list");
          if (list && !document.getElementById("hash-pad")) {
            var pad = document.createElement("div");
            pad.id = "hash-pad";
            pad.style.height = "100vh";
            list.appendChild(pad);
          }
          if (Math.abs(target.getBoundingClientRect().top) > 4) target.scrollIntoView({ block: "start" });
        }
        tries += 1;
        if (tries < 10) setTimeout(go, 50);
      }
      go();
    }
    var newsList = document.getElementById("news-list");
    if (newsList) {
      function musicFoot(item) {
        if (!looksLikeMusic(item.title, item.id)) return "";
        return '<p class="music-ask">' + linkEmails(musicSentence(data)) + "</p>";
      }
      var newsSplit = splitByDate(news);
      newsSplit.soon.sort(byLatest);
      var html = newsSplit.soon.map(function (item) { return card(item, "", false, musicFoot(item)); }).join("");
      if (newsSplit.past.length) html += '<h2 class="section">Already happened</h2>' + newsSplit.past.map(function (item) { return card(item, "", false, musicFoot(item)); }).join("");
      newsList.innerHTML = html;
      showHashed();
    }

    var storeList = document.getElementById("store-list");
    if (storeList) {
      function storeCard(item) {
        var when = item.when ? '<p class="kicker">' + esc(item.when) + "</p>" : "";
        return '<article class="card" id="' + esc(item.id) + '">' + when +
          "<h3>" + esc(item.title) + "</h3>" + paragraphs(item.text) + linkHtml(item) + "</article>";
      }
      var items = (data.storeItems || []).filter(function (item) { return item.title || item.text; });
      var pay = storeOpen && storeUrl ? '<p><a href="' + esc(storeUrl) + '">Open the band store</a></p>' : "";
      var cards = items.map(storeCard).join("");
      storeList.innerHTML = "<p>" + esc(feeCopy(storeOpen)) + "</p>" + pay + (cards || "<p>Nothing is listed yet.</p>");
    }

    var fundList = document.getElementById("fund-list");
    if (fundList) {
      var fundSplit = splitByDate(funds);
      fundSplit.soon.sort(byFund);
      var fundHtml = fundSplit.soon.map(function (item) { return card(item, "", true); }).join("");
      if (fundSplit.past.length) fundHtml += '<h2 class="section">Already happened</h2>' + fundSplit.past.map(function (item) { return card(item); }).join("");
      fundList.innerHTML = fundHtml;
      showHashed();
    }

    var homeNotes = document.getElementById("home-notes");
    if (homeNotes) {
      var notes = (data.homeNotes || []).filter(function (item) { return item.title || item.text; });
      if (!notes.length) {
        homeNotes.hidden = true;
        homeNotes.innerHTML = "";
      } else {
        homeNotes.hidden = false;
        homeNotes.innerHTML = notes.map(function (item) {
          var href = safeLink(item.link);
          var link = href ? '<p><a href="' + esc(href) + '">' + esc(item.linkLabel || "Open the link") + "</a></p>" : "";
          return '<article class="card"><h2>' + esc(item.title || "Note") + "</h2>" + paragraphs(item.text) + link + "</article>";
        }).join("");
      }
    }

    var homeCards = document.getElementById("home-cards");
    if (homeCards) {
      var today = todayKey();
      var parts = today.split("-");
      var endDate = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + 14);
      var end = endDate.getFullYear() + "-" + String(endDate.getMonth() + 1).padStart(2, "0") + "-" + String(endDate.getDate()).padStart(2, "0");
      var upcoming = Object.keys(marked).filter(function (key) {
        return /^\d{4}-\d{2}-\d{2}$/.test(key) && key >= today && key <= end;
      }).sort();
      function weekdayDate(iso) {
        var parts = iso.split("-");
        var names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
        var day = names[new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).getDay()];
        return day + ", " + MONTHS[Number(parts[1]) - 1] + " " + Number(parts[2]) + ", " + parts[0];
      }
      function storyFor(href) {
        if (!href || href.indexOf("#") < 0) return null;
        var id = href.split("#")[1];
        var pool = href.indexOf("fundraising") === 0 ? funds : news;
        return pool.filter(function (item) { return item.id === id; })[0] || null;
      }
      var meetingLine = document.getElementById("meeting-line");
      if (meetingLine) meetingLine.hidden = upcoming.length > 0;
      homeCards.innerHTML = upcoming.map(function (key) {
        var mark = marked[key];
        var story = storyFor(mark.href);
        var titleText = mark.events && mark.events.length > 1
          ? mark.events.map(function (ev) {
              var name = eventName(ev.label);
              return ev.time ? name + ", " + ev.time : name;
            }).join(" · ")
          : mark.label;
        var title = mark.href && !/booster meeting/i.test(titleText)
          ? '<a href="' + esc(mark.href) + '">' + esc(titleText) + "</a>"
          : esc(titleText);
        var detail = story && story.homeText && story.homeText !== mark.label ? "<p>" + esc(story.homeText) + "</p>" : "";
        return '<article class="card"><p class="kicker">' + esc(weekdayDate(key)) + "</p><h3>" + title + "</h3>" + detail + "</article>";
      }).join("");
      if (!homeCards.innerHTML) homeCards.innerHTML = "<p>Nothing on the calendar in the next two weeks.</p>";
    }

    var homeNews = document.getElementById("home-news");
    var announce = document.getElementById("home-announce");
    if (homeNews) {
      var soonest = todayKey();
      var keys = Object.keys(marked).filter(function (key) {
        var mark = marked[key];
        return /^\d{4}-\d{2}-\d{2}$/.test(key) && key >= soonest && mark && (mark.band || mark.school);
      }).sort();
      function storyForHome(href) {
        if (!href || href.indexOf("#") < 0) return null;
        var id = href.split("#")[1];
        var pool = href.indexOf("fundraising") === 0 ? funds : news;
        return pool.filter(function (item) { return item.id === id; })[0] || null;
      }
      if (!keys.length) {
        if (announce) announce.hidden = true;
        homeNews.innerHTML = "";
      } else {
        if (announce) announce.hidden = false;
        function nextDay(iso) {
          var parts = iso.split("-");
          var d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + 1));
          return d.toISOString().slice(0, 10);
        }
        function onlyWeekendGap(start, end) {
          var parts = start.split("-");
          var d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + 1));
          while (true) {
            var iso = d.toISOString().slice(0, 10);
            if (iso >= end) return true;
            var day = d.getUTCDay();
            if (day !== 0 && day !== 6) return false;
            d.setUTCDate(d.getUTCDate() + 1);
          }
        }
        function oneLabel(mark) {
          if (!mark || !mark.events || mark.events.length !== 1) return "";
          return eventName(mark.events[0].label);
        }
        var groups = [];
        keys.forEach(function (key) {
          var mark = marked[key];
          var label = oneLabel(mark);
          var prev = groups[groups.length - 1];
          if (prev && label && prev.label === label && oneLabel(marked[prev.end]) === label) {
            var next = nextDay(prev.end);
            if (next === key || onlyWeekendGap(prev.end, key)) {
              prev.end = key;
              return;
            }
          }
          groups.push({ start: key, end: key, label: label, mark: mark });
        });
        groups = groups.slice(0, 40);
        var cards = [];
        groups.forEach(function (group) {
          if (cards.length >= 8) return;
          var key = group.start;
          var mark = marked[key];
          var events = mark.events && mark.events.length > 1 && group.end === group.start
            ? mark.events
            : [mark.events && mark.events[0] ? mark.events[0] : { label: mark.label, href: mark.href, time: mark.time, location: mark.location }];
          var parts = key.split("-");
          var names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
          var dayName = names[new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).getDay()];
          var when = dayName + ", " + MONTHS[Number(parts[1]) - 1] + " " + Number(parts[2]) + ", " + parts[0];
          if (group.end !== group.start) {
            var endParts = group.end.split("-");
            var startText = MONTHS[Number(parts[1]) - 1] + " " + Number(parts[2]);
            var endText = MONTHS[Number(endParts[1]) - 1] + " " + Number(endParts[2]);
            when = startText + " – " + endText + ", " + endParts[0];
            if (parts[0] !== endParts[0]) when = startText + ", " + parts[0] + " – " + endText + ", " + endParts[0];
          }
          events.forEach(function (ev) {
            if (cards.length >= 8) return;
            var story = storyForHome(ev.href || "");
            var title = story ? story.title : eventName(ev.label || mark.label);
            var href = ev.href || ("calendar.html?d=" + key);
            if (String(href).indexOf("news.html") === 0) href = "";
            var featured = cards.length === 0 ? " next-event" : "";
            var bits = [];
            if (ev.time && !/^(all day|tbd|time not set)$/i.test(ev.time)) bits.push(ev.time);
            if (ev.location) bits.push(ev.location);
            var facts = bits.length ? "<p class=\"event-facts\">" + esc(bits.join(" · ")) + "</p>" : "";
            if (story && safeLink(story.link)) facts += '<p><a href="' + esc(safeLink(story.link)) + '">' + esc(story.linkLabel || "Open the link") + "</a></p>";
            var musicTitle = (story && story.title) || ev.label || mark.label || "";
            var musicId = (story && story.id) || "";
            var schoolCard = story && String(story.id || "").indexOf("school-") === 0;
            if (!schoolCard && looksLikeMusic(musicTitle, musicId)) facts += '<p class="music-ask">' + linkEmails(musicSentence(data)) + "</p>";
            var body = "";
            var blurb = story && story.homeText ? story.homeText : "";
            if (featured && story && story.text) {
              var chunks = String(story.text).split(/\n\n+/).filter(Boolean);
              body = "<p>" + esc(chunks[0]) + "</p>";
              if (chunks.length > 1) {
                body += '<details class="more-details"><summary>Show the details</summary>' +
                  chunks.slice(1).map(function (part) { return "<p>" + esc(part) + "</p>"; }).join("") +
                  "</details>";
              }
            } else if (blurb) body = "<p>" + esc(blurb) + "</p>";
            var meetingCard = /booster meeting/i.test(title);
            var titleHtml = !href || meetingCard ? esc(title) : '<a href="' + esc(href) + '">' + esc(title) + "</a>";
            cards.push('<article class="card' + featured + '"><p class="kicker">' + esc(when) + '</p><h3>' + titleHtml + "</h3>" + facts + body + "</article>");
          });
        });
        homeNews.innerHTML = cards.join("");
      }
    }

    function letterKey(item) {
      var text = String((item && item.when) || "").toLowerCase();
      var names = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
      var month = -1;
      names.forEach(function (name, i) {
        if (new RegExp("\\b" + name + "\\b").test(text)) month = i;
      });
      var year = text.match(/\b(20\d{2})\b/);
      if (month >= 0 && year) return Number(year[1]) * 12 + month;
      return -1;
    }
    function newestFirst(list) {
      return list.slice().sort(function (a, b) { return letterKey(b) - letterKey(a); });
    }

    var homeLetter = document.getElementById("home-letter-card");
    var homeLetterBox = document.getElementById("home-letter");
    if (homeLetter) {
      var letters = newestFirst(data.newsletters || []);
      var newest = letters[0];
      if (!newest) {
        if (homeLetterBox) homeLetterBox.hidden = true;
        homeLetter.innerHTML = "";
      } else {
        if (homeLetterBox) homeLetterBox.hidden = false;
        var href = safeLink(newest.link);
        var open = href ? '<p><a class="help-link" href="' + esc(href) + '" target="_blank" rel="noopener">Open the newsletter</a></p>' : "";
        homeLetter.innerHTML = '<article class="card"><p class="kicker">' + esc(newest.when || "") + "</p><h3>" + esc(newest.title || "Newsletter") + "</h3>" + open + "</article>";
      }
    }

    var letterList = document.getElementById("letter-list");
    if (letterList) {
      var letters = newestFirst(data.newsletters || []);
      letterList.innerHTML = letters.length ? letters.map(function (item) {
        var href = safeLink(item.link);
        var open = href ? '<p><a class="help-link" href="' + esc(href) + '" target="_blank" rel="noopener">Open the newsletter</a></p>' : "";
        return '<article class="card"><p class="kicker">' + esc(item.when || "") + "</p><h2>" + esc(item.title || "Newsletter") + "</h2>" + open + "</article>";
      }).join("") : "<p>The next newsletter will be posted here.</p>";
    }

    var homeCal = document.getElementById("home-cal");
    if (homeCal) homeCal.innerHTML = monthBlock(2026, 12, marked);

    var calMonths = document.getElementById("cal-months");
    if (calMonths) {
      var end = [2027, 5];
      var endMatch = String(data.calendarEnd || "").match(/^(\d{4})-(\d{2})$/);
      if (endMatch) {
        var endYear = Number(endMatch[1]);
        var endMonth = Number(endMatch[2]);
        if (endYear >= 2026 && endMonth >= 1 && endMonth <= 12) end = [endYear, endMonth];
      }
      Object.keys(marked).forEach(function (key) {
        var y = Number(key.slice(0, 4));
        var m = Number(key.slice(5, 7));
        if (y > end[0] || (y === end[0] && m > end[1])) end = [y, m];
      });
      var months = [];
      var y = 2026;
      var m = 7;
      var guard = 0;
      while ((y < end[0] || (y === end[0] && m <= end[1])) && guard < 120) {
        months.push([y, m]);
        m += 1;
        if (m > 12) { m = 1; y += 1; }
        guard += 1;
      }
      Object.keys(marked).forEach(function (key) {
        var year = Number(key.slice(0, 4));
        var month = Number(key.slice(5, 7));
        if (!year || !month || year < 2026) return;
        var found = months.some(function (pair) { return pair[0] === year && pair[1] === month; });
        if (!found) months.push([year, month]);
      });
      months.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
      var now = new Date();
      var year = now.getFullYear();
      var month = now.getMonth() + 1;
      var shown = 0;
      var focusDate = "";
      try {
        var asked = new URLSearchParams(window.location.search).get("d") || "";
        if (/^\d{4}-\d{2}-\d{2}$/.test(asked)) focusDate = asked;
      } catch (err) {}
      months.forEach(function (pair, index) {
        if (focusDate) {
          if (pair[0] === Number(focusDate.slice(0, 4)) && pair[1] === Number(focusDate.slice(5, 7))) shown = index;
        } else if (pair[0] < year || (pair[0] === year && pair[1] <= month)) shown = index;
      });
      var listView = false;
      function drawMonth(restoreId) {
        var pair = months[shown];
        var year = pair[0];
        var month = pair[1];
        var first = new Date(year, month - 1, 1).getDay();
        var count = new Date(year, month, 0).getDate();
        var names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        var cells = "";
        for (var i = 0; i < 7; i++) cells += '<div class="dow">' + names[i] + "</div>";
        for (var b = 0; b < first; b++) cells += '<div class="day empty"></div>';
        for (var d = 1; d <= count; d++) {
          var key = year + "-" + String(month).padStart(2, "0") + "-" + String(d).padStart(2, "0");
          var mark = marked[key];
          var dayId = ' id="day-' + key + '"';
          var focus = key === focusDate ? " focus-day" : "";
          if (mark) {
            var kind = mark.school && mark.band ? " both" : (mark.school ? " school" : "");
            var inner = dayEventsHtml(mark, d);
            var href = onlyHref(mark);
            if (href) cells += '<a class="day mark' + kind + focus + '"' + dayId + ' href="' + esc(href) + '">' + inner + "</a>";
            else cells += '<div class="day mark' + kind + focus + '"' + dayId + '>' + inner + "</div>";
          } else {
            cells += '<div class="day"' + dayId + "><b>" + d + "</b></div>";
          }
        }
        var agenda = "";
        for (var ad = 1; ad <= count; ad++) {
          var aKey = year + "-" + String(month).padStart(2, "0") + "-" + String(ad).padStart(2, "0");
          var aMark = marked[aKey];
          if (!aMark || !aMark.events) continue;
          var aParts = aKey.split("-");
          var aNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
          var aWhen = aNames[new Date(Number(aParts[0]), Number(aParts[1]) - 1, Number(aParts[2])).getDay()] + ", " + MONTHS[month - 1] + " " + ad;
          var blocks = aMark.events.map(function (ev) {
            var bits = [];
            if (ev.time) bits.push(ev.time);
            if (ev.location && !/^(tbd|none|n\/a)$/i.test(ev.location)) bits.push(ev.location);
            var more = ev.href ? '<a href="' + esc(ev.href) + '">Details</a>' : "";
            return '<span class="agenda-ev"><strong>' + esc(eventName(ev.label)) + "</strong>" + (bits.length ? "<small>" + esc(bits.join(" · ")) + "</small>" : "") + more + "</span>";
          }).join("");
          var rowFocus = aKey === focusDate ? " focus-day" : "";
          agenda += '<div class="agenda-row' + rowFocus + '" id="agenda-' + aKey + '"><b>' + esc(aWhen) + "</b><span>" + blocks + "</span></div>";
        }
        var monthName = MONTHS[month - 1] + " " + year;
        calMonths.innerHTML =
          '<div class="cal-board' + (listView ? " view-list" : " view-month") + '">' +
          '<div class="cal-head">' +
          '<button type="button" class="month-btn" id="month-prev" aria-label="Previous month"' + (shown === 0 ? " disabled" : "") + ">&#8249;</button>" +
          '<h2 id="month-title" aria-live="polite">' + monthName + "</h2>" +
          '<button type="button" class="month-btn" id="month-next" aria-label="Next month"' + (shown === months.length - 1 ? " disabled" : "") + ">&#8250;</button>" +
          "</div>" +
          '<div class="cal-views" role="group" aria-label="Calendar view">' +
          '<button type="button" id="view-month" aria-pressed="' + (listView ? "false" : "true") + '">Month</button>' +
          '<button type="button" id="view-list" aria-pressed="' + (listView ? "true" : "false") + '">List</button>' +
          "</div>" +
          '<div class="cal" aria-label="' + monthName + '">' + cells + "</div>" +
          '<div class="cal-agenda" aria-label="' + monthName + ' list">' + (agenda || "<p>Nothing is on this month.</p>") + "</div>" +
          "</div>";
        var prev = document.getElementById("month-prev");
        var next = document.getElementById("month-next");
        if (prev) prev.addEventListener("click", function () {
          if (shown > 0) { shown -= 1; drawMonth("month-prev"); }
        });
        if (next) next.addEventListener("click", function () {
          if (shown < months.length - 1) { shown += 1; drawMonth("month-next"); }
        });
        var monthBtn = document.getElementById("view-month");
        var listBtn = document.getElementById("view-list");
        if (monthBtn) monthBtn.addEventListener("click", function () { listView = false; drawMonth("view-month"); });
        if (listBtn) listBtn.addEventListener("click", function () { listView = true; drawMonth("view-list"); });
        if (restoreId) {
          var again = document.getElementById(restoreId);
          if (again && !again.disabled) again.focus();
        }
        if (focusDate) {
          var hit = document.getElementById((listView ? "agenda-" : "day-") + focusDate);
          if (hit && !window.__scrolledDay) {
            hit.scrollIntoView({ block: "center" });
            window.__scrolledDay = true;
          }
        }
      }
      drawMonth();
    }

    var panels = document.getElementById("parent-panels");
    if (panels && data.panels && data.panels.length) {
      var notes = data.notes || [];
      var noteHtml = notes.map(function (item) {
        return '<section class="panel"><h2>' + esc(item.title) + "</h2>" + paragraphs(item.text) + linkHtml(item) + "</section>";
      }).join("");
      panels.innerHTML = noteHtml + data.panels.filter(function (item) {
        return item.id !== "membership" && item.id !== "month" && item.id !== "facebook" && item.id !== "calendar";
      }).map(function (item) {
        if (item.id === "month") {
          return '<section class="panel"><h2>' + esc(item.title) + '</h2><div id="this-month"></div></section>';
        }
        return '<section class="panel" id="' + esc(item.id) + '"><h2>' + esc(item.title) + "</h2>" +
          paragraphs(item.text) + linkHtml(item) + "</section>";
      }).join("");
    }
    var storeSec = document.getElementById("store");
    if (storeSec) {
      var storeHead = storeSec.querySelector("h2");
      var storeTitle = storeHead ? storeHead.textContent : "Band store";
      storeSec.innerHTML = "<h2>" + esc(storeTitle) + "</h2><p>" + esc(feeCopy(storeOpen)) + "</p><p><a href=\"store.html\">Open the store page</a></p>";
    }

    var monthBox = document.getElementById("this-month");
    if (monthBox) {
      var now = new Date();
      var monthPrefix = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
      var lines = news.concat(funds).filter(function (item) {
        return item.cal && item.cal.indexOf(monthPrefix) === 0 && current(item);
      }).sort(bySoonest).map(function (item) {
        var page = news.indexOf(item) >= 0 ? "index.html#home-announce" : "fundraising.html#";
        var detail = item.homeText && item.homeText !== item.title ? item.homeText : "";
        var link = page.indexOf("#") > 0 && page.indexOf("fundraising") < 0 ? page : page + esc(item.id);
        return "<p><a href=\"" + link + "\"><strong>" + esc(item.title) + "</strong></a>. " +
          esc(item.when) + (detail ? ". " + esc(detail) : "") + "</p>";
      });
      if (!lines.length) lines.push("<p>Nothing else is listed this month.</p>");
      lines.push('<p><a href="calendar.html">Full list of dates</a></p>');
      monthBox.innerHTML = lines.join("");
    }

    var mailBox = document.getElementById("boosters-email");
    var mailList = (data.emails || []).filter(function (item) { return item.address; });
    if (mailBox && mailList.length) {
      mailBox.innerHTML = mailList.map(function (item) {
        var who = mailList.length > 1 && item.label ? "<b>" + esc(item.label) + "</b>" : "";
        return "<p>" + who + '<a class="mail" href="mailto:' + esc(item.address) + '">' + esc(item.address) + "</a></p>";
      }).join("");
      var first = mailList[0].address;
      document.querySelectorAll("footer a[href^='mailto:']").forEach(function (link) {
        link.href = "mailto:" + first;
        link.textContent = first;
      });
    }
    var directors = document.getElementById("directors");
    if (directors && data.directors && data.directors.length) {
      directors.innerHTML = data.directors.map(function (item) {
        var mail = item.email ? '<a href="mailto:' + esc(item.email) + '">' + esc(item.email) + "</a>" : "";
        var job = String(item.role || "").trim();
        var jobHtml = job ? "<span>" + esc(job) + "</span>" : "";
        return "<div><b>" + esc(item.name) + "</b>" + jobHtml + mail + "</div>";
      }).join("");
    }
    var people = document.getElementById("people");
    if (people && data.people && data.people.length) {
      people.innerHTML = data.people.map(function (item) {
        return "<div><b>" + esc(item.name) + "</b><span>" + esc(item.role) + "</span></div>";
      }).join("");
    }

    var photoList = document.getElementById("photo-list");
    if (photoList && data.photos && data.photos.length) {
      photoList.innerHTML = data.photos.filter(function (item) {
        return item.src && item.src.indexOf("blob:") !== 0;
      }).map(function (item) {
        return '<figure class="shot"><img src="' + esc(item.src) + '" alt="' + esc(item.caption) + '"><figcaption>' + esc(item.caption) + "</figcaption></figure>";
      }).join("");
    }

    var shows = news.filter(function (item) {
      return current(item) && /concert|jazz|district/i.test((item.title || "") + " " + (item.id || ""));
    }).sort(function (a, b) { return String(a.cal).localeCompare(String(b.cal)); });
    var nextConcert = document.getElementById("next-concert");
    if (nextConcert) {
      if (shows.length) {
        var first = shows[0];
        var extra = first.homeText ? ". " + esc(first.homeText) : "";
        nextConcert.innerHTML = '<a href="index.html#home-announce">' + esc(first.title) + "</a>, " + esc(first.when) + extra;
      } else {
        nextConcert.innerHTML = 'The next one is on the <a href="calendar.html">dates page</a>.';
      }
    }
    var concertBox = document.getElementById("concert-list");
    if (concertBox) {
      concertBox.innerHTML = '<p>Times and places are on the <a href="calendar.html">Calendar page</a>.</p>';
    }

    if (data.helpUrl) {
      document.querySelectorAll("a.help-link").forEach(function (a) {
        var current = a.getAttribute("href") || "";
        if (!/signupgenius\.com/i.test(current)) return;
        var href = safeLink(data.helpUrl);
        if (href) a.href = href;
      });
    }
    window.__chsFunds = funds;
  }

  document.addEventListener("click", function (event) {
    var btn = event.target.closest(".share-fund");
    if (!btn) return;
    var id = btn.getAttribute("data-share");
    var item = (window.__chsFunds || []).filter(function (row) { return row.id === id; })[0];
    if (!item) return;
    var url = "https://centralbandboosters.org/fundraising.html#" + item.id;
    var blurb = item.homeText || String(item.text || "").split("\n")[0];
    var payload = {
      title: item.title + " · CHS Band Boosters",
      text: item.title + ". " + item.when + ". " + blurb,
      url: url
    };
    function copied() {
      btn.textContent = "Link copied. Paste it into a text or Facebook.";
    }
    function copyText() {
      var full = payload.text + " " + url;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(full).then(copied).catch(copied);
      } else {
        copied();
      }
    }
    if (navigator.share) {
      navigator.share(payload).catch(function (err) {
        if (err && err.name === "AbortError") return;
        copyText();
      });
      return;
    }
    copyText();
  });

  function addTabs(data) {
    var tabs = (data.tabs || []).filter(function (tab) { return tab && tab.show !== false && tab.title; });
    var here = "";
    try { here = new URLSearchParams(location.search).get("p") || ""; } catch (e) { here = ""; }
    document.querySelectorAll("header nav").forEach(function (nav) {
      var store = nav.querySelector("a.store");
      tabs.forEach(function (tab) {
        if (nav.querySelector('a[data-tab="' + tab.id + '"]')) return;
        var link = document.createElement("a");
        link.setAttribute("data-tab", tab.id);
        var outside = !String(tab.text || "").trim() && safeLink(tab.link);
        if (outside) {
          link.href = outside;
          link.target = "_blank";
          link.rel = "noopener";
        } else {
          link.href = "page.html?p=" + encodeURIComponent(tab.id);
        }
        link.textContent = tab.title;
        if (!outside && here === tab.id && /page\.html$/.test(location.pathname)) link.setAttribute("aria-current", "page");
        if (store) nav.insertBefore(link, store);
        else nav.appendChild(link);
      });
    });
    var box = document.getElementById("extra-page");
    if (!box) return;
    var tab = tabs.filter(function (item) { return item.id === here; })[0];
    if (!tab) {
      document.title = "Page | CHS Band Boosters";
      box.innerHTML = "<h1>This page is not on the site</h1><p>It may have been taken off. Use the menu to pick another page.</p>";
      return;
    }
    document.title = tab.title + " | CHS Band Boosters";
    var href = safeLink(tab.link);
    var extra = href ? '<p><a href="' + href + '">' + esc(tab.linkLabel || "Open the link") + "</a></p>" : "";
    box.innerHTML = "<h1>" + esc(tab.title) + "</h1>" + (paragraphs(tab.text) || "") + extra;
  }

  fetch("updates.json?v=48", { cache: "no-store" })
    .then(function (r) { return r.json(); })
    .then(paint)
    .catch(function () {});
})();
