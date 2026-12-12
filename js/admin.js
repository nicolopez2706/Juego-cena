/* Panel de la tablet: controla el juego y muestra los resultados */
(function () {
  "use strict";
  const { cfg, db, EMP, POR_ID, PREGUNTAS, esc, avatar, qKey, toast, confetti, banner } = Cena;
  const N = PREGUNTAS.length;
  const root = document.getElementById("root");
  banner();

  /* ---------- Acceso con PIN ---------- */
  function pedirPin() {
    root.innerHTML = `<div class="pin-wrap"><div class="pin-box">
      <div style="font-size:60px">🔐</div>
      <h1 class="titulo">Panel del juego</h1>
      <p class="sub">Ingresá la clave de administrador</p>
      <input id="pin" class="campo" type="password" inputmode="numeric" autocomplete="off" placeholder="••••">
      <div class="error-pin" id="pin-err"></div>
      <button class="btn primario" id="pin-ok">Entrar</button>
    </div></div>`;
    const input = document.getElementById("pin");
    const probar = () => {
      if (input.value === String(cfg.ADMIN_PIN)) { sessionStorage.setItem("cena.adminok", "1"); iniciar(); }
      else { document.getElementById("pin-err").textContent = "Clave incorrecta"; input.value = ""; input.focus(); }
    };
    document.getElementById("pin-ok").onclick = probar;
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") probar(); });
    input.focus();
  }

  /* ---------- Estado ---------- */
  let estado = { fase: "lobby", q: 0 };
  let jugadores = {};
  let votos = {};
  const cargado = { e: 0, j: 0, v: 0 };
  let reveal = 0;
  let sigPrev = "";
  let sigRender = "";
  let modalAbierto = false;

  function iniciar() {
    db.on("estado", (e) => {
      const nuevo = e || { fase: "lobby", q: 0 };
      const sig = nuevo.fase + ":" + nuevo.q;
      const entraFinal = nuevo.fase === "final" && estado.fase !== "final" && cargado.e;
      if (sig !== sigPrev) { reveal = 0; sigPrev = sig; }
      estado = nuevo; cargado.e = 1;
      render();
      if (entraFinal) confetti(5000);
    });
    db.on("jugadores", (j) => { jugadores = j || {}; cargado.j = 1; vivo(); });
    db.on("votos", (v) => { votos = v || {}; cargado.v = 1; vivo(); });
    document.addEventListener("click", clicks);
    pedirPantallaEncendida();
    render();
  }

  /* Actualiza en vivo solo donde tiene sentido (no pisa la animación de resultados) */
  function vivo() {
    if (!(cargado.e && cargado.j && cargado.v) || modalAbierto) return;
    if (estado.fase === "lobby" || estado.fase === "votando" || (estado.fase === "resultados" && reveal === 0)) render();
  }

  /* ---------- Cálculos ---------- */
  const listaJug = () => Object.keys(jugadores).map((k) => ({ key: k, n: (jugadores[k] && jugadores[k].n) || k }))
    .sort((a, b) => a.n.localeCompare(b.n, "es"));
  const yaVoto = (key, q) => !!(votos[key] && votos[key][qKey(q)]);

  function ranking(q) {
    const c = {}; let total = 0;
    for (const v in votos) {
      const cand = votos[v] && votos[v][qKey(q)];
      if (cand && POR_ID[cand]) { c[cand] = (c[cand] || 0) + 1; total++; }
    }
    const arr = Object.keys(c).map((id) => ({ id, v: c[id] }))
      .sort((a, b) => b.v - a.v || POR_ID[a.id].nombre.localeCompare(POR_ID[b.id].nombre, "es"));
    let rank = 0, prev = null;
    arr.forEach((x, i) => { if (x.v !== prev) { rank = i + 1; prev = x.v; } x.rank = rank; });
    return { arr, total };
  }

  /* ---------- Render ---------- */
  function render() {
    if (!(cargado.e && cargado.j && cargado.v)) { // espera los datos iniciales (evita mostrar una pantalla equivocada)
      root.innerHTML = '<div class="pin-wrap"><div class="pin-box"><div style="font-size:60px">⏳</div><p class="sub">Conectando…</p></div></div>';
      return;
    }
    if (hayDatosPrevios() && sessionStorage.getItem("cena.cont") !== "1") { root.innerHTML = vistaEntrada(); return; }
    const sig = estado.fase + ":" + estado.q;
    const animar = sig !== sigRender;
    sigRender = sig;

    let cuerpo = "";
    if (estado.fase === "lobby") cuerpo = vistaLobby();
    else if (estado.fase === "votando") cuerpo = vistaVotando();
    else if (estado.fase === "resultados") cuerpo = vistaResultados();
    else cuerpo = vistaFinal();

    root.innerHTML = cabecera() + `<main class="a-main${animar ? " anim" : ""}">${cuerpo}</main>` + (modalAbierto ? modalHtml() : "");
    posRender();
  }

  /* Si al abrir el panel quedaron datos de una prueba o de un juego en curso, se pregunta qué hacer */
  function hayDatosPrevios() {
    return estado.fase !== "lobby" || Object.keys(votos).length > 0;
  }
  function vistaEntrada() {
    const nj = Object.keys(jugadores).length;
    const nv = Object.keys(votos).length;
    const donde = estado.fase === "lobby" ? "El juego todavía no empezó, pero"
      : estado.fase === "final" ? "El juego está en el resumen final y"
      : `El juego está en la pregunta ${estado.q + 1} de ${N} y`;
    return `<div class="pin-wrap"><div class="pin-box">
      <div style="font-size:60px">🎮</div>
      <h1 class="titulo">Hay datos guardados</h1>
      <p class="sub">${donde} quedaron ${nj} jugador${nj === 1 ? "" : "es"} y ${nv} persona${nv === 1 ? "" : "s"} con votos.<br><br>Si es una prueba, empezá de cero. Si se cortó la tablet en plena cena, continuá.</p>
      <button class="btn primario" data-act="continuar">▶ Continuar donde quedó</button>
      <button class="btn sec peligro" data-act="empezar0">🗑 Empezar de cero (borra todo)</button>
    </div></div>`;
  }

  function cabecera() {
    let dots = "";
    for (let i = 0; i < N; i++) {
      const hecho = estado.fase === "final" || (estado.fase !== "lobby" && (i < estado.q || (i === estado.q && estado.fase === "resultados")));
      const act = (estado.fase === "votando" || estado.fase === "resultados") && i === estado.q;
      dots += `<span class="paso${act ? " act" : hecho ? " hecho" : ""}"></span>`;
    }
    return `<div class="a-top">
      <div class="brand">⚡ SERVELEC <small>Cena de fin de año</small></div>
      <div class="a-pasos">${dots}</div>
      <div style="display:flex;gap:10px"><button class="icono" id="b-full" title="Pantalla completa">⛶</button><button class="icono" id="b-ctl" title="Controles">⚙️</button></div>
    </div>`;
  }

  /* --- Sala de espera --- */
  function qrSvg(texto) {
    if (!window.qrcode) return "";
    try {
      const qr = window.qrcode(0, "M"); qr.addData(texto); qr.make();
      const n = qr.getModuleCount(); let d = "";
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c},${r}h1v1h-1z`;
      return `<svg viewBox="-1 -1 ${n + 2} ${n + 2}" shape-rendering="crispEdges"><path d="${d}" fill="#0b1020"/></svg>`;
    } catch (e) { return ""; }
  }
  function vistaLobby() {
    const url = new URL("./", location.href).href;
    const qr = qrSvg(url);
    const js = listaJug();
    return `<div class="lobby">
      <div class="qr-box">${qr || '<div style="font-size:80px">📱</div>'}<div class="url">${esc(url)}</div></div>
      <div>
        <h1 class="gran-titulo">${esc(cfg.TITULO)}<br><em>${esc(cfg.EMPRESA)}</em></h1>
        <p class="sub" style="font-size:clamp(1.1rem,2.4vw,1.6rem);margin-top:12px">📱 Escaneá el código, elegí tu nombre y listo</p>
        <div class="contador"><b>${js.length}</b> conectados</div>
        <div class="chips">${js.map((j) => pj(j.key, j.n, "")).join("") || '<span class="sub">Todavía no hay nadie… ¡que escaneen el código!</span>'}</div>
        <div class="acciones" style="justify-content:flex-start"><button class="btn-a" data-act="comenzar">▶ Comenzar el juego</button></div>
      </div></div>`;
  }
  function pj(key, nombre, cls) {
    const e = POR_ID[key];
    const av = e ? avatar(e) : `<span class="av" style="background:#556">🎟️</span>`;
    return `<span class="pj ${cls}">${av}${esc(nombre)}</span>`;
  }

  /* --- Votando --- */
  function vistaVotando() {
    const q = estado.q, P = PREGUNTAS[q];
    const js = listaJug();
    const voto = js.filter((j) => yaVoto(j.key, q)).length;
    const pct = js.length ? Math.min(100, (voto / js.length) * 100) : 0;
    return `<div class="pregunta-grande">
        <div class="num">Pregunta ${q + 1} de ${N}</div><div class="e">${P.emoji}</div><h1>${esc(P.texto)}</h1></div>
      <div class="prog-grande"><div class="num"><b>${voto}</b> de ${js.length} ya votaron</div><div class="bar"><i style="width:${pct}%"></i></div></div>
      <div class="chips centro-x">${js.map((j) => pj(j.key, j.n, yaVoto(j.key, q) ? "listo" : "pend")).join("")}</div>
      <div class="acciones"><button class="btn-a verde" data-act="cerrar">🔒 Cerrar votación y ver resultados</button></div>`;
  }

  /* --- Resultados --- */
  function top5(q) {
    const { arr, total } = ranking(q);
    return { top: arr.filter((x) => x.rank <= 3).slice(0, 4), total };
  }
  function vistaResultados() {
    const q = estado.q, P = PREGUNTAS[q];
    const { top, total } = top5(q);
    const max = top.length ? top[0].v : 1;
    const medalla = (r) => (r === 1 ? "🥇" : r === 2 ? "🥈" : r === 3 ? "🥉" : r + "°");
    const filas = top.map((x, i) => {
      const visible = i >= top.length - reveal;
      const nueva = visible && i === top.length - reveal;
      const e = POR_ID[x.id];
      if (!visible) return `<div class="fila oculta"><div class="pos">·</div><span class="av" style="background:#334">?</span><div class="nombre">¿Quién será?</div><div class="votos">—</div></div>`;
      return `<div class="fila${x.rank === 1 ? " oro" : ""}${nueva ? " nueva" : ""}">
        <div class="barra" data-w="${(x.v / max) * 100}"></div>
        <div class="pos">${medalla(x.rank)}</div>${avatar(e)}
        <div class="nombre">${esc(e.nombre)}</div>
        <div class="votos">${x.v}<small>${x.v === 1 ? "voto" : "votos"}</small></div></div>`;
    }).join("");

    let acciones = "", nota = "";
    if (!top.length) {
      nota = "😅 Nadie votó en esta pregunta.";
      acciones = botonesSiguiente(q);
    } else if (reveal < top.length) {
      acciones = `<button class="btn-a" data-act="revelar">👀 Revelar siguiente</button><button class="btn-a sec" data-act="todo">Mostrar todo</button>`;
      nota = `${total} voto${total === 1 ? "" : "s"} en total`;
    } else {
      const empate = top.filter((x) => x.rank === 1).length > 1;
      nota = `${total} voto${total === 1 ? "" : "s"} en total${empate ? " · 🤝 ¡Hubo empate en el primer puesto!" : ""}`;
      acciones = botonesSiguiente(q);
    }
    return `<div class="pregunta-grande chica"><div class="num">Pregunta ${q + 1} de ${N} · Resultados</div><div class="e">${P.emoji}</div><h1>${esc(P.texto)}</h1></div>
      <div class="ranking">${filas}</div>
      <p class="nota">${nota}</p>
      <div class="acciones fija">${acciones}</div>`;
  }
  function botonesSiguiente(q) {
    const ultima = q + 1 >= N;
    return `<button class="btn-a verde" data-act="siguiente">${ultima ? "🏆 Ver resumen final" : "➡ Siguiente pregunta"}</button>
      <button class="btn-a sec" data-act="reabrir">↩ Reabrir votación</button>`;
  }

  /* --- Resumen final --- */
  function vistaFinal() {
    const tarjetas = PREGUNTAS.map((P, q) => {
      const { arr } = ranking(q);
      const gan = arr.filter((x) => x.rank === 1);
      const avs = gan.map((x) => avatar(POR_ID[x.id])).join("");
      const nn = gan.map((x) => esc(POR_ID[x.id].nombre)); const nombres = nn.length > 1 ? nn.slice(0, -1).join(", ") + " y " + nn[nn.length - 1] : nn[0] || "";
      return `<div class="tarjeta" style="animation-delay:${q * 0.15}s">
        <div class="e">${P.emoji}</div><div class="q">${esc(P.texto)}</div>
        ${gan.length ? `<div class="gana"><div style="display:flex;gap:6px">${avs}</div><b>${nombres}</b><span>${gan[0].v} voto${gan[0].v === 1 ? "" : "s"}${gan.length > 1 ? " c/u · empate" : ""}</span></div>` : '<div class="gana"><span>Sin votos 😅</span></div>'}
      </div>`;
    }).join("");

    // El más votado de toda la noche
    const tot = {};
    PREGUNTAS.forEach((_, q) => ranking(q).arr.forEach((x) => { tot[x.id] = (tot[x.id] || 0) + x.v; }));
    const arr = Object.keys(tot).map((id) => ({ id, v: tot[id] })).sort((a, b) => b.v - a.v || POR_ID[a.id].nombre.localeCompare(POR_ID[b.id].nombre, "es"));
    let rank = 0, prev = null;
    arr.forEach((x, i) => { if (x.v !== prev) { rank = i + 1; prev = x.v; } x.rank = rank; });
    const t3 = arr.filter((x) => x.rank <= 3).slice(0, 5);
    const max = t3.length ? t3[0].v : 1;
    const med = (r) => (r === 1 ? "🥇" : r === 2 ? "🥈" : "🥉");
    const mvp = t3.map((x) => `<div class="fila${x.rank === 1 ? " oro" : ""}"><div class="barra" data-w="${(x.v / max) * 100}"></div>
        <div class="pos">${med(x.rank)}</div>${avatar(POR_ID[x.id])}<div class="nombre">${esc(POR_ID[x.id].nombre)}</div>
        <div class="votos">${x.v}<small>votos en total</small></div></div>`).join("");

    return `<div class="pregunta-grande"><div class="e">🏆</div><h1>Los elegidos de la noche</h1></div>
      <div class="final-grid">${tarjetas}</div>
      ${t3.length ? `<div class="mvp"><h2>⭐ Los más votados de toda la noche</h2><div class="ranking">${mvp}</div></div>` : ""}
      <div class="acciones"><button class="btn-a sec" data-act="reabrir-ultima">↩ Volver a la última pregunta</button></div>`;
  }

  /* --- Modal de controles --- */
  function modalHtml() {
    const opts = PREGUNTAS.map((P, i) => `<option value="${i}"${i === estado.q ? " selected" : ""}>${i + 1}. ${esc(P.texto.slice(0, 60))}…</option>`).join("");
    return `<div class="modal" id="modal"><div class="caja">
      <h3>⚙️ Controles</h3>
      <label>Ir a una pregunta (abre la votación)</label>
      <select id="ir-q">${opts}</select>
      <button class="btn sec" data-act="ir">Abrir votación de esa pregunta</button>
      <button class="btn sec" data-act="lobby">↩ Volver a la sala de espera</button>
      <button class="btn sec" data-act="final">🏆 Ir al resumen final</button>
      <button class="btn sec peligro" data-act="reset">🗑 Reiniciar todo (borra votos y jugadores)</button>
      <button class="btn sec" data-act="cerrar-modal">Cerrar</button>
    </div></div>`;
  }

  /* Anima las barras después de pintar */
  function posRender() {
    const barras = document.querySelectorAll(".barra[data-w]");
    if (!barras.length) return;
    requestAnimationFrame(() => requestAnimationFrame(() => barras.forEach((b) => { b.style.width = b.dataset.w + "%"; })));
  }

  /* ---------- Acciones ---------- */
  const setEstado = (fase, q) => db.set("estado", { fase, q, t: Date.now() });

  function clicks(e) {
    if (e.target.closest("#b-full")) {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
      return;
    }
    if (e.target.closest("#b-ctl")) { modalAbierto = true; render(); return; }
    if (e.target.id === "modal") { modalAbierto = false; render(); return; }
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const q = estado.q;
    switch (b.dataset.act) {
      case "comenzar":
        // arranca siempre con los votos en cero, por si quedó algo de una prueba
        sessionStorage.setItem("cena.cont", "1");
        db.set("votos", null).then(() => setEstado("votando", 0));
        break;
      case "continuar": sessionStorage.setItem("cena.cont", "1"); render(); break;
      case "empezar0":
        if (confirm("¿Borrar TODOS los votos y jugadores y empezar de cero?")) {
          sessionStorage.setItem("cena.cont", "1");
          db.set("", null).then(() => toast("Juego reiniciado"));
        }
        break;
      case "cerrar": setEstado("resultados", q); break;
      case "revelar": {
        const { top } = top5(q);
        reveal = Math.min(top.length, reveal + 1);
        render();
        if (reveal === top.length) confetti(3500);
        break;
      }
      case "todo": { const { top } = top5(q); reveal = top.length; render(); confetti(3500); break; }
      case "siguiente": q + 1 >= N ? setEstado("final", N - 1) : setEstado("votando", q + 1); break;
      case "reabrir": setEstado("votando", q); break;
      case "reabrir-ultima": setEstado("resultados", N - 1); break;
      case "ir": { const i = parseInt(document.getElementById("ir-q").value, 10) || 0; modalAbierto = false; setEstado("votando", i); break; }
      case "lobby": modalAbierto = false; setEstado("lobby", 0); break;
      case "final": modalAbierto = false; setEstado("final", N - 1); break;
      case "reset":
        if (confirm("¿Seguro? Se borran TODOS los votos y los jugadores conectados.")) {
          modalAbierto = false;
          sessionStorage.setItem("cena.cont", "1");
          db.set("", null).then(() => toast("Juego reiniciado"));
        }
        break;
      case "cerrar-modal": modalAbierto = false; render(); break;
    }
  }

  /* Mantener la tablet con la pantalla encendida */
  let wake = null;
  async function pedirPantallaEncendida() {
    try { if ("wakeLock" in navigator) wake = await navigator.wakeLock.request("screen"); } catch (e) { /* no soportado */ }
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") pedirPantallaEncendida(); });

  /* ---------- Arranque (al final, cuando ya está todo declarado) ---------- */
  if (sessionStorage.getItem("cena.adminok") === "1") iniciar();
  else pedirPin();
})();
