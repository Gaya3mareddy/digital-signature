
// ---------------------------------------------------------------- occasion messages
/* global sgGet, sgKey, sgAsync */
// Everything shown here is set with textContent or in a sandboxed frame: names and wording are data.

var occ = { loaded: false, templates: [], person: null, schedule: null, inserted: false, timer: null };

function el(id) { return document.getElementById(id); }

function occSay(text, kind) {
  var s = el("occStatus");
  s.textContent = text || "";
  s.className = kind || "muted";
}

function showPane(which) {
  var occTab = which === "occ";
  el("paneOcc").className = occTab ? "" : "hidden";
  el("paneSig").className = occTab ? "hidden" : "";
  el("tabOcc").className = occTab ? "on" : "";
  el("tabSig").className = occTab ? "" : "on";
  el("tabOcc").setAttribute("aria-selected", String(occTab));
  el("tabSig").setAttribute("aria-selected", String(!occTab));
  if (occTab) occLoad();
}

function occOption(select, value, label) {
  var o = document.createElement("option");
  o.value = value;
  o.textContent = label;
  select.appendChild(o);
}

function occLoad() {
  if (occ.loaded) return;
  occSay("Loading…");
  Promise.all([sgGet("/occasions/catalogue", true), sgGet("/occasions/mine", true)]).then(function (parts) {
    occ.loaded = true;
    var kinds = el("occKind");
    kinds.innerHTML = "";
    Object.keys(parts[0].occasions).forEach(function (k) { occOption(kinds, k, parts[0].occasions[k]); });
    el("occSuggest").textContent = parts[0].engine === "claude" ? "Write wording with AI" : "Suggest wording";
    occShowMine(parts[1]);
    occSay("");
    return occLoadTemplates();
  }).catch(function (err) {
    occSay("Couldn't load occasions: " + (err && err.message ? err.message : err), "warn");
  });
}

function occShowMine(list) {
  var box = el("occMine");
  box.innerHTML = "";
  if (!list || !list.length) return;
  var label = document.createElement("div");
  label.className = "label";
  label.textContent = "Prepared for you";
  box.appendChild(label);
  list.forEach(function (s) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "pick";
    var t = document.createElement("b");
    t.textContent = s.occasion_label + (s.honoree_name ? ": " + s.honoree_name : "");
    b.appendChild(t);
    b.appendChild(document.createTextNode((s.due ? "Due " : "On ") + s.day + (s.note ? " · " + s.note : "")));
    b.addEventListener("click", function () {
      occ.schedule = s;
      Array.prototype.forEach.call(box.querySelectorAll(".pick"), function (x) { x.classList.remove("on"); });
      b.classList.add("on");
      el("occKind").value = s.occasion;
      occ.person = null;
      el("occPerson").value = s.honoree_name || "";
      el("occPerson").dataset.fromSchedule = "1";
      occLoadTemplates(s.template_id);
    });
    box.appendChild(b);
  });
}

function occCurrent() {
  var id = Number(el("occTemplate").value);
  return occ.templates.filter(function (t) { return t.id === id; })[0] || null;
}

function occLoadTemplates(preferId) {
  var kind = el("occKind").value;
  el("occFestivalRow").style.display = kind === "festival" ? "" : "none";
  return sgGet("/occasions/templates?occasion=" + encodeURIComponent(kind), true).then(function (list) {
    occ.templates = list.filter(function (t) { return t.status === "approved"; });
    var sel = el("occTemplate");
    sel.innerHTML = "";
    occ.templates.forEach(function (t) { occOption(sel, String(t.id), t.name); });
    occOption(sel, "", "My own words (usual signature)");
    if (preferId) sel.value = String(preferId);
    occFillWording();
  });
}

function occFillWording() {
  var t = occCurrent();
  el("occSubject").value = t ? t.subject : "";
  el("occMessage").value = t ? t.message : "";
  el("occOptions").innerHTML = "";
  el("occFrame").srcdoc = "";
}

function occFindPeople() {
  var input = el("occPerson");
  var list = el("occPeople");
  occ.person = null;
  input.dataset.fromSchedule = "";
  clearTimeout(occ.timer);
  var q = input.value.trim();
  if (q.length < 2) { list.innerHTML = ""; return; }
  occ.timer = setTimeout(function () {
    sgGet("/occasions/people?q=" + encodeURIComponent(q), true).then(function (people) {
      list.innerHTML = "";
      people.slice(0, 6).forEach(function (p) {
        var li = document.createElement("li");
        var b = document.createElement("button");
        b.type = "button";
        b.textContent = p.name + (p.job_title ? " · " + p.job_title : "");
        b.addEventListener("click", function () {
          occ.person = p;
          input.value = p.name;
          list.innerHTML = "";
        });
        li.appendChild(b);
        list.appendChild(li);
      });
    }).catch(function () { list.innerHTML = ""; });
  }, 300);
}

