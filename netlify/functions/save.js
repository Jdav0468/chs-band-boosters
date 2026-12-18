var crypto = require("crypto");

var REPO = "chsbandboosters/chs-band-boosters";
var ALLOW = /^(updates\.json|band-calendar\.ics|last-edit\.json|committee\.html|update\.js|update\.html|director\.js|director\.html|images\/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp)|docs\/[A-Za-z0-9._-]+\.json)$/;

function headers() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json"
  };
}
function send(status, body) {
  return { statusCode: status, headers: headers(), body: JSON.stringify(body) };
}
function same(a, b) {
  var left = Buffer.from(String(a));
  var right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}
function ghHeaders(token) {
  return {
    Authorization: "Bearer " + token,
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
    "User-Agent": "chs-band-save"
  };
}
async function gh(token, path, options) {
  var res = await fetch("https://api.github.com" + path, Object.assign({ headers: ghHeaders(token) }, options || {}));
  return res;
}
function decode64(b64) {
  return Buffer.from(String(b64).replace(/\s/g, ""), "base64").toString("utf8");
}
function canon(text) {
  try { return JSON.stringify(JSON.parse(text)); } catch (err) { return ""; }
}

exports.handler = async function (event) {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers: headers(), body: "" };
  if (event.httpMethod !== "POST") return send(405, { ok: false, error: "no" });
  var token = process.env.BAND_GITHUB_TOKEN || "";
  if (!token) return send(503, { ok: false, status: 503, error: "not-ready" });

  var payload = {};
  try { payload = JSON.parse(event.body || "{}"); } catch (err) { return send(400, { ok: false, error: "bad" }); }
  var password = String(payload.password || "");
  var files = Array.isArray(payload.files) ? payload.files : [];
  if (!password || !files.length || files.length > 20) return send(400, { ok: false, error: "bad" });

  var total = 0;
  for (var i = 0; i < files.length; i++) {
    var file = files[i] || {};
    var path = String(file.path || "");
    if (!ALLOW.test(path) || path.indexOf("..") >= 0) return send(400, { ok: false, error: "path" });
    if (!file.delete) {
      var content = String(file.content || "");
      if (content.length > 4000000) return send(413, { ok: false, status: 413, error: "big" });
      total += content.length;
    }
  }
  if (total > 5500000) return send(413, { ok: false, status: 413, error: "big" });

  var updateRes = await gh(token, "/repos/" + REPO + "/contents/update.js");
  if (!updateRes.ok) return send(502, { ok: false, status: updateRes.status, error: "github" });
  var updateFile = await updateRes.json();
  var updateJs = decode64(updateFile.content);
  var website = (updateJs.match(/var PASS = "([0-9a-f]{64})"/) || [])[1] || "";
  var director = (updateJs.match(/var DIRECTOR_PASS = "([0-9a-f]{64})"/) || [])[1] || "";
  var hashed = crypto.createHash("sha256").update(password).digest("hex");
  if (!website || !director || (!same(hashed, website) && !same(hashed, director))) {
    return send(401, { ok: false, status: 401, error: "password" });
  }

  var expect = String(payload.expect || "");
  if (expect && files.some(function (file) { return file.path === "updates.json"; })) {
    var remoteRes = await gh(token, "/repos/" + REPO + "/contents/updates.json");
    if (!remoteRes.ok) return send(502, { ok: false, status: remoteRes.status, error: "github" });
    var remote = decode64((await remoteRes.json()).content);
    if (canon(remote) !== expect) return send(409, { ok: false, status: 409, error: "conflict" });
  }

  var who = String(payload.who || "").replace(/[\r\n]/g, " ").trim().slice(0, 80);
  var kind = payload.kind === "papers" ? "papers" : "website";
  if (who) {
    var log = {};
    var logRes = await gh(token, "/repos/" + REPO + "/contents/last-edit.json");
    if (logRes.ok) {
      try { log = JSON.parse(decode64((await logRes.json()).content)); } catch (err) { log = {}; }
    } else if (logRes.status !== 404) {
      return send(502, { ok: false, status: logRes.status, error: "github" });
    }
    log[kind] = { name: who, at: new Date().toISOString() };
    var logBody = JSON.stringify(log, null, 2) + "\n";
    var replaced = false;
    files.forEach(function (file) {
      if (file.path === "last-edit.json") {
        file.content = logBody;
        file.delete = false;
        replaced = true;
      }
    });
    if (!replaced) files.push({ path: "last-edit.json", content: logBody });
  }

  var refRes = await gh(token, "/repos/" + REPO + "/git/ref/heads/main");
  if (!refRes.ok) return send(502, { ok: false, status: refRes.status, error: "github" });
  var parent = (await refRes.json()).object.sha;
  var parentRes = await gh(token, "/repos/" + REPO + "/git/commits/" + parent);
  if (!parentRes.ok) return send(502, { ok: false, status: parentRes.status, error: "github" });
  var base = (await parentRes.json()).tree.sha;
  var tree = [];
  for (var n = 0; n < files.length; n++) {
    var item = files[n];
    if (item.delete) {
      tree.push({ path: item.path, mode: "100644", type: "blob", sha: null });
      continue;
    }
    var blobRes = await gh(token, "/repos/" + REPO + "/git/blobs", {
      method: "POST",
      body: JSON.stringify({ content: item.content, encoding: item.encoding === "base64" ? "base64" : "utf-8" })
    });
    if (!blobRes.ok) return send(502, { ok: false, status: blobRes.status, error: "github" });
    tree.push({ path: item.path, mode: "100644", type: "blob", sha: (await blobRes.json()).sha });
  }
  var treeRes = await gh(token, "/repos/" + REPO + "/git/trees", {
    method: "POST",
    body: JSON.stringify({ base_tree: base, tree: tree })
  });
  if (!treeRes.ok) return send(502, { ok: false, status: treeRes.status, error: "github" });
  var message = String(payload.message || "Update the band site").replace(/[\r\n]/g, " ").trim().slice(0, 200);
  var madeRes = await gh(token, "/repos/" + REPO + "/git/commits", {
    method: "POST",
    body: JSON.stringify({ message: message, tree: (await treeRes.json()).sha, parents: [parent] })
  });
  if (!madeRes.ok) return send(502, { ok: false, status: madeRes.status, error: "github" });
  var updateRef = await gh(token, "/repos/" + REPO + "/git/refs/heads/main", {
    method: "PATCH",
    body: JSON.stringify({ sha: (await madeRes.json()).sha })
  });
  if (!updateRef.ok) return send(updateRef.status === 422 || updateRef.status === 409 ? 409 : 502, { ok: false, status: updateRef.status, error: "github" });
  return send(200, { ok: true });
};
