/* ============================================================
   Damba Auto — Espace client (Supabase REST, sans dépendance).
   Réutilise config.js + le même projet Supabase.
   Sections : Aperçu · Véhicules · Documents · Devis · Réserver.
   ============================================================ */
(function () {
  "use strict";

  var SB = window.DAMBA_SUPABASE || {};
  var C = window.DAMBA_CONTACTS || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function msg(node, text, kind) { if (!node) return; node.textContent = text || ""; node.className = "msg" + (kind ? " " + kind : ""); }
  function set(id, val) { var n = document.getElementById(id); if (n) n.textContent = String(val); }
  function pill(statut) {
    var s = String(statut || "—");
    var cls = /disponible|confirmee|planifiee|terminee|validee|livree|devis_envoye/.test(s) ? "pill ok"
            : (/en_|recue|attente|preparation/.test(s) ? "pill warn" : "pill");
    return el("span", cls, s.replace(/_/g, " "));
  }

  var token = sessionStorage.getItem("espace_token") || null;
  var refresh = sessionStorage.getItem("espace_refresh") || null;
  var EMAIL = sessionStorage.getItem("espace_email") || "";
  var affectations = [];   // dernier état connu (pour l'aperçu et le select véhicule)

  function configured() { return SB.url && SB.anonKey && SB.url.indexOf("supabase.co") !== -1; }
  function setSession(d) {
    if (d && d.access_token) { token = d.access_token; sessionStorage.setItem("espace_token", token); }
    if (d && d.refresh_token) { refresh = d.refresh_token; sessionStorage.setItem("espace_refresh", refresh); }
    if (d && d.user && d.user.email) { EMAIL = d.user.email; sessionStorage.setItem("espace_email", EMAIL); }
  }
  function clearSession() {
    token = refresh = null; EMAIL = "";
    sessionStorage.removeItem("espace_token");
    sessionStorage.removeItem("espace_refresh");
    sessionStorage.removeItem("espace_email");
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
      if (!isRetry) {
        return doRefresh().then(function () { return authedFetch(url, opts, true); }).catch(function () { throw err; });
      }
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
            m = "Espace pas encore activé : exécute supabase/plateforme.sql (puis bannieres.sql) dans Supabase.";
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
    var tb = $("#tabbar"); if (tb) tb.hidden = true;
    if ($("#who")) $("#who").textContent = "";
  }

  /* ---------------- onglets ---------------- */
  function selectTab(name) {
    $$(".panel").forEach(function (p) { p.classList.toggle("on", p.getAttribute("data-panel") === name); });
    $$("#espace-seg .seg").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-tab") === name); });
    $$("#tabbar button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-tab") === name); });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------------- chargements ---------------- */
  function loadVehicules() {
    var box = $("#veh"); box.textContent = "";
    return rest("/rest/v1/affectations?select=date_affectation,vehicule_id,vehicules(id,marque,modele,annee,statut,energie)")
      .then(function (rows) {
        affectations = rows || [];
        set("st-veh", affectations.length);
        var sel = $("#r-veh");
        if (sel) {
          affectations.forEach(function (a) {
            var v = a.vehicules || {};
            if (!v.id) return;
            var o = document.createElement("option");
            o.value = v.id;
            o.textContent = (v.marque || "Véhicule") + " " + (v.modele || "") + (v.annee ? " · " + v.annee : "");
            sel.appendChild(o);
          });
        }
        if (!affectations.length) {
          box.appendChild(el("p", "empty", "Aucun véhicule ne t'est encore rattaché. L'équipe Damba Auto l'ajoute après livraison."));
          return;
        }
        affectations.forEach(function (a) {
          var v = a.vehicules || {};
          var row = el("div", "kv");
          row.appendChild(el("span", "a", (v.marque || "Véhicule") + " " + (v.modele || "") + (v.annee ? " · " + v.annee : "") + (v.energie ? " · " + v.energie : "")));
          row.appendChild(pill(v.statut || "—"));
          box.appendChild(row);
        });
      })
      .catch(function (e) { box.appendChild(el("p", "empty", e.message)); });
  }

  function loadDocuments() {
    var box = $("#docs"); box.textContent = "";
    return rest("/rest/v1/documents?select=type,statut,url,created_at&order=created_at.desc")
      .then(function (rows) {
        set("st-docs", (rows || []).length);
        if (!rows || !rows.length) { box.appendChild(el("p", "empty", "Aucun document pour l'instant. Tu seras prévenu à chaque mise à disposition.")); return; }
        rows.forEach(function (d) {
          var row = el("div", "kv");
          var left = el("span", "a");
          if (d.url && /^https?:\/\//i.test(d.url)) {
            var a = document.createElement("a");
            a.href = d.url; a.target = "_blank"; a.rel = "noopener";
            a.textContent = d.type || "Document";
            left.appendChild(a);
          } else {
            left.textContent = d.type || "Document";
          }
          row.appendChild(left);
          row.appendChild(pill(d.statut || "—"));
          box.appendChild(row);
        });
      })
      .catch(function (e) { box.appendChild(el("p", "empty", e.message)); });
  }

  function loadDemandes() {
    var box = $("#dems"); box.textContent = "";
    return rest("/rest/v1/demandes?select=ref,categorie,besoin,statut&order=created_at.desc")
      .then(function (rows) {
        set("st-dem", (rows || []).length);
        if (!rows || !rows.length) { box.appendChild(el("p", "empty", "Aucune demande pour l'instant.")); return; }
        rows.forEach(function (r) {
          var row = el("div", "kv");
          row.appendChild(el("span", "a", (r.ref || "Demande") + " · " + String(r.besoin || "").slice(0, 40)));
          row.appendChild(pill(r.statut || "—"));
          box.appendChild(row);
        });
      })
      .catch(function (e) { box.appendChild(el("p", "empty", e.message)); });
  }

  function loadReservations() {
    var box = $("#res-list"); box.textContent = "";
    return rest("/rest/v1/reservations?select=service,date_souhaite,message,statut&order=created_at.desc")
      .then(function (rows) {
        set("st-res", (rows || []).length);
        if (!rows || !rows.length) { box.appendChild(el("p", "empty", "Aucune réservation pour l'instant.")); return; }
        rows.forEach(function (r) {
          var row = el("div", "kv");
          row.appendChild(el("span", "a", (r.service || "Service") + (r.date_souhaite ? " · " + r.date_souhaite : "")));
          row.appendChild(pill(r.statut || "—"));
          box.appendChild(row);
        });
      })
      .catch(function (e) {
        if (/Table manquante|pas encore activé/.test(e.message)) {
          box.appendChild(el("p", "empty", "Les réservations en ligne arrivent bientôt. En attendant, appelle le bureau Damba Auto."));
        } else {
          box.appendChild(el("p", "empty", e.message));
        }
      });

  }

  function enterApp() {
    $("#login").hidden = true; $("#app").hidden = false; $("#logout").hidden = false;
    var tb = $("#tabbar"); if (tb) tb.hidden = false;
    if ($("#who")) $("#who").textContent = EMAIL || "";
    loadVehicules().then(function () { loadDocuments(); loadDemandes(); loadReservations(); });
  }

  /* ---------------- câblage ---------------- */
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

    // onglets : contrôle segmenté (large) + tab bar (mobile)
    $$("#espace-seg .seg, #tabbar button").forEach(function (b) {
      b.addEventListener("click", function () { selectTab(b.getAttribute("data-tab")); });
    });

    $("#dem-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var besoin = $("#d-besoin").value.trim();
      if (!besoin) { msg($("#dem-msg"), "Décris ton besoin.", "err"); return; }
      msg($("#dem-msg"), "Envoi…");
      rest("/rest/v1/demandes", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ categorie: $("#d-cat").value, besoin: besoin })
      }).then(function () {
        msg($("#dem-msg"), "Demande envoyée ✓", "ok");
        $("#d-besoin").value = "";
        loadDemandes();
      }).catch(function (e) { msg($("#dem-msg"), e.message, "err"); });
    });

    $("#res-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var body = {
        service: $("#r-service").value,
        vehicule_id: $("#r-veh").value || null,
        date_souhaite: $("#r-date").value || null,
        message: $("#r-msg-txt").value.trim() || null
      };
      msg($("#res-msg"), "Envoi…");
      rest("/rest/v1/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify(body)
      }).then(function () {
        msg($("#res-msg"), "Réservation envoyée ✓", "ok");
        $("#r-msg-txt").value = ""; $("#r-date").value = "";
        loadReservations();
      }).catch(function (e) { msg($("#res-msg"), e.message, "err"); });
    });

    if (token && configured()) {
      doRefresh().then(enterApp).catch(function () { clearSession(); });
    }
  }

  if (document.readyState !== "loading") init();
  else document.addEventListener("DOMContentLoaded", init);
})();