function occSuggest() {
  occSay("Writing…");
  sgPost("/occasions/generate", { occasion: el("occKind").value, tone: "warm", count: 3 }, true).then(function (r) {
    var box = el("occOptions");
    box.innerHTML = "";
    r.variants.forEach(function (v, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "pick";
      var t = document.createElement("b");
      t.textContent = "Option " + (i + 1) + ": " + v.subject;
      b.appendChild(t);
      b.appendChild(document.createTextNode(v.message.slice(0, 160) + (v.message.length > 160 ? "…" : "")));
      b.addEventListener("click", function () {
        el("occSubject").value = v.subject;
        el("occMessage").value = v.message;
        box.innerHTML = "";
        occPreview();
      });
      box.appendChild(b);
    });
    occSay(r.notice || "", r.notice ? "warn" : "muted");
  }).catch(function (err) { occSay("Couldn't get wording: " + (err && err.message ? err.message : err), "warn"); });
}

/** What SignGuard needs to fill in the message for this email. */
function occBody(req) {
  var t = occCurrent();
  var typed = el("occPerson").value.trim();
  return {
    template_id: t ? t.id : null,
    occasion: el("occKind").value,
    subject: el("occSubject").value,
    message: el("occMessage").value,
    honoree_id: occ.person ? occ.person.id : null,
    honoree_name: occ.person || el("occPerson").dataset.fromSchedule === "1" ? "" : typed,
    festival_name: el("occFestival").value,
    recipients: req.recipients,
    message_type: req.message_type,
    from_email: req.from_email,
    schedule_id: occ.schedule ? occ.schedule.id : null,
  };
}

function occNotes(r) {
  var box = el("occNotes");
  box.innerHTML = "";
  (r.fixes && r.fixes.length ? ["Fixed automatically: " + r.fixes.join("; ")] : []).concat(r.warnings || []).forEach(function (n) {
    var d = document.createElement("div");
    d.className = "warn";
    d.textContent = n;
    box.appendChild(d);
  });
}

function occCompose() {
  var item = Office.context.mailbox.item;
  return sgRequest(item).then(function (req) {
    return sgPost("/occasions/compose", occBody(req), true);
  });
}

function occPreview() {
  occSay("Preparing preview…");
  return occCompose().then(function (r) {
    el("occFrame").srcdoc = "<p style=\"font:600 14px Segoe UI,sans-serif;margin:0 0 10px\">" +
      r.subject.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</p>" + r.html;
    occNotes(r);
    occSay("");
    return r;
  }).catch(function (err) { occSay("Couldn't prepare it: " + (err && err.message ? err.message : err), "warn"); });
}

/** Subject, message at the top of the body, the occasion's signature below. Never sends. */
function occInsert() {
  var item = Office.context.mailbox.item;
  var t = occCurrent();
  occSay(occ.inserted ? "Adding it again…" : "Adding to your email…");
  occCompose().then(function (r) {
    var steps = Promise.resolve();
    if (el("occReplaceSubject").checked && r.subject) {
      steps = steps.then(function () { return sgAsync(function (cb) { item.subject.setAsync(r.subject, cb); }); });
    }
    // HR's prepared message may say who it's to; only filled in when the email has no recipients yet.
    if (occ.schedule && occ.schedule.recipients) {
      steps = steps.then(function () { return sgRecipients(item); }).then(function (now) {
        if (now.length) return null;
        var to = occ.schedule.recipients.split(/[;,\s]+/).filter(Boolean);
        return sgAsync(function (cb) { item.to.setAsync(to, cb); });
      });
    }
    return steps
      .then(function () { return sgAsync(function (cb) { item.body.prependAsync(r.message_html + "<br>", { coercionType: Office.CoercionType.Html }, cb); }); })
      // Remember the occasion for this email: its signature now, and again when Send is pressed.
      .then(function () { return sgSessionSet(item, "sgOccasion", t ? String(t.id) : ""); })
      .then(function () { return sgRequest(item); })
      .then(function (req) {
        return sgPost("/addin/signature", req, true).then(function (sig) {
          return sgInsert(item, sig).then(function () { return sgSessionSet(item, "sgFor", sgKey(req)); });
        });
      })
      .then(function () {
        return t ? sgPost("/occasions/used", { template_id: t.id, schedule_id: occ.schedule ? occ.schedule.id : null }, true) : null;
      })
      .then(function () {
        occ.inserted = true;
        el("occInsert").textContent = "Add it again";
        occSay("Added. Read the email through, then press Send when you're ready.", "ok");
      });
  }).catch(function (err) { occSay("Couldn't add it: " + (err && err.message ? err.message : err), "warn"); });
}

Office.onReady(function () {
  el("tabSig").addEventListener("click", function () { showPane("sig"); });
  el("tabOcc").addEventListener("click", function () { showPane("occ"); });
  el("occKind").addEventListener("change", function () { occ.schedule = null; occLoadTemplates(); });
  el("occTemplate").addEventListener("change", occFillWording);
  el("occPerson").addEventListener("input", occFindPeople);
  el("occSuggest").addEventListener("click", occSuggest);
  el("occPreview").addEventListener("click", occPreview);
  el("occInsert").addEventListener("click", occInsert);
});
