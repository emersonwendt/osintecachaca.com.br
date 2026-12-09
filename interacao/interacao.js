/* Interação do público: enquete da vez, perguntas ao palestrante e votos */
(function () {
  "use strict";
  var el = OC.el, caixa = document.getElementById("caixa");
  var dev = OC.dispositivo(), slug = null, ultimo = "", ui = {};

  OC.evento().then(function (info) {
    if (!info) return OC.limpar(caixa).appendChild(el("div", { classe: "cartao" }, [el("h1", { texto: "Nenhuma interação aberta agora." }), el("p", { texto: "Durante as charlas, o QR code do telão traz você para cá." })]));
    slug = info.slug;
    montar();
    atualizar();
    setInterval(atualizar, 4000);
  }, function (e) { OC.limpar(caixa).appendChild(el("p", { classe: "vazio", texto: e.message })); });

  function montar() {
    ui.kicker = el("p", { classe: "kicker" });
    ui.charla = el("h1");
    ui.enquete = el("section", { classe: "secao-vivo" });
    ui.texto = el("textarea", { id: "pergunta", maxlength: "280", required: true, placeholder: "Escreva sua pergunta para quem está falando" });
    ui.autor = el("input", { type: "text", id: "autor", maxlength: "60", autocomplete: "given-name", placeholder: "Opcional" });
    ui.enviar = el("button", { type: "submit", classe: "btn btn--ouro", texto: "Enviar pergunta" });
    ui.pend = el("p", { classe: "obs" });
    var form = el("form", { classe: "form cartao" }, [
      el("h2", { texto: "Pergunte ao palestrante" }),
      el("label", { for: "pergunta", texto: "Sua pergunta" }), ui.texto,
      el("label", { for: "autor", texto: "Seu nome (opcional)" }), ui.autor,
      ui.enviar, ui.pend
    ]);
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var t = ui.texto.value.trim();
      if (t.length < 3) return OC.aviso("Escreva a pergunta.", "erro");
      ui.enviar.disabled = true;
      OC.rpc("oc_int_perguntar", { p_slug: slug, p_dispositivo: dev, p_texto: t, p_autor: ui.autor.value }).then(function () {
        ui.texto.value = ""; OC.aviso("Pergunta enviada. Ela aparece aqui depois da moderação.", "ok"); ultimo = ""; atualizar();
      }, function (e) { OC.aviso(e.message, "erro"); }).then(function () { ui.enviar.disabled = false; });
    });
    ui.lista = el("ul", { classe: "lista-perguntas" });
    ui.fechada = el("div", { classe: "cartao", style: "display:none" }, [el("h2", { texto: "A interação está fechada agora." }), el("p", { texto: "Ela abre durante as charlas. Esta página se atualiza sozinha." })]);
    OC.limpar(caixa).appendChild(el("div", {}, [ui.kicker, ui.charla, ui.fechada, ui.enquete,
      el("section", { classe: "secao-vivo", id: "perguntas" }, [form,
        el("h2", { texto: "Perguntas da plateia", style: "margin-top:28px" }),
        el("p", { classe: "obs", texto: "Vote nas perguntas que você também quer ver respondidas. As mais votadas sobem." }),
        ui.lista])]));
  }

  function atualizar() {
    OC.rpc("oc_int_estado", { p_slug: slug, p_dispositivo: dev }).then(function (d) {
      var chave = JSON.stringify(d);
      if (chave === ultimo) return;
      ultimo = chave;
      desenhar(d);
    }, function () {});
  }

  function desenhar(d) {
    ui.kicker.textContent = d.nome;
    ui.charla.textContent = d.charla || "Perguntas e enquetes";
    ui.fechada.style.display = d.aberta ? "none" : "";
    document.getElementById("perguntas").style.display = d.aberta ? "" : "none";
    ui.pend.textContent = d.minhas_pendentes ? "Você tem " + d.minhas_pendentes + " pergunta(s) aguardando a moderação." : "";

    OC.limpar(ui.enquete);
    var q = d.aberta && d.enquete;
    if (q) {
      var c = el("div", { classe: "cartao" }, [el("p", { classe: "kicker", texto: "Enquete" }), el("h2", { texto: q.texto })]);
      if (q.respondida) c.appendChild(el("p", { texto: "Resposta registrada. Obrigado! Veja o resultado no telão." }));
      else if (q.tipo === "multipla") q.opcoes.forEach(function (op, i) {
        c.appendChild(el("button", { type: "button", classe: "enquete-op", texto: op, onclick: function () { responder(q.id, i, null); } }));
      });
      else {
        var ta = el("textarea", { classe: "campo", maxlength: "200", placeholder: "Sua resposta (até 200 caracteres)" });
        c.appendChild(ta);
        c.appendChild(el("button", { type: "button", classe: "btn btn--ouro", style: "margin-top:12px", texto: "Responder", onclick: function () {
          if (ta.value.trim()) responder(q.id, null, ta.value);
        } }));
      }
      ui.enquete.appendChild(c);
    }

    OC.limpar(ui.lista);
    if (!d.perguntas.length) ui.lista.appendChild(el("li", {}, [el("span", { classe: "txt", texto: "Ainda não há perguntas aprovadas." })]));
    d.perguntas.forEach(function (p) {
      var respondida = p.estado === "respondida";
      var voto = el("button", { type: "button", classe: "voto" + (p.votei ? " feito" : ""), disabled: respondida, "aria-pressed": p.votei ? "true" : "false",
        "aria-label": (p.votei ? "Retirar voto" : "Votar") + " nesta pergunta", onclick: function () {
          OC.rpc("oc_int_votar", { p_slug: slug, p_id: p.id, p_dispositivo: dev }).then(function () { ultimo = ""; atualizar(); }, function (e) { OC.aviso(e.message, "erro"); });
        } }, [el("span", { texto: "▲" }), el("span", { texto: String(p.votos) })]);
      ui.lista.appendChild(el("li", {}, [voto, el("div", { classe: "txt" }, [
        el("span", { texto: p.texto }), respondida ? el("span", { classe: "selo selo--ok", texto: "respondida" }) : null,
        p.autor ? el("span", { classe: "autor", texto: p.autor }) : null])]));
    });
  }

  function responder(id, opcao, texto) {
    OC.rpc("oc_int_responder", { p_slug: slug, p_pergunta: id, p_dispositivo: dev, p_opcao: opcao, p_texto: texto }).then(function () {
      OC.aviso("Resposta registrada.", "ok"); ultimo = ""; atualizar();
    }, function (e) { OC.aviso(e.message, "erro"); });
  }
})();
