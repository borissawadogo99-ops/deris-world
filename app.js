/* DERIS AND WORLD - application web (Supabase) */
(function () {
  "use strict";
  var app = document.getElementById("app");
  var sb = null, user = null, profile = null, route = "home", arg = null;
  var LS = window.localStorage;

  function cfg() {
    var c = window.DW_CONFIG || {};
    var u = c.SUPABASE_URL || (function () { try { return LS.getItem("dw_url"); } catch (e) { return ""; } })();
    var k = c.SUPABASE_ANON_KEY || (function () { try { return LS.getItem("dw_key"); } catch (e) { return ""; } })();
    return { url: u || "", key: k || "" };
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function $(id) { return document.getElementById(id); }
  function toast(t) { var el = $("toast"); el.textContent = t; el.className = "show"; clearTimeout(toast.t); toast.t = setTimeout(function () { el.className = ""; }, 3200); }
  function errText(e) { var m = (e && e.message) || String(e); if (/Invalid login/i.test(m)) return "Email ou mot de passe incorrect."; if (/not confirmed/i.test(m)) return "Confirme d'abord ton email (vérifie ta boîte de réception et les spams)."; if (/already registered/i.test(m)) return "Cet email a déjà un compte."; if (/rate limit/i.test(m)) return "Trop de tentatives. Réessaie dans quelques minutes."; return m; }

  function go(r, a) { route = r; arg = a || null; render(); window.scrollTo(0, 0); }
  window.dwGo = go;

  /* ---------- gabarits ---------- */
  function top(title, sub, back) { return '<div class="top">' + (back ? '<button class="back" onclick="dwGo(\'home\')">← Retour</button>' : "") + "<h1>" + title + "</h1>" + (sub ? "<p>" + sub + "</p>" : "") + "</div>"; }
  function nav() {
    function b(r, e, t) { return '<button class="' + (route === r ? "on" : "") + '" onclick="dwGo(\'' + r + '\')"><span class="e">' + e + "</span>" + t + "</button>"; }
    return '<div class="nav">' + b("home", "🏠", "Accueil") + b("ai", "🤖", "ONE AI") + b("profile", "👤", "Profil") + "</div>";
  }
  function setPage(html, withNav) { app.innerHTML = html + (withNav ? nav() : ""); }

  /* ---------- configuration ---------- */
  function renderSetup() {
    setPage('<div class="hero"><div class="logo">🌍</div><h1>DERIS AND WORLD</h1><p>Configuration du serveur</p></div><div class="wrap"><div class="card"><p>Colle l\'adresse et la clé publique (anon) de ton projet Supabase : Project Settings → API.</p>' +
      '<label>Project URL</label><input id="cu" placeholder="https://xxxx.supabase.co" autocapitalize="off">' +
      '<label>anon public key</label><textarea id="ck" placeholder="eyJ..." autocapitalize="off"></textarea>' +
      '<button class="btn" id="csave">Enregistrer</button><div class="err" id="cerr"></div></div></div>', false);
    $("csave").onclick = function () {
      var u = $("cu").value.trim().replace(/\/+$/, ""), k = $("ck").value.trim();
      if (!/^https:\/\/.+\.supabase\.co$/.test(u) || k.length < 20) { $("cerr").textContent = "URL ou clé invalide."; return; }
      try { LS.setItem("dw_url", u); LS.setItem("dw_key", k); } catch (e) {}
      location.reload();
    };
  }

  /* ---------- authentification ---------- */
  function renderAuth(mode, msg) {
    var s = mode === "signup", f = mode === "forgot";
    setPage('<div class="hero"><div class="logo">🌍</div><h1>DERIS AND WORLD</h1><p>Le monde connecté, les solutions à portée de main.</p></div><div class="wrap"><div class="card">' +
      "<h3>" + (s ? "Créer un compte" : f ? "Mot de passe oublié" : "Connexion") + "</h3>" +
      (s ? '<label>Nom complet</label><input id="an" autocomplete="name">' : "") +
      '<label>Email</label><input id="ae" type="email" autocomplete="email" autocapitalize="off">' +
      (f ? "" : '<label>Mot de passe' + (s ? " (8 caractères minimum)" : "") + '</label><input id="ap" type="password" autocomplete="' + (s ? "new-password" : "current-password") + '">') +
      (s ? '<label>Confirmer le mot de passe</label><input id="ap2" type="password" autocomplete="new-password">' : "") +
      '<button class="btn" id="ago">' + (s ? "S'inscrire" : f ? "Envoyer le lien" : "Se connecter") + "</button>" +
      '<div class="err" id="aerr">' + esc(msg || "") + "</div>" +
      '<p class="center mut">' + (mode === "login" ? '<a href="#" id="l1">Créer un compte</a> · <a href="#" id="l2">Mot de passe oublié ?</a>' : '<a href="#" id="l1">Retour à la connexion</a>') + "</p></div>" +
      '<p class="center mut"><a href="#" id="lcfg">Changer de serveur</a></p></div>', false);
    var l1 = $("l1"), l2 = $("l2");
    l1.onclick = function (e) { e.preventDefault(); renderAuth(mode === "login" ? "signup" : "login"); };
    if (l2) l2.onclick = function (e) { e.preventDefault(); renderAuth("forgot"); };
    $("lcfg").onclick = function (e) { e.preventDefault(); try { LS.removeItem("dw_url"); LS.removeItem("dw_key"); } catch (x) {} location.reload(); };
    $("ago").onclick = async function () {
      var em = $("ae").value.trim(), pw = $("ap") ? $("ap").value : "", er = $("aerr"); er.textContent = "";
      if (!/^\S+@\S+\.\S+$/.test(em)) { er.textContent = "Email invalide."; return; }
      var btn = $("ago"); btn.disabled = true;
      try {
        if (f) {
          var r0 = await sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin + location.pathname });
          if (r0.error) throw r0.error;
          er.style.color = "#16A36A"; er.textContent = "Si cet email existe, un lien de réinitialisation vient d'être envoyé.";
        } else if (s) {
          var nm = $("an").value.trim();
          if (nm.length < 2) throw new Error("Entre ton nom.");
          if (pw.length < 8) throw new Error("Mot de passe : 8 caractères minimum.");
          if (pw !== $("ap2").value) throw new Error("Les mots de passe ne correspondent pas.");
          var r1 = await sb.auth.signUp({ email: em, password: pw, options: { data: { full_name: nm }, emailRedirectTo: location.origin + location.pathname } });
          if (r1.error) throw r1.error;
          if (r1.data.session) { toast("Compte créé."); } else { er.style.color = "#16A36A"; er.textContent = "Compte créé. Ouvre le lien de confirmation envoyé à ton email, puis connecte-toi."; }
        } else {
          var r2 = await sb.auth.signInWithPassword({ email: em, password: pw });
          if (r2.error) throw r2.error;
        }
      } catch (e) { er.style.color = ""; er.textContent = errText(e); }
      btn.disabled = false;
    };
  }

  function renderNewPassword() {
    setPage('<div class="hero"><div class="logo">🔑</div><h1>Nouveau mot de passe</h1></div><div class="wrap"><div class="card"><label>Nouveau mot de passe</label><input id="np" type="password" autocomplete="new-password"><label>Confirmer</label><input id="np2" type="password" autocomplete="new-password"><button class="btn" id="npgo">Enregistrer</button><div class="err" id="nperr"></div></div></div>', false);
    $("npgo").onclick = async function () {
      var a = $("np").value, b = $("np2").value, er = $("nperr");
      if (a.length < 8) { er.textContent = "8 caractères minimum."; return; }
      if (a !== b) { er.textContent = "Les mots de passe ne correspondent pas."; return; }
      var r = await sb.auth.updateUser({ password: a });
      if (r.error) { er.textContent = errText(r.error); return; }
      toast("Mot de passe changé."); history.replaceState(null, "", location.pathname); go("home");
    };
  }

  /* ---------- accueil ---------- */
  var SERVICES = [
    ["learn", "📚", "ONE LEARN", "Apprendre"], ["job", "💼", "ONE JOB", "Opportunités"],
    ["help", "🤝", "ONE HELP", "S'entraider"], ["translate", "🌐", "ONE TRANSLATE", "Communiquer"],
    ["life", "🗓️", "ONE LIFE", "S'organiser"], ["ai", "🤖", "ONE AI", "Assistant"]
  ];
  function renderHome() {
    var name = (profile && profile.full_name) || (user && user.email) || "";
    setPage(top("DERIS AND WORLD", "Bonjour " + esc(name.split(" ")[0]) + " 👋") +
      '<div class="wrap"><input id="q" placeholder="🔍 Rechercher un service…" style="margin-bottom:14px"><div class="grid" id="sg">' +
      SERVICES.map(function (s) { return '<div class="svc" data-r="' + s[0] + '" data-t="' + (s[2] + " " + s[3]).toLowerCase() + '"><div class="ic">' + s[1] + "</div><b>" + s[2] + "</b><small>" + s[3] + "</small></div>"; }).join("") +
      '</div><p class="center mut" style="margin-top:18px">Le monde connecté, les solutions à portée de main.</p></div>', true);
    Array.prototype.forEach.call(document.querySelectorAll(".svc"), function (el) { el.onclick = function () { go(el.getAttribute("data-r")); }; });
    $("q").oninput = function () { var v = this.value.toLowerCase(); Array.prototype.forEach.call(document.querySelectorAll(".svc"), function (el) { el.style.display = el.getAttribute("data-t").indexOf(v) >= 0 ? "" : "none"; }); };
  }

  /* ---------- ONE LEARN ---------- */
  async function renderLearn() {
    setPage(top("📚 ONE LEARN", "Cours et formations", true) + '<div class="wrap"><p class="mut">Chargement…</p></div>', true);
    var r = await sb.from("learning_courses").select("*").order("created_at");
    var courses = r.data || [];
    var h = r.error ? '<p class="err">' + esc(errText(r.error)) + "</p>" : (courses.length ? courses.map(function (c, i) { var n = ((window.DW_LESSONS || {})[c.title] || []).length; return '<div class="card course" data-i="' + i + '" style="cursor:pointer"><h3>' + esc(c.title) + '</h3><span class="tag">' + esc(c.level) + '</span><span class="tag">' + esc(c.category) + "</span><p>" + esc(c.description) + '</p><p class="mut">' + n + " leçons · touche pour ouvrir ›</p></div>"; }).join("") : '<p class="mut">Aucun cours pour le moment.</p>');
    setPage(top("📚 ONE LEARN", "Cours et formations", true) + '<div class="wrap">' + h + "</div>", true);
    Array.prototype.forEach.call(document.querySelectorAll(".course"), function (el) { el.onclick = function () { openCourse(courses[+el.getAttribute("data-i")]); }; });
  }
  function openCourse(c) {
    var ls = (window.DW_LESSONS || {})[c.title] || [];
    var body = ls.length ? ls.map(function (l, i) { return '<details class="card"' + (i === 0 ? " open" : "") + '><summary style="font-weight:700;color:#0B2A6F;cursor:pointer">' + esc(l[0]) + '</summary><p style="line-height:1.6;margin-top:10px">' + esc(l[1]) + "</p></details>"; }).join("") : '<p class="mut">Les leçons arrivent bientôt.</p>';
    setPage('<div class="top"><button class="back" id="bk">← Cours</button><h1>' + esc(c.title) + "</h1><p>" + esc(c.level) + " · " + esc(c.category) + '</p></div><div class="wrap">' + body + "</div>", true);
    $("bk").onclick = function () { renderLearn(); };
    window.scrollTo(0, 0);
  }

  /* ---------- liste avec publication (JOB, HELP) ---------- */
  async function renderListing(kind) {
    var isJob = kind === "job", table = isJob ? "job_offers" : "help_requests";
    var title = isJob ? "💼 ONE JOB" : "🤝 ONE HELP", sub = isJob ? "Offres, stages, missions" : "Demandes et propositions d'aide";
    setPage(top(title, sub, true) + '<div class="wrap"><p class="mut">Chargement…</p></div>', true);
    var r = await sb.from(table).select("*").order("created_at", { ascending: false }).limit(50);
    var list = r.error ? '<p class="err">' + esc(errText(r.error)) + "</p>" : (r.data.length ? r.data.map(function (o) {
      var mine = o.user_id === user.id;
      return '<div class="card"><h3>' + esc(o.title) + "</h3>" + (isJob ? "<span class=\"tag\">" + esc(o.company) + "</span><span class=\"tag\">" + esc(o.location) + "</span>" : "<span class=\"tag\">" + esc(o.category) + "</span><span class=\"tag\">" + esc(o.city) + "</span>") +
        (o.status !== "approved" ? '<span class="tag pend">En vérification</span>' : "") + "<p>" + esc(o.description) + "</p>" + (o.contact ? '<p class="mut">Contact : ' + esc(o.contact) + "</p>" : "") +
        (mine ? '<button class="btn bad sm" data-del="' + o.id + '">Supprimer</button>' : '<button class="btn sec sm" data-rep="' + o.id + '">Signaler</button>') + "</div>";
    }).join("") : '<p class="mut">Aucune annonce validée pour le moment.</p>');
    var form = '<div class="card"><h3>' + (isJob ? "Publier une offre" : "Publier une demande ou une offre d'aide") + '</h3><p class="mut">Les annonces sont vérifiées avant d\'être visibles par les autres.</p>' +
      '<label>Titre</label><input id="ft">' +
      (isJob ? '<label>Entreprise</label><input id="f1"><label>Lieu</label><input id="f2">' : '<label>Catégorie</label><select id="f1"><option>Besoin d\'aide</option><option>Je veux aider</option><option>Association</option><option>Bénévolat</option></select><label>Ville</label><input id="f2">') +
      '<label>Description</label><textarea id="fd"></textarea><label>Contact (facultatif)</label><input id="fc"><button class="btn" id="fgo">Publier</button><div class="err" id="ferr"></div></div>';
    setPage(top(title, sub, true) + '<div class="wrap">' + form + "<h3 style=\"color:#0B2A6F\">Annonces</h3>" + list + "</div>", true);
    $("fgo").onclick = async function () {
      var t = $("ft").value.trim(), d = $("fd").value.trim(); if (t.length < 3 || d.length < 10) { $("ferr").textContent = "Titre et description (10 caractères minimum) obligatoires."; return; }
      var row = isJob ? { title: t, company: $("f1").value.trim(), location: $("f2").value.trim(), description: d, contact: $("fc").value.trim() } : { title: t, category: $("f1").value, city: $("f2").value.trim(), description: d, contact: $("fc").value.trim() };
      var x = await sb.from(table).insert(row); if (x.error) { $("ferr").textContent = errText(x.error); return; }
      toast("Publié. En attente de vérification."); renderListing(kind);
    };
    Array.prototype.forEach.call(document.querySelectorAll("[data-del]"), function (b) { b.onclick = async function () { if (!window.confirm("Supprimer cette annonce ?")) return; await sb.from(table).delete().eq("id", b.getAttribute("data-del")); renderListing(kind); }; });
    Array.prototype.forEach.call(document.querySelectorAll("[data-rep]"), function (b) { b.onclick = async function () { var why = window.prompt("Pourquoi signaler cette annonce ?"); if (!why) return; var x = await sb.from("reports").insert({ table_name: table, record_id: b.getAttribute("data-rep"), reason: why }); toast(x.error ? errText(x.error) : "Signalement envoyé."); }; });
  }

  /* ---------- ONE TRANSLATE ---------- */
  var LANGS = [["fr", "Français"], ["en", "English"], ["es", "Español"], ["pt", "Português"], ["ar", "العربية"], ["de", "Deutsch"], ["it", "Italiano"], ["zh", "中文"], ["sw", "Kiswahili"], ["ha", "Hausa"]];
  function langOpts(sel) { return LANGS.map(function (l) { return '<option value="' + l[0] + '"' + (l[0] === sel ? " selected" : "") + ">" + l[1] + "</option>"; }).join(""); }
  async function renderTranslate() {
    setPage(top("🌐 ONE TRANSLATE", "Traduction de textes", true) + '<div class="wrap"><p class="mut">Chargement…</p></div>', true);
    var h = await sb.from("translations").select("*").order("created_at", { ascending: false }).limit(20);
    var hist = (h.data || []).map(function (t) { return '<div class="card"><span class="tag">' + esc(t.source_lang) + " → " + esc(t.target_lang) + "</span><p>" + esc(t.source_text) + '</p><p><b>' + esc(t.translated_text) + "</b></p></div>"; }).join("");
    setPage(top("🌐 ONE TRANSLATE", "Traduction de textes", true) + '<div class="wrap"><div class="card"><div class="row"><select id="tf">' + langOpts("fr") + '</select><span>→</span><select id="tt">' + langOpts("en") + '</select></div><label>Texte</label><textarea id="tx" maxlength="450"></textarea><button class="btn" id="tgo">Traduire</button><div class="err" id="terr"></div><div id="tout"></div><p class="mut">Les traductions automatiques peuvent contenir des erreurs. Évite d\'y mettre des informations sensibles.</p></div><h3 style="color:#0B2A6F">Historique</h3>' + (hist || '<p class="mut">Aucune traduction.</p>') + "</div>", true);
    $("tgo").onclick = async function () {
      var txt = $("tx").value.trim(), a = $("tf").value, b = $("tt").value; if (!txt) return; if (a === b) { $("terr").textContent = "Choisis deux langues différentes."; return; }
      $("terr").textContent = ""; $("tgo").disabled = true;
      try {
        var res = await fetch("https://api.mymemory.translated.net/get?q=" + encodeURIComponent(txt) + "&langpair=" + a + "|" + b);
        var j = await res.json(); var out = j && j.responseData && j.responseData.translatedText;
        if (!out) throw new Error("Traduction indisponible."); 
        $("tout").innerHTML = '<div class="card" style="background:#E8F1FF"><b>' + esc(out) + "</b></div>";
        await sb.from("translations").insert({ source_lang: a, target_lang: b, source_text: txt, translated_text: out });
      } catch (e) { $("terr").textContent = "Impossible de traduire pour le moment (" + errText(e) + ")."; }
      $("tgo").disabled = false;
    };
  }

  /* ---------- ONE LIFE ---------- */
  async function renderLife() {
    setPage(top("🗓️ ONE LIFE", "Tâches, notes et objectifs", true) + '<div class="wrap"><p class="mut">Chargement…</p></div>', true);
    var r = await sb.from("life_tasks").select("*").order("done").order("due_date", { nullsFirst: false }).order("created_at", { ascending: false });
    var items = r.error ? '<p class="err">' + esc(errText(r.error)) + "</p>" : (r.data.length ? r.data.map(function (t) {
      return '<div class="card chk"><input type="checkbox" data-t="' + t.id + '"' + (t.done ? " checked" : "") + '><div style="flex:1"><b class="' + (t.done ? "done" : "") + '">' + esc(t.title) + "</b>" + (t.due_date ? '<div class="mut">📅 ' + esc(t.due_date) + "</div>" : "") + (t.notes ? "<p>" + esc(t.notes) + "</p>" : "") + '</div><button class="btn bad sm" data-d="' + t.id + '">✕</button></div>';
    }).join("") : '<p class="mut">Aucune tâche. Ajoutes-en une ci-dessus.</p>');
    setPage(top("🗓️ ONE LIFE", "Tâches, notes et objectifs", true) + '<div class="wrap"><div class="card"><label>Nouvelle tâche</label><input id="lt"><label>Date (facultatif)</label><input id="ld" type="date"><label>Note (facultatif)</label><textarea id="ln" style="min-height:60px"></textarea><button class="btn" id="lgo">Ajouter</button><div class="err" id="lerr"></div></div>' + items + "</div>", true);
    $("lgo").onclick = async function () { var t = $("lt").value.trim(); if (!t) { $("lerr").textContent = "Entre un titre."; return; } var x = await sb.from("life_tasks").insert({ title: t, due_date: $("ld").value || null, notes: $("ln").value.trim() || null }); if (x.error) { $("lerr").textContent = errText(x.error); return; } renderLife(); };
    Array.prototype.forEach.call(document.querySelectorAll("[data-t]"), function (c) { c.onchange = async function () { await sb.from("life_tasks").update({ done: c.checked }).eq("id", c.getAttribute("data-t")); renderLife(); }; });
    Array.prototype.forEach.call(document.querySelectorAll("[data-d]"), function (b) { b.onclick = async function () { await sb.from("life_tasks").delete().eq("id", b.getAttribute("data-d")); renderLife(); }; });
  }

  /* ---------- ONE AI ---------- */
  var conv = null;
  async function renderAI() {
    if (!conv) { var r = await sb.from("ai_conversations").select("*").order("updated_at", { ascending: false }).limit(1); conv = (r.data && r.data[0]) || null; }
    var msgs = conv ? conv.messages : [];
    setPage(top("🤖 ONE AI", "Ton assistant intelligent", false) + '<div class="wrap"><div id="ch">' + (msgs.length ? msgs.map(function (m) { return '<div class="msg ' + (m.role === "user" ? "u" : "a") + '">' + esc(m.content) + "</div>"; }).join("") : '<p class="mut center">Pose une question : expliquer une notion, résumer un texte, rédiger un brouillon…<br>ONE AI peut se tromper et ne remplace pas un professionnel (santé, droit, finances).</p>') + '</div><div class="card"><textarea id="aq" placeholder="Écris ta question…" style="min-height:70px"></textarea><button class="btn" id="asend">Envoyer</button><div class="err" id="aierr"></div><button class="btn sec sm" id="anew">Nouvelle conversation</button></div></div>', true);
    window.scrollTo(0, document.body.scrollHeight);
    $("anew").onclick = function () { conv = null; msgs = []; renderAI2(); };
    function renderAI2() { conv = { id: null, messages: [] }; renderAI(); }
    $("asend").onclick = async function () {
      var q = $("aq").value.trim(); if (!q) return; $("asend").disabled = true; $("aierr").textContent = "";
      if (!conv) conv = { id: null, messages: [] };
      conv.messages = conv.messages.concat([{ role: "user", content: q }]);
      try {
        var fr = await sb.functions.invoke("one-ai", { body: { messages: conv.messages } });
        if (fr.error) throw new Error("L'assistant n'est pas encore activé sur ce serveur (fonction one-ai).");
        var reply = fr.data && fr.data.reply; if (!reply) throw new Error((fr.data && fr.data.error) || "Pas de réponse.");
        conv.messages = conv.messages.concat([{ role: "assistant", content: reply }]);
      } catch (e) { $("aierr").textContent = e.message; conv.messages.pop(); $("asend").disabled = false; return; }
      var title = conv.messages[0].content.slice(0, 50);
      if (conv.id) { await sb.from("ai_conversations").update({ messages: conv.messages, updated_at: new Date().toISOString() }).eq("id", conv.id); }
      else { var ins = await sb.from("ai_conversations").insert({ title: title, messages: conv.messages }).select().single(); if (ins.data) conv.id = ins.data.id; }
      renderAI();
    };
  }

  /* ---------- PROFIL ---------- */
  async function renderProfile() {
    var p = profile || {}, pr = await sb.from("preferences").select("*").eq("user_id", user.id).maybeSingle(); var pf = pr.data || { notifications: true, interests: "" };
    setPage(top("👤 Profil", esc(user.email), false) + '<div class="wrap"><div class="card"><h3>Informations personnelles</h3><label>Nom complet</label><input id="pn" value="' + esc(p.full_name) + '"><label>Pays</label><input id="pc" value="' + esc(p.country) + '"><label>Langue</label><select id="pl">' + langOpts(p.language || "fr") + '</select><label>À propos de moi</label><textarea id="pb">' + esc(p.bio) + '</textarea><label>Centres d\'intérêt</label><input id="pi" value="' + esc(pf.interests) + '" placeholder="ex : études, emploi, santé"><label class="chk" style="margin-top:12px"><input type="checkbox" id="pnot"' + (pf.notifications ? " checked" : "") + '> Recevoir les notifications</label><button class="btn" id="psave">Enregistrer</button><div class="err" id="perr"></div></div>' +
      '<div class="card"><h3>Sécurité</h3><button class="btn sec" id="ppw">Changer mon mot de passe</button><button class="btn sec" id="pout">Se déconnecter</button><button class="btn bad" id="pdel">Supprimer mon compte</button></div><p class="center mut">DERIS AND WORLD · version 1</p></div>', true);
    $("psave").onclick = async function () {
      var a = await sb.from("profiles").upsert({ id: user.id, full_name: $("pn").value.trim(), country: $("pc").value.trim(), language: $("pl").value, bio: $("pb").value.trim(), updated_at: new Date().toISOString() });
      var b = await sb.from("preferences").upsert({ user_id: user.id, notifications: $("pnot").checked, interests: $("pi").value.trim(), updated_at: new Date().toISOString() });
      if (a.error || b.error) { $("perr").textContent = errText(a.error || b.error); return; }
      profile = (await sb.from("profiles").select("*").eq("id", user.id).maybeSingle()).data; toast("Profil enregistré.");
    };
    $("pout").onclick = async function () { await sb.auth.signOut(); };
    $("ppw").onclick = function () { renderNewPassword(); };
    $("pdel").onclick = async function () {
      if (!window.confirm("Supprimer définitivement ton compte et toutes tes données ?")) return;
      if (!window.confirm("Dernière confirmation : cette action est irréversible.")) return;
      var r = await sb.rpc("delete_my_account"); if (r.error) { $("perr").textContent = errText(r.error); return; }
      await sb.auth.signOut(); toast("Compte supprimé.");
    };
  }

  /* ---------- routeur ---------- */
  function render() {
    if (!user) return;
    if (route === "home") renderHome();
    else if (route === "learn") renderLearn();
    else if (route === "job") renderListing("job");
    else if (route === "help") renderListing("help");
    else if (route === "translate") renderTranslate();
    else if (route === "life") renderLife();
    else if (route === "ai") renderAI();
    else if (route === "profile") renderProfile();
    else renderHome();
  }

  async function onSession(session) {
    user = session && session.user || null;
    if (!user) { profile = null; conv = null; renderAuth("login"); return; }
    var r = await sb.from("profiles").select("*").eq("id", user.id).maybeSingle(); profile = r.data || null;
    render();
  }

  async function start() {
    var c = cfg();
    if (!c.url || !c.key) { renderSetup(); return; }
    sb = window.supabase.createClient(c.url, c.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    sb.auth.onAuthStateChange(function (ev, session) {
      if (ev === "PASSWORD_RECOVERY") { user = session && session.user; renderNewPassword(); return; }
      setTimeout(function () { onSession(session); }, 0);
    });
    var s = await sb.auth.getSession(); await onSession(s.data.session);
    if ("serviceWorker" in navigator) { try { navigator.serviceWorker.register("sw.js"); } catch (e) {} }
  }
  start();
})();
