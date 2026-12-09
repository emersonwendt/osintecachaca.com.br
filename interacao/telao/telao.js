/* Telão da interação: mostra o que a moderação escolher (espera com QR, enquete, pergunta ou ranking) */
(function () {
  "use strict";
  var el = OC.el, caixa = document.getElementById("caixa");
  var slug, pin, ultimo = "", palco;

  OC.portaPin(caixa, function (s, p) {
    slug = s; pin = p;
    palco = el("div");
    OC.limpar(caixa).appendChild(palco);
    caixa.appendChild(el("div", { classe: "controles" }, [
      el("button", { classe: "bt", texto: "Tela cheia", onclick: OC.telaCheia }),
      el("button", { classe: "bt", texto: "Sair", onclick: function () { OC.PIN.apagar(slug); location.reload(); } })
    ]));
    document.addEventListener("keydown", function (ev) { if (ev.key === "f" || ev.key === "F") OC.telaCheia(); });
    atualizar(); setInterval(atualizar, 2500);
  });

  function atualizar() {
    OC.rpc("oc_int_telao", { p_slug: slug, p_pin: pin }).then(function (d) {
      var k = JSON.stringify(d); if (k === ultimo) return;
      var mesmaTela = ultimo && JSON.parse(ultimo).tela && d.tela && JSON.parse(ultimo).tela.tipo === d.tela.tipo && JSON.parse(ultimo).tela.id === d.tela.id;
      ultimo = k; desenhar(d, mesmaTela);
    }, function () {});
  }

  function qr(pequeno) {
    return el("div", { classe: "telao__qr" }, [
      el("div", { classe: "telao__marca" }, [el("img", { src: "../../assets/img/logo-nova-selo-160.png", alt: "" }), el("span", { classe: "kicker", texto: "Osint & Cachaça" })]),
      el("img", { src: "../../assets/img/qr-interacao.png", alt: "QR code da interação", style: pequeno ? "max-width:240px" : "" }),
      el("p", { texto: "Pergunte e vote pelo celular" }),
      el("p", { classe: "telao__url", texto: "osintecachaca.com.br/interacao" })
    ]);
  }

  function desenhar(d, mesmaTela) {
    var t = d.tela, ev = d.evento || {};
    // Enquete de múltipla escolha que só mudou a contagem: anima as barras sem redesenhar.
    if (mesmaTela && t.tipo === "enquete" && t.pergunta_tipo === "multipla" && palco.querySelector(".barras")) return barras(t, true);
    var lado;
    if (!t) {
      lado = el("div", {}, [el("p", { classe: "kicker", texto: ev.nome || "" }), el("h1", { texto: ev.charla || "Perguntas e enquetes" }),
        el("p", { style: "font-size:1.5em", texto: "Leia o QR code para responder às enquetes e mandar perguntas. As mais votadas sobem." })]);
    } else if (t.tipo === "enquete") {
      lado = el("div", {}, [el("p", { classe: "kicker kicker-enquete", texto: "Enquete · " + t.total + " resposta(s)" + (t.estado === "encerrada" ? " · encerrada" : "") }), el("h1", { texto: t.texto })]);
      if (t.pergunta_tipo === "multipla") { lado.appendChild(el("div", { classe: "barras" })); }
      else {
        var mural = el("div", { classe: "mural" });
        (t.abertas || []).forEach(function (txt) { mural.appendChild(el("span", { texto: txt })); });
        if (!(t.abertas || []).length) mural.appendChild(el("p", { texto: "As respostas aparecem aqui depois da moderação." }));
        lado.appendChild(mural);
      }
    } else if (t.tipo === "publico") {
      lado = el("div", {}, [el("p", { classe: "kicker", texto: "Pergunta da plateia · " + t.votos + " voto(s)" }),
        el("p", { classe: "pergunta-grande", texto: t.texto }),
        t.autor ? el("p", { classe: "pergunta-autor", texto: t.autor }) : null]);
    } else if (t.tipo === "ranking") {
      var ol = el("ol", { classe: "ranking" });
      (t.itens || []).forEach(function (i) { ol.appendChild(el("li", {}, [el("span", { texto: i.texto + (i.autor ? " (" + i.autor + ")" : "") }), el("span", { classe: "v", texto: "▲ " + i.votos })])); });
      if (!(t.itens || []).length) ol.appendChild(el("li", {}, [el("span", { texto: "Ainda não há perguntas aprovadas." })]));
      lado = el("div", {}, [el("p", { classe: "kicker", texto: "Perguntas mais votadas" }), el("h1", { texto: ev.charla || "Perguntas da plateia" }), ol]);
    }
    OC.limpar(palco).appendChild(el("div", { classe: "telao__grade" }, [qr(!!t), lado]));
    if (t && t.tipo === "enquete" && t.pergunta_tipo === "multipla") barras(t, false);
  }

  function barras(t, soNumeros) {
    var caixaB = palco.querySelector(".barras"), total = t.total || 0;
    var k = palco.querySelector(".kicker-enquete"); if (k) k.textContent = "Enquete · " + total + " resposta(s)" + (t.estado === "encerrada" ? " · encerrada" : "");
    if (!soNumeros) {
      OC.limpar(caixaB);
      t.opcoes.forEach(function (op) {
        caixaB.appendChild(el("div", { classe: "barra" }, [
          el("div", { classe: "barra__rot" }, [el("span", { texto: op }), el("span", { classe: "pct" })]),
          el("div", { classe: "barra__trilho" }, [el("div", { classe: "barra__cheia" })])]));
      });
    }
    var linhas = caixaB.querySelectorAll(".barra");
    requestAnimationFrame(function () {
      t.contagem.forEach(function (c, i) {
        var pct = total ? Math.round(c * 100 / total) : 0;
        if (!linhas[i]) return;
        linhas[i].querySelector(".pct").textContent = pct + "% (" + c + ")";
        linhas[i].querySelector(".barra__cheia").style.width = pct + "%";
      });
    });
  }
})();
