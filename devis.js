/* Devis imprimable — logique (DOM, sans innerHTML). Damba Auto. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var qs = new URLSearchParams(location.search);

  function text(id, v) { var n = document.getElementById(id); if (n) n.textContent = v || "—"; }
  function fcfa(n) {
    try { return new Intl.NumberFormat("fr-FR").format(Math.round(n)) + " FCFA"; }
    catch (e) { return Math.round(n) + " FCFA"; }
  }

  // En-tête
  text("ref", qs.get("ref"));
  text("client", qs.get("client"));
  var cat = qs.get("categorie") || "";
  var besoin = qs.get("besoin") || "";
  text("objet", [cat.replace(/_/g, " "), besoin].filter(Boolean).join(" — "));
  var today = new Date();
  text("date", today.toLocaleDateString("fr-FR"));

  // Pied : coordonnées
  var C = window.DAMBA_CONTACTS || {};
  var addr = "Parc Damba Auto — Daoudabougou, Avenue OUA (face station Shell), Bamako, Mali";
  var lines = [addr];
  if (C.fixeVehicules) lines.push("Tél : " + C.fixeVehicules.label);
  if (C.leger) lines.push("Commercial : " + C.leger.label);
  if (C.email) lines.push("Email : " + C.email);
  var addrEl = document.getElementById("addr");
  if (addrEl) { addrEl.textContent = ""; lines.forEach(function (l, i) { if (i) addrEl.appendChild(document.createElement("br")); addrEl.appendChild(document.createTextNode(l)); }); }

  // Lignes éditables
  var tbody = document.getElementById("tbody");
  function num(v) { var n = parseFloat(String(v).replace(/[^\d.,-]/g, "").replace(",", ".")); return isNaN(n) ? 0 : n; }

  function recompute() {
    var total = 0;
    Array.prototype.forEach.call(tbody.querySelectorAll("tr"), function (tr) {
      var q = num(tr.querySelector(".c-qte-in").value);
      var pu = num(tr.querySelector(".c-pu-in").value);
      var line = q * pu;
      tr.querySelector(".c-tot").textContent = line ? fcfa(line) : "—";
      total += line;
    });
    $("#total").textContent = fcfa(total);
  }

  function addRow(des, qte, pu) {
    var tr = document.createElement("tr");

    var tdDes = document.createElement("td"); tdDes.className = "c-des";
    var inDes = document.createElement("input"); inDes.type = "text"; inDes.value = des || ""; inDes.placeholder = "Désignation";
    tdDes.appendChild(inDes);

    var tdQte = document.createElement("td"); tdQte.className = "c-qte";
    var inQte = document.createElement("input"); inQte.type = "number"; inQte.min = "0"; inQte.step = "1"; inQte.className = "c-qte-in"; inQte.value = (qte == null ? 1 : qte);
    tdQte.appendChild(inQte);

    var tdPu = document.createElement("td"); tdPu.className = "c-pu";
    var inPu = document.createElement("input"); inPu.type = "number"; inPu.min = "0"; inPu.step = "1000"; inPu.className = "c-pu-in"; inPu.value = (pu == null ? "" : pu); inPu.placeholder = "0";
    tdPu.appendChild(inPu);

    var tdTot = document.createElement("td"); tdTot.className = "c-tot"; tdTot.textContent = "—";

    var tdX = document.createElement("td"); tdX.className = "c-x no-print";
    var del = document.createElement("button"); del.type = "button"; del.className = "btn ghost"; del.textContent = "✕";
    del.style.cssText = "padding:.1rem .4rem;font-size:.8rem;background:transparent;color:#9e1119;border-color:#e0c0c0";
    del.addEventListener("click", function () { tr.parentNode.removeChild(tr); recompute(); });
    tdX.appendChild(del);

    tr.appendChild(tdDes); tr.appendChild(tdQte); tr.appendChild(tdPu); tr.appendChild(tdTot); tr.appendChild(tdX);
    tbody.appendChild(tr);
    inQte.addEventListener("input", recompute);
    inPu.addEventListener("input", recompute);
    recompute();
  }

  // Ligne par défaut reprenant le besoin
  if (besoin) addRow(besoin, 1, null); else addRow("", 1, null);

  $("#addline").addEventListener("click", function () { addRow("", 1, null); });
  $("#print").addEventListener("click", function () { window.print(); });
})();
