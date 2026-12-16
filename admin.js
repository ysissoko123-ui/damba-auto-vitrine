/* ============================================================
   Damba Auto — back-office (Supabase REST, aucune dépendance).
   Connexion email/mot de passe. Trois rôles (après migration roles.sql) :
     central   -> tout (véhicules + pièces)
     vehicules -> véhicules uniquement
     pieces    -> pièces détachées uniquement
   La limite est aussi appliquée côté serveur (RLS, cf. supabase/roles.sql).
   COMPATIBILITÉ : tant que la migration n'est pas appliquée, le back-office
   retombe automatiquement sur l'ancien comportement (aucune casse).
   Jeton d'accès rafraîchi automatiquement (expire au bout d'1 h).
   ============================================================ */
(function () {
  "use strict";

  var SB = window.DAMBA_SUPABASE || {};
  var BUCKET = SB.bucket || "vehicules";
  var MAXPHOTOS = 10;
  var C = window.DAMBA_CONTACTS || {};

  // Catégories proposées selon le secteur.
  var VEH_CATS = ["Berline", "SUV", "Pick-up", "Utilitaire", "Camion", "Engin"];
  var PIECE_CATS = ["Filtre", "Frein", "Batterie", "Pneu", "Amortisseur", "Embrayage",
    "Éclairage", "Moteur", "Carrosserie", "Transmission", "Climatisation", "Autre"];
  var VEH_IMGS = [["berline", "Berline"], ["suv", "SUV"], ["pickup", "Pick-up"],
    ["utilitaire", "Utilitaire"], ["camion", "Camion"], ["engin", "Engin"]];
  var PIECE_IMGS = [["pieces", "Pièce détachée"]];

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $all = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function msg(node, text, kind) { node.textContent = text || ""; node.className = "msg" + (kind ? " " + kind : ""); }

  var token = sessionStorage.getItem("da_token") || null;
  var refresh = sessionStorage.getItem("da_refresh") || null;
  var state = { editing: null, photos: [], original: [], files: [] };
  var ROLE = "central";      // rôle de l'utilisateur connecté
  var SECTEUR = "vehicule";  // secteur du formulaire en cours
  var MIGRATED = false;      // true quand la migration (role_admin) est en place

  function configured() {
    return SB.url && SB.anonKey && SB.url.indexOf("supabase.co") !== -1 &&
      SB.anonKey.indexOf("VOTRE") !== 0;
  }

  /* ---------- session ---------- */
  function setSession(d) {
    if (d && d.access_token) { token = d.access_token; sessionStorage.setItem("da_token", token); }
    if (d && d.refresh_token) { refresh = d.refresh_token; sessionStorage.setItem("da_refresh", refresh); }
  }
  function clearSession() {
    token = null; refresh = null;
    sessionStorage.removeItem("da_token"); sessionStorage.removeItem("da_refresh");
  }
  // Lecture JSON sûre : Safari lève « The string did not match the expected pattern »
  // quand on appelle .json() sur une réponse vide ou non-JSON (page d'erreur HTML).
  function readJSON(r) {
    return r.text().then(function (t) {
      if (!t) return null;
      try { return JSON.parse(t); }
      catch (e) { throw new Error("Réponse inattendue du serveur (HTTP " + r.status + ")."); }
    });
  }
  // Rafraîchit le jeton d'accès (valable 1 h) à partir du refresh token.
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
  // fetch authentifié : rafraîchit le jeton et réessaie une fois
  // (401/403, mais aussi 400 renvoyé par Storage pour un jeton expiré, ou coupure réseau).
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
      // Échec réseau (connexion coupée pendant l'envoi…) : on réessaie une fois.
      if (!isRetry) {
        return doRefresh()
          .then(function () { return authedFetch(url, opts, true); })
          .catch(function () { throw err; });
      }
      throw err;
    });
  }

  /* ---------- appels bas niveau ---------- */
  function rest(path, opts) {
    opts = opts || {};
    return authedFetch(SB.url + path, opts).then(function (r) {
      if (r.status === 401 || r.status === 403) { logout(); throw new Error("Session expirée, reconnecte-toi."); }
      if (!r.ok) return r.text().then(function (t) { throw new Error(t || ("Erreur " + r.status)); });
      return r.status === 204 ? null : readJSON(r);
    });
  }

  /* ---------- connexion ---------- */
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

  // Rôle de l'utilisateur connecté (fonction SQL role_admin).
  // - migration absente (RPC 404)  -> MIGRATED=false, repli sur l'ancien comportement.
  // - migration présente mais compte non admin -> renvoie null.
  function getRole() {
    return authedFetch(SB.url + "/rest/v1/rpc/role_admin", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{}"
    }).then(function (r) {
      if (!r.ok) throw new Error("no-migration");
      return r.json();
    }).then(function (role) {
      MIGRATED = true;
      return (role === "central" || role === "vehicules" || role === "pieces") ? role : null;
    }).catch(function () { MIGRATED = false; return "central"; });
  }

  function enterApp() {
    $("#login").hidden = true; $("#app").hidden = false; $("#logout").hidden = false;
    getRole().then(function (role) {
      if (MIGRATED && !role) { msg($("#login-msg"), "Ce compte n'a pas accès au back-office.", "err"); logout(); return; }
      ROLE = role || "central";
      applyRole();
      resetForm();
      loadList();
    });
  }

  /* ---------- rôle & secteur ---------- */
  function applyRole() {
    var b = $("#role-banner");
    var wrap = $("#wrap-secteur");
    if (!MIGRATED) { // ancien état : formulaire unique, pas de rôle
      if (b) b.hidden = true;
      if (wrap) wrap.hidden = true;
      setSector("vehicule");
      return;
    }
    if (b) {
      b.hidden = false;
      b.textContent = "Connecté — " + (ROLE === "central" ? "Accès total (central)"
        : ROLE === "vehicules" ? "Véhicules uniquement" : "Pièces détachées uniquement");
    }
    if (wrap) wrap.hidden = (ROLE !== "central");
    var s = ROLE === "pieces" ? "piece" : "vehicule";
    if ($("#f-secteur")) $("#f-secteur").value = s;
    setSector(s);
  }
  function catOptions() {
    if (!MIGRATED) return VEH_CATS.concat(["Pièces détachées"]);
    return SECTEUR === "piece" ? PIECE_CATS : VEH_CATS;
  }
  function imgOptions() {
    if (!MIGRATED) return VEH_IMGS.concat([["pieces", "Pièce détachée"]]);
    return SECTEUR === "piece" ? PIECE_IMGS : VEH_IMGS;
  }
  function fillSelect(sel, options, value) {
    if (!sel) return;
    sel.textContent = "";
    options.forEach(function (o) {
      var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o;
      var op = document.createElement("option"); op.value = v; op.textContent = t; sel.appendChild(op);
    });
    if (value != null && value !== "") {
      var has = $all("option", sel).some(function (op) { return op.value === value; });
      if (!has) { var op2 = document.createElement("option"); op2.value = value; op2.textContent = value; sel.appendChild(op2); }
      sel.value = value;
    }
  }
  function setSector(s) {
    SECTEUR = (s === "piece") ? "piece" : "vehicule";
    var isPiece = MIGRATED && SECTEUR === "piece";
    $all(".only-veh").forEach(function (n) { n.hidden = isPiece; });
    $all(".only-piece").forEach(function (n) { n.hidden = !isPiece; });
    var catVal = $("#f-categorie") ? $("#f-categorie").value : "";
    var imgVal = $("#f-img") ? $("#f-img").value : "";
    fillSelect($("#f-categorie"), catOptions(), catVal);
    fillSelect($("#f-img"), imgOptions(), imgVal || (isPiece ? "pieces" : "berline"));
    var ml = $("#lbl-modele"); if (ml) ml.textContent = isPiece ? "Désignation *" : "Modèle *";
    var lc = $("#lbl-categorie"); if (lc) lc.textContent = isPiece ? "Type de pièce" : "Catégorie";
    var le = $("#lbl-etat"); if (le) le.textContent = isPiece ? "État de la pièce" : "État";
    var et = $("#f-etat"); if (et) et.placeholder = isPiece ? "Neuf / Occasion / Reconditionné" : "Très bon";
    updateRoute();
  }

  /* ---------- routage des numeros selon la categorie ---------- */
  function groupeOf(cat) {
    var c = String(cat || "");
    if (/pi[e\u00e8]ce|piece|filtre|batterie|pneu|plaquette|frein|amortisseur|alternateur|d[\u00e9]marreur|radiateur|phare|pare-chocs|r[\u00e9]troviseur|courroie|bougie|essuie/i.test(c)) return "pieces";
    if (/camion|engin|poids|bus|autocar|minibus|tracteur|benne|pelle|chargeuse|bulldozer|semi|tombereau|10 roues|6 roues|2 pont|remorque/i.test(c)) return "lourd";
    return "leger";
  }
  function routeText(cat, secteur) {
    var g = (MIGRATED && secteur === "piece") ? "pieces" : groupeOf(cat);
    var co = g === "lourd" ? C.lourd : g === "pieces" ? C.pieces : C.leger;
    var fixe = g === "pieces" ? C.fixePieces : C.fixeVehicules;
    var type = g === "pieces" ? "Pièce détachée" : g === "lourd" ? "Poids lourd" : "Véhicule léger";
    return "Type : " + type + "   |   Commercial (vente / services) : " + (co && co.label) +
      "   |   Administratif (carte grise, douane, papiers) : " + (fixe && fixe.label) +
      (fixe && fixe.bureau ? " (" + fixe.bureau + ")" : "");
  }
  function updateRoute() {
    var box = $("#route-info"); if (!box) return;
    var cat = ($("#f-marque") ? $("#f-marque").value + " " : "") +
      ($("#f-modele") ? $("#f-modele").value + " " : "") +
      ($("#f-categorie") ? $("#f-categorie").value : "");
    box.textContent = routeText(cat, SECTEUR);
  }

  /* ---------- liste ---------- */
  function loadList() {
    var q = "/rest/v1/vehicules?select=*&order=ordre.asc,created_at.desc";
    if (MIGRATED && ROLE === "pieces") q += "&secteur=eq.piece";
    else if (MIGRATED && ROLE === "vehicules") q += "&secteur=eq.vehicule";
    return rest(q)
      .then(function (rows) { renderList(rows || []); })
      .catch(function (e) { msg($("#form-msg"), e.message, "err"); });
  }
  function renderList(rows) {
    $("#count").textContent = rows.length;
    var box = $("#list"); box.textContent = "";
    if (!rows.length) { var e1 = document.createElement("p"); e1.className = "muted"; e1.textContent = "Aucun article. Clique « Nouveau »."; box.appendChild(e1); return; }
    rows.forEach(function (v) {
      var isPiece = v.secteur === "piece";
      var row = document.createElement("div"); row.className = "row";
      var img = document.createElement("img");
      img.src = (v.photos && v.photos[0]) ? v.photos[0] : ("img/" + (v.img || (isPiece ? "pieces" : "berline")) + ".svg");
      img.alt = "";
      var info = document.createElement("div"); info.className = "info";
      var b = document.createElement("b");
      b.textContent = v.marque + " " + v.modele + (isPiece ? "" : " · " + (v.annee || ""));
      var meta = document.createElement("span");
      meta.textContent = [v.categorie, v.reference, v.etat, (v.photos ? v.photos.length : 0) + " photo(s)"].filter(Boolean).join(" · ");
      var pill = document.createElement("span");
      pill.className = "pill " + (v.statut === "Vendu" ? "vendu" : v.statut === "Réservé" ? "reserve" : "");
      pill.textContent = v.statut || "Disponible";
      info.appendChild(b); info.appendChild(meta); info.appendChild(document.createTextNode(" ")); info.appendChild(pill);
      var acts = document.createElement("div"); acts.className = "acts";
      var edit = document.createElement("button"); edit.className = "btn ghost sm"; edit.type = "button"; edit.textContent = "Modifier";
      edit.addEventListener("click", function () { editRow(v); });
      var del = document.createElement("button"); del.className = "btn danger sm"; del.type = "button"; del.textContent = "Supprimer";
      del.addEventListener("click", function () { removeRow(v); });
      acts.appendChild(edit); acts.appendChild(del);
      row.appendChild(img); row.appendChild(info); row.appendChild(acts);
      box.appendChild(row);
    });
  }

  /* ---------- formulaire ---------- */
  function resetForm() {
    state = { editing: null, photos: [], original: [], files: [] };
    $("#form-title").textContent = !MIGRATED ? "Ajouter un véhicule ou une pièce"
      : ROLE === "pieces" ? "Ajouter une pièce détachée"
        : ROLE === "vehicules" ? "Ajouter un véhicule" : "Ajouter un véhicule ou une pièce";
    $("#veh-form").reset();
    $("#f-photos").value = "";
    var s = !MIGRATED ? "vehicule"
      : ROLE === "pieces" ? "piece"
        : ROLE === "vehicules" ? "vehicule" : ($("#f-secteur") ? $("#f-secteur").value : "vehicule");
    if ($("#f-secteur")) $("#f-secteur").value = s;
    setSector(s);
    renderSlots();
    msg($("#form-msg"), "");
  }
  function val(id) { var n = $(id); return n ? n.value.trim() : ""; }
  function editRow(v) {
    state.editing = v.id;
    state.photos = (v.photos || []).slice();
    state.original = (v.photos || []).slice();
    state.files = [];
    var s = "vehicule";
    if (MIGRATED) {
      s = v.secteur === "piece" ? "piece" : "vehicule";
      if (ROLE !== "central") s = ROLE === "pieces" ? "piece" : "vehicule";
      if ($("#f-secteur")) $("#f-secteur").value = s;
    }
    setSector(s);
    $("#form-title").textContent = "Modifier : " + v.marque + " " + v.modele;
    $("#f-marque").value = v.marque || ""; $("#f-modele").value = v.modele || "";
    $("#f-annee").value = v.annee || ""; $("#f-km").value = v.km || "";
    fillSelect($("#f-categorie"), catOptions(), v.categorie || "");
    $("#f-energie").value = v.energie || ""; $("#f-boite").value = v.boite || "";
    $("#f-etat").value = v.etat || "";
    $("#f-reference").value = v.reference || ""; $("#f-compatibilite").value = v.compatibilite || "";
    $("#f-statut").value = v.statut || "Disponible";
    fillSelect($("#f-img"), imgOptions(), v.img || (s === "piece" ? "pieces" : "berline"));
    $("#f-ordre").value = v.ordre || 0; $("#f-nouveau").checked = !!v.nouveau;
    $("#f-description").value = v.description || "";
    $("#f-photos").value = ""; renderSlots();
    msg($("#form-msg"), "");
    updateRoute();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function readForm() {
    var isPiece = MIGRATED && SECTEUR === "piece";
    var d = {
      marque: val("#f-marque"), modele: val("#f-modele"),
      annee: isPiece ? null : ($("#f-annee").value ? parseInt($("#f-annee").value, 10) : null),
      km: isPiece ? null : ($("#f-km").value ? parseInt($("#f-km").value, 10) : null),
      categorie: val("#f-categorie") || null,
      energie: isPiece ? null : (val("#f-energie") || null),
      boite: isPiece ? null : (val("#f-boite") || null),
      etat: val("#f-etat") || null,
      statut: val("#f-statut") || "Disponible",
      img: val("#f-img") || (isPiece ? "pieces" : "berline"),
      ordre: $("#f-ordre").value ? parseInt($("#f-ordre").value, 10) : 0,
      nouveau: $("#f-nouveau").checked, description: val("#f-description") || null
    };
    if (MIGRATED) {
      d.secteur = SECTEUR;
      d.reference = isPiece ? (val("#f-reference") || null) : null;
      d.compatibilite = isPiece ? (val("#f-compatibilite") || null) : null;
    }
    return d;
  }

  /* ---------- photos ---------- */
  function renderSlots() {
    var box = $("#photo-slots"); box.textContent = "";
    state.photos.forEach(function (u, i) {
      var d = document.createElement("div"); d.className = "slot";
      var im = document.createElement("img"); im.src = u; d.appendChild(im);
      var tag = document.createElement("span"); tag.className = "tag"; tag.textContent = "en ligne"; d.appendChild(tag);
      var x = document.createElement("button"); x.className = "x"; x.type = "button"; x.textContent = "✕";
      x.title = "Retirer"; x.addEventListener("click", function () { state.photos.splice(i, 1); renderSlots(); });
      d.appendChild(x); box.appendChild(d);
    });
    state.files.forEach(function (f, i) {
      var d = document.createElement("div"); d.className = "slot";
      var im = document.createElement("img"); im.src = URL.createObjectURL(f); d.appendChild(im);
      var tag = document.createElement("span"); tag.className = "tag"; tag.textContent = "à publier"; d.appendChild(tag);
      var x = document.createElement("button"); x.className = "x"; x.type = "button"; x.textContent = "✕";
      x.title = "Retirer"; x.addEventListener("click", function () { state.files.splice(i, 1); renderSlots(); });
      d.appendChild(x); box.appendChild(d);
    });
    var n = state.photos.length + state.files.length;
    if (n === 0) { var e2 = document.createElement("p"); e2.className = "muted small"; e2.textContent = "Aucune photo pour l'instant (l'illustration s'affichera)."; box.appendChild(e2); }
  }
  function addFiles(list) {
    var reste = MAXPHOTOS - state.photos.length - state.files.length;
    Array.prototype.slice.call(list).slice(0, Math.max(0, reste)).forEach(function (f) {
      if (f.type.indexOf("image/") === 0) state.files.push(f);
    });
    if (list.length > reste) msg($("#form-msg"), "Maximum " + MAXPHOTOS + " photos. Les photos en trop ont été ignorées.", "err");
    renderSlots();
  }
  // Réduit + compresse la photo dans le navigateur (essentiel en connexion faible).
  function compressImage(file) {
    return new Promise(function (resolve) {
      try {
        if (!file.type || file.type.indexOf("image/") !== 0 || file.type === "image/gif") { resolve(file); return; }
        var url = URL.createObjectURL(file);
        var img = new Image();
        img.onload = function () {
          URL.revokeObjectURL(url);
          try {
            var max = 1600;
            var scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
            var cw = Math.round(img.naturalWidth * scale), ch = Math.round(img.naturalHeight * scale);
            var canvas = document.createElement("canvas");
            canvas.width = cw; canvas.height = ch;
            canvas.getContext("2d").drawImage(img, 0, 0, cw, ch);
            canvas.toBlob(function (blob) {
              if (!blob || blob.size >= file.size) { resolve(file); return; }
              var name = (file.name || "photo").replace(/\.[^.]+$/, "") + ".jpg";
              resolve(new File([blob], name, { type: "image/jpeg" }));
            }, "image/jpeg", 0.82);
          } catch (e) { resolve(file); }
        };
        img.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
        img.src = url;
      } catch (e) { resolve(file); }
    });
  }
  function uploadOne(file) {
    return compressImage(file).then(function (f) {
      var ext = (f.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
      var path = "v/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + (ext || "jpg");
      return authedFetch(SB.url + "/storage/v1/object/" + BUCKET + "/" + path, {
        method: "POST",
        headers: { "Content-Type": f.type || "application/octet-stream", "x-upsert": "true" },
        body: f
      }).then(function (r) {
        if (!r.ok) return r.text().then(function (t) { throw new Error("Échec d'envoi d'une photo (HTTP " + r.status + ") : " + String(t).slice(0, 200)); });
        return SB.url + "/storage/v1/object/public/" + BUCKET + "/" + path;
      });
    });
  }
  function deleteFile(url) {
    var marker = "/storage/v1/object/public/" + BUCKET + "/";
    var i = url.indexOf(marker); if (i === -1) return Promise.resolve();
    var p = url.slice(i + marker.length);
    return authedFetch(SB.url + "/storage/v1/object/" + BUCKET + "/" + p, { method: "DELETE" }).catch(function () {});
  }

  /* ---------- enregistrement ---------- */
  function save() {
    var data = readForm();
    if (!data.marque || !data.modele) {
      msg($("#form-msg"), (MIGRATED && SECTEUR === "piece") ? "Marque et désignation sont obligatoires." : "Marque et modèle sont obligatoires.", "err");
      return;
    }
    var btn = $('#veh-form button[type=submit]'); btn.disabled = true; btn.textContent = "Enregistrement…";
    msg($("#form-msg"), "");
    Promise.all(state.files.map(uploadOne)).then(function (urls) {
      var photos = state.photos.concat(urls).slice(0, MAXPHOTOS);
      data.photos = photos;
      var req = state.editing
        ? rest("/rest/v1/vehicules?id=eq." + state.editing, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })
        : rest("/rest/v1/vehicules", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      return req.then(function () {
        var removed = state.original.filter(function (u) { return photos.indexOf(u) === -1; });
        return Promise.all(removed.map(deleteFile));
      });
    }).then(function () {
      msg($("#form-msg"), "Enregistré ✓", "ok");
      resetForm(); loadList();
      btn.disabled = false; btn.textContent = "Enregistrer";
    }).catch(function (e) {
      msg($("#form-msg"), e.message || "Erreur.", "err");
      btn.disabled = false; btn.textContent = "Enregistrer";
    });
  }
  function removeRow(v) {
    if (!confirm("Supprimer définitivement « " + v.marque + " " + v.modele + " » ?")) return;
    rest("/rest/v1/vehicules?id=eq." + v.id, { method: "DELETE" })
      .then(function () {
        return Promise.all((v.photos || []).map(deleteFile));
      })
      .then(loadList)
      .catch(function (e) { msg($("#form-msg"), e.message, "err"); });
  }

  /* ---------- câblage ---------- */
  function init() {
    $("#login-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (!configured()) { msg($("#login-msg"), "config.js n'est pas encore rempli (URL + clé Supabase).", "err"); return; }
      msg($("#login-msg"), "Connexion…");
      login($("#email").value.trim(), $("#password").value)
        .then(function () { msg($("#login-msg"), ""); enterApp(); })
        .catch(function (e) { msg($("#login-msg"), e.message || "Connexion refusée.", "err"); });
    });
    $("#logout").addEventListener("click", logout);
    $("#new").addEventListener("click", resetForm);
    $("#cancel").addEventListener("click", resetForm);
    $("#veh-form").addEventListener("submit", function (ev) { ev.preventDefault(); save(); });
    $("#f-photos").addEventListener("change", function (ev) { addFiles(ev.target.files); ev.target.value = ""; });
    var fs = $("#f-secteur");
    if (fs) fs.addEventListener("change", function () { setSector(fs.value); });
    ["#f-marque", "#f-modele", "#f-categorie"].forEach(function (id) {
      var n = $(id); if (n) { n.addEventListener("change", updateRoute); n.addEventListener("input", updateRoute); }
    });
    // Session enregistrée : on la rafraîchit avant d'entrer (sinon retour à la connexion).
    if (token && configured()) {
      doRefresh().then(function () { enterApp(); }).catch(function () { clearSession(); });
    }
  }
  if (document.readyState !== "loading") init();
  else document.addEventListener("DOMContentLoaded", init);
})();
