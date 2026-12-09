/* Pantalla de los celulares: elegir quién sos y votar */
(function () {
  "use strict";
  const { db, EMP, POR_ID, PREGUNTAS, esc, norm, avatar, qKey, toast, banner } = Cena;
  const app = document.getElementById("app");
  const barra = document.getElementById("barra");
  const chip = document.getElementById("yo-chip");
  const dot = document.getElementById("conn");
  banner();

  let yo = null;
  try { yo = JSON.parse(localStorage.getItem("cena.yo")); } catch (e) { /* sin datos */ }

  let estado;            // undefined = cargando, null = juego sin iniciar
  let misVotos = {};     // { q0: "id-candidato", ... }
  let sel = null;        // selección pendiente (aún no confirmada)
  let filtro = "";
  let enviando = false;
  let invitado = false;
  let vistaKey = "";
  let desuscribir = [];

  /* ---------- Conexión ---------- */
  db.onConnection((ok) => dot.classList.toggle("on", ok));

  /* ---------- Suscripciones ---------- */
  db.on("estado", (e) => {
    const antes = estado && estado.q + ":" + estado.fase;
    estado = e || null;
    if (antes !== (estado && estado.q + ":" + estado.fase)) sel = null;
    render();
  });

  function suscribirYo() {
    desuscribir.forEach((f) => f());
    desuscribir = [];
    misVotos = {};
    if (!yo) return;
    desuscribir.push(db.on("votos/" + yo.key, (v) => { misVotos = v || {}; render(); }));
    // Si el admin reinicia el juego, nos volvemos a registrar solos
    desuscribir.push(db.on("jugadores/" + yo.key, (j) => { if (!j) registrar(); }));
  }
  function registrar() {
    if (yo) db.set("jugadores/" + yo.key, { n: yo.nombre, t: Date.now() });
  }

  /* ---------- Helpers de vista ---------- */
  function lista(excluirId) {
    const f = norm(filtro.trim());
    return EMP.filter((e) => e.id !== excluirId && (!f || norm(e.nombre).includes(f)));
  }
  function gridHtml(excluirId, selId, marcadoId) {
    const items = lista(excluirId);
    if (!items.length) return '<p class="vacio">No encontré a nadie con ese nombre 🤔</p>';
    return items.map((e) =>
      `<button class="emp${e.id === selId ? " sel" : ""}${e.id === marcadoId ? " marcado" : ""}" data-id="${e.id}">` +
      `${avatar(e)}<span class="nom">${esc(e.nombre)}</span>${e.id === marcadoId ? '<span class="tilde">✓</span>' : ""}</button>`
    ).join("");
  }
  function setBarra(html) {
    barra.hidden = !html;
    barra.innerHTML = html || "";
  }

  /* ---------- Render ---------- */
  function render() {
    if (yo) { chip.hidden = false; chip.textContent = "👤 " + yo.nombre + "  ✎"; } else { chip.hidden = true; }

    if (!yo) return vistaBienvenida();
    if (estado === undefined) return pintar("carga", () => {
      app.innerHTML = '<section class="vista centro"><div class="gran-emoji">⏳</div><p class="sub">Conectando…</p></section>';
      setBarra("");
    });
    if (!estado || estado.fase === "lobby") return vistaEspera();
    if (estado.fase === "votando") return vistaVoto();
    if (estado.fase === "resultados") return vistaCerrada();
    return vistaFinal();
  }

  /* Pinta solo cuando cambia la "clave" de la vista (evita perder el foco del buscador) */
  function pintar(key, fn, parcial) {
    if (key === vistaKey) { if (parcial) parcial(); return; }
    vistaKey = key;
    fn();
  }

  function vistaBienvenida() {
    if (invitado) {
      return pintar("invitado", () => {
        app.innerHTML = `<section class="vista centro">
          <div class="gran-emoji">🎟️</div>
          <h1 class="titulo">¡Bienvenido/a, invitado/a!</h1>
          <p class="sub">¿Cómo te llamamos?</p>
          <input id="nombre-inv" class="campo" placeholder="Tu nombre" maxlength="30" autocomplete="off">
          <button class="btn primario" id="entrar-inv">Entrar al juego</button>
          <button class="link" id="volver-lista">← Volver a la lista</button>
        </section>`;
        setBarra("");
      });
    }
    pintar("bienvenida", () => {
      app.innerHTML = `<section class="vista">
        <div style="text-align:center;margin:6px 0 16px">
          <div style="font-size:54px">🎉</div>
          <h1 class="titulo">¡Bienvenido/a a la cena!</h1>
          <p class="sub" style="margin-top:6px">Primero, buscá tu nombre en la lista</p>
        </div>
        <div class="buscar"><input id="buscar" type="search" placeholder="🔍 Buscar mi nombre…" autocomplete="off" value="${esc(filtro)}"></div>
        <div class="grid" id="grid"></div>
        <div style="text-align:center;margin-top:14px"><button class="link" id="soy-inv">No estoy en la lista (soy invitado/a)</button></div>
      </section>`;
      parcialBienvenida();
    }, parcialBienvenida);
  }
  function parcialBienvenida() {
    document.getElementById("grid").innerHTML = gridHtml(null, sel, null);
    setBarra(sel
      ? `<button class="btn primario" id="soy">Soy ${esc(POR_ID[sel].nombre)}</button>`
      : `<button class="btn" disabled>Tocá tu nombre para continuar</button>`);
  }

  function vistaEspera() {
    pintar("espera", () => {
      app.innerHTML = `<section class="vista centro">
        <div class="gran-emoji">🥂</div>
        <h1 class="titulo">¡Ya estás adentro, ${esc(yo.nombre.split(" ")[0])}!</h1>
        <p class="sub">El juego empieza en unos instantes.<br>Dejá esta pantalla abierta.</p>
        <div class="puntos"><span>•</span><span>•</span><span>•</span></div>
      </section>`;
      setBarra("");
    });
  }

  function vistaVoto() {
    const q = estado.q;
    const P = PREGUNTAS[q];
    if (!P) return vistaFinal();
    const excluir = POR_ID[yo.key] ? yo.key : null;
    pintar("voto:" + q, () => {
      filtro = "";
      app.innerHTML = `<section class="vista">
        <div class="q-prog"><span>Pregunta ${q + 1} de ${PREGUNTAS.length}</span><div class="bar"><i style="width:${((q + 1) / PREGUNTAS.length) * 100}%"></i></div></div>
        <div class="q-card"><div class="e">${P.emoji}</div><h1>${esc(P.texto)}</h1></div>
        <div class="buscar"><input id="buscar" type="search" placeholder="🔍 Buscar compañero/a…" autocomplete="off"></div>
        <div class="grid" id="grid"></div>
      </section>`;
      window.scrollTo(0, 0);
      parcialVoto();
    }, parcialVoto);

    function parcialVoto() {
      const votado = misVotos[qKey(q)];
      document.getElementById("grid").innerHTML = gridHtml(excluir, sel, votado);
      if (enviando) setBarra('<button class="btn primario" disabled>Enviando…</button>');
      else if (sel) setBarra(`<button class="btn primario" id="confirmar">${votado ? "Cambiar mi voto a" : "Votar por"} ${esc(POR_ID[sel].nombre)}</button>`);
      else if (votado && POR_ID[votado]) setBarra(`<div class="ok-box">✓ Votaste a <b>${esc(POR_ID[votado].nombre)}</b><small>Podés cambiarlo hasta que se cierre la votación</small></div>`);
      else setBarra('<button class="btn" disabled>Tocá a un compañero/a para votar</button>');
    }
  }

  function vistaCerrada() {
    const q = estado.q;
    const votado = misVotos[qKey(q)];
    pintar("cerrada:" + q + ":" + (votado || ""), () => {
      app.innerHTML = `<section class="vista centro">
        <div class="gran-emoji">👀</div>
        <h1 class="titulo">¡Votación cerrada!</h1>
        <p class="sub">Mirá la pantalla grande: se vienen los resultados.</p>
        ${votado && POR_ID[votado] ? `<div class="chip">Tu voto: ${esc(POR_ID[votado].nombre)}</div>` : '<div class="chip">No alcanzaste a votar esta vez</div>'}
        <p class="sub">Dejá esta pantalla abierta, enseguida viene la próxima pregunta.</p>
      </section>`;
      setBarra("");
    });
  }

  function vistaFinal() {
    pintar("final", () => {
      app.innerHTML = `<section class="vista centro">
        <div class="gran-emoji">🏆</div>
        <h1 class="titulo">¡Gracias por jugar!</h1>
        <p class="sub">Mirá la pantalla grande para conocer a los elegidos de la noche.<br><br>¡Felices fiestas! 🎄✨</p>
      </section>`;
      setBarra("");
    });
  }

  /* ---------- Acciones ---------- */
  function entrar(key, nombre) {
    yo = { key, nombre };
    localStorage.setItem("cena.yo", JSON.stringify(yo));
    sel = null; filtro = ""; invitado = false; vistaKey = "";
    registrar();
    suscribirYo();
    render();
  }

  function votar() {
    if (!sel || enviando || !estado || estado.fase !== "votando") return;
    const cand = sel;
    enviando = true;
    render();
    db.set("votos/" + yo.key + "/" + qKey(estado.q), cand).then(() => {
      enviando = false; sel = null;
      if (navigator.vibrate) navigator.vibrate(60);
      toast("¡Voto registrado! ✅");
      render();
    }).catch(() => {
      enviando = false;
      toast("No se pudo enviar. Probá de nuevo.");
      render();
    });
  }

  /* ---------- Eventos ---------- */
  app.addEventListener("input", (e) => {
    if (e.target.id === "buscar") { filtro = e.target.value; render(); }
  });
  function clickEmp(e) {
    const b = e.target.closest(".emp");
    if (b) {
      const id = b.dataset.id;
      sel = sel === id ? null : id;
      render();
      return true;
    }
    return false;
  }
  app.addEventListener("click", (e) => {
    if (clickEmp(e)) return;
    if (e.target.id === "soy-inv") { invitado = true; render(); }
    if (e.target.id === "volver-lista") { invitado = false; render(); }
    if (e.target.id === "entrar-inv") {
      const n = document.getElementById("nombre-inv").value.trim();
      if (!n) { toast("Escribí tu nombre 🙂"); return; }
      entrar("inv-" + Math.random().toString(36).slice(2, 8), n);
    }
  });
  barra.addEventListener("click", (e) => {
    if (e.target.id === "soy" && sel) entrar(sel, POR_ID[sel].nombre);
    if (e.target.id === "confirmar") votar();
  });
  chip.addEventListener("click", () => {
    if (!confirm("¿Querés cambiar de usuario?\nVas a volver a elegir tu nombre.")) return;
    desuscribir.forEach((f) => f()); desuscribir = [];
    if (yo) db.set("jugadores/" + yo.key, null);
    yo = null; misVotos = {}; sel = null; filtro = ""; vistaKey = "";
    localStorage.removeItem("cena.yo");
    render();
  });

  /* ---------- Inicio ---------- */
  if (yo) { registrar(); suscribirYo(); }
  render();
})();
