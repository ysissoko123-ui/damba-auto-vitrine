/* ============================================================
   Damba Auto — Back-office "Espace client" (gestion)
   Réutilise config.js + le même projet Supabase. Auth admin (est_admin en RLS).
   ============================================================ */
(function () {
  "use strict";
  var SB = window.DAMBA_SUPABASE || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function msg(node, text, kind) { if (!node) return; node.textContent = text || ""; node.className = "msg" + (kind ? " " + kind : ""); }
  function configured() { return SB.url && SB.anonKey && SB.url.indexOf("supabase.co") !== -1; }

  var token = sessionStorage.getItem("plt_token") || null;
  var refresh = sessionStorage.getItem("plt_refresh") || null;
  var EMAIL = sessionStorage.getItem("plt_email") || "";
  var clientsMap = {};   // user_id -> email/nom

  function setSession(d) {
    if (d && d.access_token) { token = d.access_token; sessionStorage.setItem("plt_token", token); }
    if (d && d.refresh_token) { refresh = d.refresh_token; sessionStorage.setItem("plt_refresh", refresh); }
    if (d && d.user && d.user.email) { EMAIL = d.user.email; sessionStorage.setItem("plt_email", EMAIL); }
  }
  function clearSession() { token = refresh = EMAIL = ""; sessionStorage.removeItem("plt_token"); sessionStorage.removeItem("plt_refresh"); sessionStorage.removeItem("plt_email"); }
  function readJSON(r) { return r.text().then(function (t) { if (!t) return null; try { return JSON.parse(t); } catch (e) { throw new Error("Réponse inattendue (HTTP " + r.status + ")."); } }); }

  function doRefresh() {
    if (!refresh) return Promise.reject(new Error("no-refresh"));
    return fetch(SB.url + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST", headers: { apikey: SB.anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refresh })
    }).then(function (r) { return readJSON(r).then(function (d) { if (!r.ok || !d.access_token) throw new Error("refresh-failed"); setSession(d); return token; }); });
  }
  function authedFetch(url, opts, isRetry) {
    opts = opts || {};
    var headers = Object.assign({}, opts.headers || {});
    headers.apikey = SB.anonKey;
    if (token) headers.Authorization = "Bearer " + token;
    return fetch(url, { method: opts.method || "GET", headers: headers, body: opts.body }).then(function (r) {
      if ((r.status === 400 || r.status === 401 || r.status === 403) && !isRetry) {
        return doRefresh().then(function () { return authedFetch(url, opts, true); }).catch(function () { logout(); throw new Error("Session expirée, reconnecte-toi."); });
      }
      return r;
    }, function (err) {
      if (!isRetry) return doRefresh().then(function () { return authedFetch(url, opts, true); }).catch(function () { throw err; });
      throw err;
    });
  }
  function rest(path, opts) {
    return authedFetch(SB.url + path, opts).then(function (r) {
      if (r.status === 401 || r.status === 403) { logout(); throw new Error("Session expirée, reconnecte-toi."); }
      if (!r.ok) return r.text().then(function (t) {
        var m = t || ("Erreur " + r.status);
        if (r.status === 404 || /does not exist|relation .* not|Could not find the table/i.test(m)) m = "Table manquante : exécute supabase/plateforme.sql puis supabase/bannieres.sql dans Supabase.";
        throw new Error(m);
      });
      return r.status === 204 ? null : readJSON(r);
    });
  }
  function login(email, password) {
    return fetch(SB.url + "/auth/v1/token?grant_type=password", {
      method: "POST", headers: { apikey: SB.anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email: email, password: password })
    }).then(function (r) { return readJSON(r).then(function (d) { if (!r.ok) throw new Error(d.error_description || d.msg || d.error || "Connexion refusée."); setSession(d); }); });
  }
  function logout() {
    clearSession();
    $("#app").hidden = true; $("#login").hidden = false; $("#logout").hidden = true;
  }

  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function clientLabel(id) { var m = clientsMap[id]; return m ? (m.nom || m.email || id.slice(0, 8)) : (id ? id.slice(0, 8) : "—"); }

  /* ---- chargements ---- */
  function loadClients() {
    var box = $("#cli-list"); box.textContent = "";
    return rest("/rest/v1/clients?select=user_id,nom,email,type&order=created_at.desc").then(function (rows) {
      clientsMap = {};
      (rows || []).forEach(function (c) { clientsMap[c.user_id] = c; });
      fillClientSelects();
      if (!rows || !rows.length) { box.appendChild(el("p", "ap-empty", "Aucun client. Ajoute-en un ci-dessus.")); return; }
      rows.forEach(function (c) {
        var row = el("div", "ap-row");
        row.appendChild(el("span", "a", (c.nom || "—") + " · " + (c.email || "") + " · " + (c.type || "")));
        row.appendChild(el("span", "ap-tag", (c.user_id || "").slice(0, 8)));
        box.appendChild(row);
      });
    }).catch(function (e) { box.appendChild(el("p", "ap-empty", e.message)); });
  }
  function setOptions(sel, items, placeholder) {
    if (!sel) return;
    sel.textContent = "";
    var ph = document.createElement("option"); ph.value = ""; ph.textContent = placeholder; sel.appendChild(ph);
    items.forEach(function (it) { var o = document.createElement("option"); o.value = it.value; o.textContent = it.label; sel.appendChild(o); });
  }
  function loadVehicules() {
    return rest("/rest/v1/vehicules?select=id,marque,modele&order=marque.asc").then(function (rows) {
      var items = (rows || []).map(function (v) { return { value: String(v.id), label: (v.marque || "") + " " + (v.modele || "") }; });
      setOptions($("#aff-veh"), items, "— choisir —");
      setOptions($("#doc-veh"), items, "— aucun —");
    }).catch(function () {});
  }
  function fillClientSelects() {
    var items = Object.keys(clientsMap).map(function (id) { var c = clientsMap[id]; return { value: id, label: (c.nom || c.email || id.slice(0, 8)) }; });
    setOptions($("#aff-client"), items, "— choisir —");
    setOptions($("#doc-client"), items, "— choisir —");
  }
  function loadAffectations() {
    var box = $("#aff-list"); box.textContent = "";
    return rest("/rest/v1/affectations?select=id,date_affectation,user_id,vehicules(marque,modele)&order=created_at.desc").then(function (rows) {
      if (!rows || !rows.length) { box.appendChild(el("p", "ap-empty", "Aucune affectation.")); return; }
      rows.forEach(function (a) {
        var v = a.vehicules || {};
        var row = el("div", "ap-row");
        row.appendChild(el("span", "a", clientLabel(a.user_id) + " → " + (v.marque || "?") + " " + (v.modele || "") + " · " + (a.date_affectation || "")));
        var del = el("button", "btn ghost sm", "Retirer"); del.type = "button";
        del.addEventListener("click", function () {
          rest("/rest/v1/affectations?id=eq." + a.id, { method: "DELETE", headers: { Prefer: "return=minimal" } })
            .then(loadAffectations).catch(function (e) { alert(e.message); });
        });
        row.appendChild(del); box.appendChild(row);
      });
    }).catch(function (e) { box.appendChild(el("p", "ap-empty", e.message)); });
  }
  function loadDocuments() {
    var box = $("#doc-list"); box.textContent = "";
    return rest("/rest/v1/documents?select=id,type,statut,user_id,created_at&order=created_at.desc").then(function (rows) {
      if (!rows || !rows.length) { box.appendChild(el("p", "ap-empty", "Aucun document.")); return; }
      rows.forEach(function (d) {
        var row = el("div", "ap-row");
        row.appendChild(el("span", "a", clientLabel(d.user_id) + " · " + (d.type || "")));
        row.appendChild(el("span", "ap-tag", (d.statut || "").replace("_", " ")));
        box.appendChild(row);
      });
    }).catch(function (e) { box.appendChild(el("p", "ap-empty", e.message)); });
  }
  function loadDemandes() {
    var box = $("#dem-list"); box.textContent = "";
    return rest("/rest/v1/demandes?select=id,ref,categorie,besoin,statut,user_id,created_at&order=created_at.desc").then(function (rows) {
      if (!rows || !rows.length) { box.appendChild(el("p", "ap-empty", "Aucune demande.")); return; }
      var STAT = ["recue", "en_sourcing", "devis_envoye", "validee", "livree"];
      rows.forEach(function (d) {
        var wrap = el("div", "ap-row");
        wrap.appendChild(el("span", "a", (d.ref || "") + " · " + clientLabel(d.user_id) + " · " + (d.besoin || "").slice(0, 40)));
        var lnk = document.createElement("a");
        lnk.className = "btn ghost sm"; lnk.textContent = "Devis"; lnk.target = "_blank"; lnk.rel = "noopener";
        lnk.href = "devis?ref=" + encodeURIComponent(d.ref || "") + "&client=" + encodeURIComponent(clientLabel(d.user_id)) + "&categorie=" + encodeURIComponent(d.categorie || "") + "&besoin=" + encodeURIComponent(d.besoin || "");
        wrap.appendChild(lnk);
        var sel = document.createElement("select");
        sel.className = "ap-sel";
        STAT.forEach(function (s) { var o = document.createElement("option"); o.value = s; o.textContent = s.replace("_", " "); if (s === d.statut) o.selected = true; sel.appendChild(o); });
        sel.addEventListener("change", function () {
          rest("/rest/v1/demandes?id=eq." + d.id, { method: "PATCH", headers: { "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify({ statut: sel.value }) })
            .then(function () { d.statut = sel.value; }).catch(function (e) { alert(e.message); });
        });
        wrap.appendChild(sel); box.appendChild(wrap);
      });
    }).catch(function (e) { box.appendChild(el("p", "ap-empty", e.message)); });
  }
  /* ---- activation guidée : créer les tables depuis le back-office ---- */
  var SQL_FILE = "activation-bannieres.sql";
  var sqlCache = null;

  function isMissingTable(e) { return /Table manquante/i.test((e && e.message) || ""); }
  function sqlEditorUrl() {
    var m = /https:\/\/([a-z0-9]+)\.supabase\.co/i.exec(SB.url || "");
    return m ? "https://supabase.com/dashboard/project/" + m[1] + "/sql/new"
             : "https://supabase.com/dashboard";
  }
  function loadSql() {
    if (sqlCache) return Promise.resolve(sqlCache);
    return fetch(SQL_FILE).then(function (r) {
      if (!r.ok) throw new Error("script indisponible");
      return r.text();
    }).then(function (t) { sqlCache = t; return t; });
  }
  function showSql(panel) {
    var ta = panel.querySelector(".activation-sql");
    if (!ta) {
      ta = document.createElement("textarea");
      ta.className = "activation-sql";
      ta.rows = 10;
      ta.readOnly = true;
      ta.setAttribute("aria-label", "Script SQL d'activation");
      panel.appendChild(ta);
    }
    loadSql().then(function (t) { ta.value = t; ta.focus(); ta.select(); })
             .catch(function () { ta.value = "Ouvre le fichier supabase/bannieres.sql du dossier du site."; });
  }
  function activationPanel(box, quoi, retry) {
    box.textContent = "";
    var p = el("div", "activation");
    p.appendChild(el("b", null, "Activer « " + quoi + " » (une seule fois)"));
    var ol = document.createElement("ol");
    ["Clique sur « Copier le script » ci-dessous.",
     "Clique sur « Ouvrir Supabase » : le SQL Editor s'ouvre sur ton projet.",
     "Colle dans la zone de texte, puis clique sur Run.",
     "Reviens ici et clique sur « Vérifier »."
    ].forEach(function (t) { var li = document.createElement("li"); li.textContent = t; ol.appendChild(li); });
    p.appendChild(ol);

    var acts = el("div", "activation-acts");
    var copy = el("button", "btn primary", "Copier le script"); copy.type = "button";
    copy.addEventListener("click", function () {
      var ok = function () { copy.textContent = "Copié ✓"; window.setTimeout(function () { copy.textContent = "Copier le script"; }, 2500); };
      loadSql().then(function (t) {
        if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(ok);
        throw new Error("presse-papiers indisponible");
      }).catch(function () { showSql(p); });
    });
    acts.appendChild(copy);

    var open = el("a", "btn ghost", "Ouvrir Supabase ↗");
    open.href = sqlEditorUrl(); open.target = "_blank"; open.rel = "noopener";
    acts.appendChild(open);

    var again = el("button", "btn ghost", "Vérifier"); again.type = "button";
    again.addEventListener("click", function () { msg($("#ban-msg"), ""); retry(); });
    acts.appendChild(again);

    p.appendChild(acts);
    box.appendChild(p);
  }

  /* ---- panneau publicitaire (bannières) ---- */
  function uploadImage(file, prefix) {
    var ext = ((file.name || "").split(".").pop() || "jpg").toLowerCase();
    if (!/^(jpg|jpeg|png|webp|gif|avif)$/.test(ext)) ext = "jpg";
    var bucket = SB.bucket || "vehicules";
    var path = prefix + "/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
    return fetch(SB.url + "/storage/v1/object/" + bucket + "/" + path, {
      method: "POST",
      headers: {
        apikey: SB.anonKey,
        Authorization: "Bearer " + token,
        "Content-Type": file.type || "image/jpeg",
        "x-upsert": "true"
      },
      body: file
    }).then(function (r) {
      if (!r.ok) throw new Error("Envoi de l'image refusé (HTTP " + r.status + ").");
      return SB.url + "/storage/v1/object/public/" + bucket + "/" + path;
    });
  }

  function loadBannieres() {
    var box = $("#ban-list"); box.textContent = "";
    return rest("/rest/v1/bannieres?select=id,tag,titre,texte,image_url,lien,ordre,actif&order=ordre.asc,created_at.desc")
      .then(function (rows) {
        if (!rows || !rows.length) { box.appendChild(el("p", "ap-empty", "Aucune annonce. Ajoute-en une ci-dessus.")); return; }
        rows.forEach(function (b) {
          var row = el("div", "ban-row" + (b.actif ? "" : " ban-off"));
          var thumb = el("div", "ban-thumb");
          if (b.image_url && /^(https?:\/\/|img\/|icons\/)/i.test(b.image_url)) {
            var im = document.createElement("img");
            im.src = b.image_url; im.alt = ""; im.loading = "lazy";
            thumb.appendChild(im);
          } else {
            thumb.textContent = "sans image";
          }
          row.appendChild(thumb);

          var info = el("div", "ban-info");
          info.appendChild(el("b", null, b.titre || "(sans titre)"));
          info.appendChild(el("span", null, (b.tag ? b.tag + " · " : "") + (b.texte || "")));
          info.appendChild(el("span", null, "ordre " + (b.ordre == null ? 0 : b.ordre) + (b.actif ? " · en ligne" : " · masquée")));
          row.appendChild(info);

          var acts = el("div", "ban-acts");
          var t = el("button", "btn ghost sm", b.actif ? "Masquer" : "Afficher"); t.type = "button";
          t.addEventListener("click", function () {
            rest("/rest/v1/bannieres?id=eq." + b.id, {
              method: "PATCH",
              headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
              body: JSON.stringify({ actif: !b.actif })
            }).then(loadBannieres).catch(function (e) { alert(e.message); });
          });
          acts.appendChild(t);
          var d = el("button", "btn danger sm", "Supprimer"); d.type = "button";
          d.addEventListener("click", function () {
            if (!confirm("Supprimer définitivement cette annonce ?")) return;
            rest("/rest/v1/bannieres?id=eq." + b.id, { method: "DELETE", headers: { Prefer: "return=minimal" } })
              .then(loadBannieres).catch(function (e) { alert(e.message); });
          });
          acts.appendChild(d);
          row.appendChild(acts);
          box.appendChild(row);
        });
      }).catch(function (e) {
        if (isMissingTable(e)) activationPanel(box, "panneau publicitaire", loadBannieres);
        else box.appendChild(el("p", "ap-empty", e.message));
      });
  }

  function loadReservations() {
    var box = $("#res-list"); box.textContent = "";
    return rest("/rest/v1/reservations?select=id,service,date_souhaite,message,statut,user_id,created_at&order=created_at.desc")
      .then(function (rows) {
        if (!rows || !rows.length) { box.appendChild(el("p", "ap-empty", "Aucune réservation.")); return; }
        var STAT = ["recue", "confirmee", "planifiee", "terminee", "annulee"];
        rows.forEach(function (r) {
          var wrap = el("div", "ap-row");
          wrap.appendChild(el("span", "a", clientLabel(r.user_id) + " · " + (r.service || "") + (r.date_souhaite ? " · " + r.date_souhaite : "")));
          var sel = document.createElement("select");
          sel.className = "ap-sel";
          STAT.forEach(function (s) { var o = document.createElement("option"); o.value = s; o.textContent = s.replace("_", " "); if (s === r.statut) o.selected = true; sel.appendChild(o); });
          sel.addEventListener("change", function () {
            rest("/rest/v1/reservations?id=eq." + r.id, {
              method: "PATCH",
              headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
              body: JSON.stringify({ statut: sel.value })
            }).then(function () { r.statut = sel.value; }).catch(function (e) { alert(e.message); });
          });
          wrap.appendChild(sel); box.appendChild(wrap);
        });
      }).catch(function (e) {
        if (isMissingTable(e)) activationPanel(box, "réservations", loadReservations);
        else box.appendChild(el("p", "ap-empty", e.message));
      });
  }

  function refreshAll() {
    loadClients().then(function () { return loadVehicules(); })
      .then(function () { loadAffectations(); loadDocuments(); loadDemandes(); loadBannieres(); loadReservations(); });
  }
  function enterApp() { $("#login").hidden = true; $("#app").hidden = false; $("#logout").hidden = false; refreshAll(); }

  /* ---- formulaires ---- */
  function formData(form) { var o = {}; new FormData(form).forEach(function (v, k) { o[k] = (v === "" ? null : v); }); return o; }

  function init() {
    if (!configured()) { msg($("#login-msg"), "config.js incomplet (URL + clé Supabase).", "err"); }

    $("#tabs").addEventListener("click", function (e) {
      var b = e.target.closest(".seg"); if (!b) return;
      $$("#tabs .seg").forEach(function (x) { x.classList.toggle("active", x === b); });
      $$("[data-panel]").forEach(function (p) { p.classList.toggle("on", p.getAttribute("data-panel") === b.getAttribute("data-tab")); });
    });

    $("#login-form").addEventListener("submit", function (ev) {
      ev.preventDefault(); if (!configured()) return;
      msg($("#login-msg"), "Connexion…");
      login($("#email").value.trim(), $("#password").value)
        .then(function () { msg($("#login-msg"), ""); enterApp(); })
        .catch(function (e) { msg($("#login-msg"), e.message, "err"); });
    });
    $("#logout").addEventListener("click", logout);

    $("#cli-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var d = formData(this);
      rest("/rest/v1/clients", { method: "POST", headers: { "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(d) })
        .then(function () { msg($("#cli-msg"), "Client enregistré ✓", "ok"); this.reset(); loadClients(); }.bind(this))
        .catch(function (e) { msg($("#cli-msg"), e.message, "err"); });
    });

    $("#aff-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var d = formData(this);
      rest("/rest/v1/affectations", { method: "POST", headers: { "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(d) })
        .then(function () { msg($("#aff-msg"), "Affectation créée ✓", "ok"); this.reset(); loadAffectations(); }.bind(this))
        .catch(function (e) { msg($("#aff-msg"), e.message, "err"); });
    });

    $("#doc-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var d = formData(this);
      rest("/rest/v1/documents", { method: "POST", headers: { "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(d) })
        .then(function () { msg($("#doc-msg"), "Document enregistré ✓", "ok"); this.reset(); loadDocuments(); }.bind(this))
        .catch(function (e) { msg($("#doc-msg"), e.message, "err"); });
    });

    $("#ban-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var form = this;
      var d = formData(form);
      var box = form.querySelector('[name="actif"]');
      d.actif = !!(box && box.checked);
      d.ordre = parseInt(d.ordre, 10) || 0;

      var fileInput = $("#ban-file");
      var file = fileInput && fileInput.files && fileInput.files[0];
      msg($("#ban-msg"), file ? "Envoi de l'image…" : "Enregistrement…");

      var prep = file ? uploadImage(file, "bannieres") : Promise.resolve(null);
      prep.then(function (url) {
        if (url) d.image_url = url;
        if (!d.image_url) delete d.image_url;
        return rest("/rest/v1/bannieres", {
          method: "POST",
          headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
          body: JSON.stringify(d)
        });
      }).then(function () {
        msg($("#ban-msg"), "Annonce publiée ✓ — elle s'affiche sur le site.", "ok");
        form.reset();
        loadBannieres();
      }).catch(function (e) { msg($("#ban-msg"), e.message, "err"); });
    });

    if (token && configured()) doRefresh().then(enterApp).catch(function () { clearSession(); });
  }

  if (document.readyState !== "loading") init();
  else document.addEventListener("DOMContentLoaded", init);
})();
