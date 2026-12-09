/* Utilidades compartidas + capa de datos (Firebase) */
(function () {
  "use strict";
  const cfg = window.CENA_CONFIG;
  const ROOT = "cena";

  /* ---------- Empleados ---------- */
  const norm = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "x";
  const usados = {};
  const EMP = (window.EMPLEADOS || []).map((n) => {
    const nombre = String(n).trim();
    let id = slug(nombre);
    if (usados[id]) { usados[id]++; id = id + "-" + usados[id]; } else { usados[id] = 1; }
    return { id, nombre };
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const POR_ID = {};
  EMP.forEach((e) => (POR_ID[e.id] = e));

  const PREGUNTAS = window.PREGUNTAS || [];
  const qKey = (i) => "q" + i;

  /* ---------- Helpers de UI ---------- */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const iniciales = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
  const hue = (id) => { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360; return h; };
  const avatar = (e, cls) =>
    `<span class="av ${cls || ""}" style="background:linear-gradient(135deg,hsl(${hue(e.id)},70%,58%),hsl(${(hue(e.id) + 40) % 360},70%,42%))">${esc(iniciales(e.nombre))}</span>`;

  let toastT;
  function toast(msg) {
    let t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add("on");
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("on"), 2200);
  }

  /* ---------- Confeti ---------- */
  function confetti(ms) {
    ms = ms || 3500;
    const c = document.createElement("canvas");
    c.className = "confetti";
    document.body.appendChild(c);
    const ctx = c.getContext("2d");
    const resize = () => { c.width = innerWidth; c.height = innerHeight; };
    resize();
    const colores = ["#ffc83d", "#5b8cff", "#34d399", "#ff6b9d", "#ffffff", "#a78bfa"];
    const ps = Array.from({ length: 160 }, () => ({
      x: Math.random() * c.width, y: -20 - Math.random() * c.height * 0.5,
      w: 6 + Math.random() * 8, h: 10 + Math.random() * 10,
      vx: -2 + Math.random() * 4, vy: 2 + Math.random() * 4,
      r: Math.random() * 6, vr: -0.2 + Math.random() * 0.4,
      c: colores[(Math.random() * colores.length) | 0]
    }));
    const t0 = performance.now();
    (function frame(t) {
      const el = t - t0;
      ctx.clearRect(0, 0, c.width, c.height);
      ps.forEach((p) => {
        p.x += p.vx; p.y += p.vy; p.r += p.vr; p.vy += 0.03;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.globalAlpha = Math.max(0, 1 - el / ms);
        ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
      });
      if (el < ms) requestAnimationFrame(frame); else c.remove();
    })(t0);
  }

  /* ---------- Capa de datos (Firebase) ---------- */
  const tieneFb = !!(cfg.FIREBASE && cfg.FIREBASE.databaseURL);
  let modo = "online";
  let api;

  if (tieneFb && window.firebase) {
    firebase.initializeApp(cfg.FIREBASE);
    const database = firebase.database();
    const ref = (p) => database.ref(p ? ROOT + "/" + p : ROOT);
    api = {
      on(p, cb) { const r = ref(p); const h = r.on("value", (s) => cb(s.val())); return () => r.off("value", h); },
      set(p, v) { return v === null ? ref(p).remove() : ref(p).set(v); },
      onConnection(cb) { database.ref(".info/connected").on("value", (s) => cb(!!s.val())); }
    };
  } else {
    // Sin Firebase no hay juego: se avisa en pantalla y no se guarda nada.
    modo = "error";
    api = {
      on() { return () => {}; },
      set() { return Promise.reject(new Error("sin conexión")); },
      onConnection(cb) { cb(false); }
    };
  }

  /* Banner de aviso si no se pudo conectar con el servidor */
  function banner() {
    if (modo === "online") return;
    const b = document.createElement("div");
    b.className = "banner err";
    b.textContent = "⚠️ No se pudo conectar con Firebase (¿sin internet o falta configurarlo en js/config.js?). Los celulares NO están sincronizados.";
    document.body.prepend(b);
  }

  window.Cena = { cfg, db: api, modo, EMP, POR_ID, PREGUNTAS, qKey, esc, norm, avatar, toast, confetti, banner };
})();
