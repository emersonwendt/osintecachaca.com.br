/* Telão do sorteio: QR, inscritos, tambor e ganhadores. Moderação por PIN. */
(function () {
  "use strict";
  var el = OC.el, caixa = document.getElementById("caixa");
  var slug, pin, dados = null, girando = false, timer = null;
  var ui = {};

  OC.portaPin(caixa, function (s, p) { slug = s; pin = p; montar(); atualizar(); timer = setInterval(function () { if (!girando) atualizar(); }, 5000); });

  function montar() {
    ui.titulo = el("h1", { texto: "" });
    ui.premio = el("p", { classe: "premio" });
    ui.apoio = el("div", { classe: "telao__apoio" });
    ui.num = el("div", { classe: "tambor__num", texto: "?" });
    ui.nome = el("div", { classe: "tambor__nome", texto: "Boa sorte!" });
    ui.rot = el("div", { classe: "tambor__rot", texto: "Número da sorte" });
    ui.tambor = el("div", { classe: "tambor", "aria-live": "polite" }, [ui.rot, ui.num, ui.nome]);
    ui.total = el("b", { texto: "0" }); ui.disp = el("b", { texto: "0" });
    ui.ganh = el("ol", { classe: "ganhadores" });
    ui.qr = el("div", { classe: "telao__qr" }, [
      el("div", { classe: "telao__marca" }, [el("img", { src: "../../assets/img/logo-nova-selo-160.png", alt: "" }), el("span", { classe: "kicker", texto: "Osint & Cachaça" })]),
      el("img", { src: "../../assets/img/qr-sorteio.png", alt: "QR code para a inscrição no sorteio" }),
      el("p", { texto: "Aponte a câmera e participe" }),
      el("p", { classe: "telao__url", texto: "osintecachaca.com.br/sorteio" }),
      el("div", { classe: "placar" }, [el("div", {}, [ui.total, "inscritos"]), el("div", {}, [ui.disp, "disponíveis"])])
    ]);
    var grade = el("div", { classe: "telao__grade" }, [ui.qr, el("div", {}, [ui.titulo, ui.premio, ui.tambor, ui.apoio, ui.ganh])]);

    ui.btSortear = el("button", { classe: "bt", texto: "Sortear (espaço)", onclick: sortear });
    var controles = el("div", { classe: "controles" }, [
      ui.btSortear,
      el("button", { classe: "bt", texto: "Painel", onclick: function () { ui.painel.classList.toggle("aberto"); } }),
      el("button", { classe: "bt", texto: "Tela cheia", onclick: OC.telaCheia })
    ]);
    ui.painel = painel();
    OC.limpar(caixa).appendChild(grade);
    caixa.appendChild(controles);
    caixa.appendChild(ui.painel);
    document.addEventListener("keydown", function (ev) {
      if (ev.target.closest && ev.target.closest("input, textarea, button")) return;
      if (ev.code === "Space") { ev.preventDefault(); sortear(); }
      if (ev.key === "f" || ev.key === "F") OC.telaCheia();
    });
  }

  function painel() {
    ui.aberto = el("input", { type: "checkbox", id: "aberto" });
    ui.repetir = el("input", { type: "checkbox", id: "repetir" });
    ui.anim = el("input", { type: "checkbox", id: "anim", checked: true });
    ui.inTit = el("input", { type: "text", classe: "campo", id: "tit", maxlength: "120" });
    ui.inPre = el("input", { type: "text", classe: "campo", id: "pre", maxlength: "200" });
    ui.lista = el("ul");
    ui.aberto.addEventListener("change", function () { config({ sorteio_aberto: ui.aberto.checked }); });
    return el("aside", { classe: "painel-lateral", "aria-label": "Controle do sorteio" }, [
      el("div", { classe: "linha" }, [el("h2", { texto: "Controle do sorteio" }), el("button", { classe: "bt", texto: "Fechar", onclick: function () { ui.painel.classList.remove("aberto"); } })]),
      el("label", { classe: "marcar" }, [ui.aberto, el("span", { texto: "Inscrições abertas" })]),
      el("label", { for: "tit", texto: "Título" }), ui.inTit,
      el("label", { for: "pre", texto: "Prêmio" }), ui.inPre,
      el("div", { classe: "linha" }, [el("button", { classe: "bt bt--ouro", texto: "Salvar título e prêmio", onclick: function () { config({ sorteio_titulo: ui.inTit.value, sorteio_premio: ui.inPre.value }); } })]),
      el("label", { classe: "marcar" }, [ui.repetir, el("span", { texto: "Permitir repetir quem já foi sorteado" })]),
      el("label", { classe: "marcar" }, [ui.anim, el("span", { texto: "Mostrar animação" })]),
      el("h2", { texto: "Ganhadores" }),
      el("p", { classe: "obs", texto: "Se a pessoa não estiver presente, marque como ausente e sorteie de novo." }),
      ui.lista,
      el("div", { classe: "linha" }, [
        el("button", { classe: "bt", texto: "Copiar resultados", onclick: copiar }),
        el("button", { classe: "bt bt--perigo", texto: "Sair (esquecer PIN)", onclick: function () { OC.PIN.apagar(slug); location.reload(); } })
      ])
    ]);
  }

  function config(cfg) {
    OC.rpc("oc_configurar", { p_slug: slug, p_pin: pin, p_cfg: cfg }).then(function () { OC.aviso("Salvo.", "ok"); atualizar(); }, function (e) { OC.aviso(e.message, "erro"); });
  }

  function atualizar() {
    return OC.rpc("oc_sorteio_painel", { p_slug: slug, p_pin: pin }).then(function (d) { dados = d; desenhar(); }, function (e) { OC.aviso(e.message, "erro"); });
  }

  function disponiveis() {
    if (!dados) return [];
    if (ui.repetir.checked) return dados.participantes;
    var ja = {}; dados.ganhadores.forEach(function (g) { ja[g.n] = true; });
    return dados.participantes.filter(function (p) { return !ja[p.n]; });
  }

  function desenhar() {
    var ev = dados.evento;
    ui.titulo.textContent = ev.sorteio_titulo || "Sorteio";
    ui.premio.textContent = ev.sorteio_premio ? "Prêmio: " + ev.sorteio_premio : "";
    ui.premio.style.display = ev.sorteio_premio ? "" : "none";
    if (ui.apoio.dataset.nome !== (ev.patrocinador || "")) {
      ui.apoio.dataset.nome = ev.patrocinador || "";
      OC.limpar(ui.apoio);
      if (ev.patrocinador) { ui.apoio.appendChild(el("span", { texto: "Apoio" })); ui.apoio.appendChild(OC.logoApoio(ev.patrocinador, "../../") || el("b", { texto: ev.patrocinador })); }
    }
    ui.qr.style.visibility = ev.sorteio_aberto ? "visible" : "hidden";
    ui.total.textContent = dados.total; ui.disp.textContent = disponiveis().length;
    if (document.activeElement !== ui.inTit) ui.inTit.value = ev.sorteio_titulo || "";
    if (document.activeElement !== ui.inPre) ui.inPre.value = ev.sorteio_premio || "";
    ui.aberto.checked = !!ev.sorteio_aberto;
    OC.limpar(ui.ganh); OC.limpar(ui.lista);
    dados.ganhadores.forEach(function (g, i) {
      ui.ganh.appendChild(el("li", { classe: g.ausente ? "ausente" : "" }, [el("b", { texto: "Nº " + g.n }), g.nome]));
      var bt = el("button", { classe: "bt", texto: g.ausente ? "Presente" : "Ausente", onclick: function () {
        OC.rpc("oc_sorteio_ausente", { p_slug: slug, p_pin: pin, p_id: g.id, p_ausente: !g.ausente }).then(atualizar, function (e) { OC.aviso(e.message, "erro"); });
      } });
      ui.lista.appendChild(el("li", {}, [el("span", { texto: (i + 1) + ". Nº " + g.n + " " + g.nome + (g.ausente ? " (ausente)" : "") }), bt]));
    });
  }

  function sortear() {
    if (girando || !dados) return;
    girando = true; ui.btSortear.disabled = true;
    ui.tambor.classList.remove("ganhou"); ui.rot.textContent = "Sorteando…";
    atualizar().then(function () {
      var pool = disponiveis();
      if (!pool.length) throw new Error("Não há participantes disponíveis.");
      var pedido = OC.rpc("oc_sorteio_sortear", { p_slug: slug, p_pin: pin, p_repetir: ui.repetir.checked });
      if (!ui.anim.checked) return pedido;
      return new Promise(function (ok, falha) {
        var espera = 45, fim = false, resultado = null;
        pedido.then(function (r) { resultado = r; }, function (e) { fim = true; falha(e); });
        (function passo() {
          if (fim) return;
          var p = pool[Math.floor(Math.random() * pool.length)]; // só visual: o ganhador vem do servidor
          ui.num.textContent = p.n; ui.nome.textContent = p.nome;
          espera *= 1.09;
          if (espera > 320 && resultado) { fim = true; ok(resultado); return; }
          setTimeout(passo, Math.min(espera, 320));
        })();
      });
    }).then(function (g) {
      ui.num.textContent = g.n; ui.nome.textContent = g.nome; ui.rot.textContent = "Ganhador";
      ui.tambor.classList.add("ganhou");
      return atualizar();
    }).catch(function (e) { OC.aviso(e.message, "erro"); ui.rot.textContent = "Número da sorte"; })
      .then(function () { girando = false; ui.btSortear.disabled = false; });
  }

  function copiar() {
    if (!dados) return;
    var linhas = dados.ganhadores.map(function (g, i) {
      return (i + 1) + ". Nº " + g.n + " " + g.nome + " · " + new Date(g.em).toLocaleString("pt-BR") + (g.ausente ? " (ausente)" : "");
    });
    var txt = (dados.evento.sorteio_titulo || "Sorteio") + "\n" + linhas.join("\n");
    navigator.clipboard.writeText(txt).then(function () { OC.aviso("Resultados copiados.", "ok"); }, function () { OC.aviso("Não foi possível copiar.", "erro"); });
  }
})();
