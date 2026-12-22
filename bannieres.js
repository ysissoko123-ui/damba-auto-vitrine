/* ============================================================
   Damba Auto — back-office du PANNEAU PUBLICITAIRE défilant.
   Gère la table Supabase « bannieres » (accueil du site).
   Authentification : compte admin Supabase (RLS est_admin()).
   Aucun innerHTML, aucun script en ligne (CSP stricte).
   ============================================================ */
(function () {
  "use strict";

  var SB = window.DAMBA_SUPABASE || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function msg(node, text, kind) { if (!node) return; node.textContent = text || ""; node.className = "msg" + (kind ? " " + kind : ""); }

  var token = sessionStorage.getItem("ban_token") || null;
  var refresh = sessionStorage.getItem("ban_refresh") || null;

  function configured() { return SB.url && SB.anonKey && SB.url.indexOf("supabase.co") !== -1; }
  function setSession(d) {
    if (d && d.access_token) { token = d.access_token; sessionStorage.setItem("ban_token", token); }
    if (d && d.refresh_token) { refresh = d.refresh_token; sessionStorage.setItem("ban_refresh", refresh); }
  }
  function clearSession() {
    token = refresh = null;
    sessionStorage.removeItem("ban_token");
    sessionStorage.removeItem("ban_refresh");
  }
  function readJSON(r) {
    return r.text().then(function (t) {
      if (!t) return null;
      try { return JSON.parse(t); } catch (e) { throw new Error("Réponse inattendue (HTTP " + r.status + ")."); }
    });
  }
  function doRefresh() {
    if (!refresh) return Promise.reject(new Error("no-refresh"));
    return fetch(SB.url + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      headers: { apikey: SB.anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refresh })
    }).then(function (r) {
      return readJSON(r).then(function (d) {
        if (!r.ok || !d.access_token) throw new Error("refresh-failed");
        setSession(d);
        return token;
      });
    });
  }
  function authedFetch(url, opts, isRetry) {
    opts = opts || {};
    var headers = Object.assign({}, opts.headers || {});
    headers.apikey = SB.anonKey;
    if (token) headers.Authorization = "Bearer " + token;
    return fetch(url, { method: opts.method || "GET", headers: headers, body: opts.body }).then(function (r) {
      if ((r.status === 400 || r.status === 401 || r.status === 403) && !isRetry) {
        return doRefresh()
          .then(function () { return authedFetch(url, opts, true); })
          .catch(function () { logout(); throw new Error("Session expirée, reconnecte-toi."); });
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
      if (!r.ok) {
        return r.text().then(function (t) {
          var m = t || ("Erreur " + r.status);
          if (r.status === 404 || /does not exist|relation .* not|Could not find the table/i.test(m)) {
            m = "Table manquante";
          }
          throw new Error(m);
        });
      }
      return r.status === 204 ? null : readJSON(r);
    });
  }
  function login(email, password) {
    return fetch(SB.url + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { apikey: SB.anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email: email, password: password })
    }).then(function (r) {
      return readJSON(r).then(function (d) {
        if (!r.ok) throw new Error(d.error_description || d.msg || d.error || "Connexion refusée.");
        setSession(d);
      });
    });
  }
  function logout() {
    clearSession();
    $("#app").hidden = true; $("#login").hidden = false; $("#logout").hidden = true;
  }

  /* ---- activation guidée : créer la table depuis le back-office ---- */
  var SQL_FILE = "activation-bannieres.sql";
  var sqlCache = null;

  function isMissingTable(e) { return /Table manquante/i.test((e && e.message) || ""); }
  function sqlEditorUrl() {
    var m = /https:\/\/([a-z0-9]+)\.supabase\.co/i.exec(SB.url || "");
    return m ? "https://supabase.com/dashboard/project/" + m[1] + "/sql/new" : "https://supabase.com/dashboard";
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
  function activationPanel(box) {
    box.textContent = "";
    var p = el("div", "activation");
    p.appendChild(el("b", null, "Activer le panneau publicitaire (une seule fois)"));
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
    again.addEventListener("click", function () { msg($("#ban-msg"), ""); loadBannieres(); });
    acts.appendChild(again);

    p.appendChild(acts);
    box.appendChild(p);
  }

  /* ---- image ---- */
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

  /* ---- liste des annonces ---- */
  function loadBannieres() {
    var box = $("#ban-list"); box.textContent = "";
    return rest("/rest/v1/bannieres?select=id,tag,titre,texte,image_url,lien,ordre,actif&order=ordre.asc,created_at.desc")
      .then(function (rows) {
        if (!rows || !rows.length) {
          box.appendChild(el("p", "ap-empty", "Aucune annonce. Ajoute-en une ci-dessus : elle s'affichera aussitôt sur le site."));
          return;
        }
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

          var up = el("button", "btn ghost sm", "▲"); up.type = "button";
          up.title = "Monter d'un rang";
          up.addEventListener("click", function () {
            var o = (b.ordre == null ? 0 : b.ordre);
            if (o <= 0) { alert("Cette annonce est déjà la première."); return; }
            rest("/rest/v1/bannieres?id=eq." + b.id, {
              method: "PATCH",
              headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
              body: JSON.stringify({ ordre: o - 1 })
            }).then(loadBannieres).catch(function (e) { alert(e.message); });
          });
          acts.appendChild(up);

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
        if (isMissingTable(e)) activationPanel(box);
        else box.appendChild(el("p", "ap-empty", e.message));
      });
  }

  function enterApp() {
    $("#login").hidden = true; $("#app").hidden = false; $("#logout").hidden = false;
    loadBannieres();
  }

  /* ---- câblage ---- */
  function init() {
    if (!configured()) msg($("#login-msg"), "config.js incomplet : URL + clé Supabase manquantes.", "err");

    $("#login-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (!configured()) return;
      msg($("#login-msg"), "Connexion…");
      login($("#email").value.trim(), $("#password").value)
        .then(function () { msg($("#login-msg"), ""); enterApp(); })
        .catch(function (e) { msg($("#login-msg"), e.message || "Connexion refusée.", "err"); });
    });

    $("#logout").addEventListener("click", logout);

    $("#ban-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var form = this;
      var d = {};
      Array.prototype.forEach.call(form.elements, function (n) {
        if (!n.name) return;
        d[n.name] = (n.value || "").trim() || null;
      });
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
        msg($("#ban-msg"), "Annonce publiée ✓ — elle s'affiche maintenant sur le site.", "ok");
        form.reset();
        loadBannieres();
      }).catch(function (e) { msg($("#ban-msg"), e.message, "err"); });
    });

    if (token && configured()) doRefresh().then(enterApp).catch(function () { clearSession(); });
  }

  if (document.readyState !== "loading") init();
  else document.addEventListener("DOMContentLoaded", init);
})();
