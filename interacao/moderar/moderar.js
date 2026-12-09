/* Moderação da interação: enquetes, perguntas do público e o que vai ao telão */
(function () {
  "use strict";
  var el = OC.el, caixa = document.getElementById("caixa");
  var slug, pin, dados = null, ui = {}, editando = null, ultimo = "";

  OC.portaPin(caixa, function (s, p) { slug = s; pin = p; montar(); atualizar(); setInterval(atualizar, 3000); });

  function chamar(fn, args) {
    args.p_slug = slug; args.p_pin = pin;
    return OC.rpc(fn, args).then(function (r) { ultimo = ""; atualizar(); return r; }, function (e) { OC.aviso(e.message, "erro"); throw e; });
  }

  function montar() {
    ui.aberta = el("input", { type: "checkbox" });
    ui.aberta.addEventListener("change", function () { chamar("oc_configurar", { p_cfg: { interacao_aberta: ui.aberta.checked } }); });
    ui.charla = el("input", { type: "text", classe: "campo", maxlength: "200", placeholder: "Título da charla ou do palestrante" });
    ui.links = el("p", { classe: "obs" });

    ui.tipo = el("select", { classe: "campo" }, [el("option", { value: "multipla", texto: "Múltipla escolha" }), el("option", { value: "aberta", texto: "Resposta aberta" })]);
    ui.texto = el("input", { type: "text", classe: "campo", maxlength: "300", placeholder: "Pergunta da enquete" });
    ui.opcoes = el("textarea", { classe: "campo", placeholder: "Uma opção por linha (de 2 a 8)" });
    ui.salvar = el("button", { classe: "bt bt--ouro", texto: "Salvar enquete", onclick: salvarEnquete });
    ui.cancelar = el("button", { classe: "bt", texto: "Cancelar edição", style: "display:none", onclick: limparForm });
    ui.tipo.addEventListener("change", function () { ui.opcoes.style.display = ui.tipo.value === "multipla" ? "" : "none"; });

    ui.enquetes = el("div"); ui.pendentes = el("div"); ui.aprovadas = el("div");

    OC.limpar(caixa).appendChild(el("div", {}, [
      el("div", { classe: "cartao", style: "margin-bottom:22px" }, [
        el("div", { classe: "linha", style: "display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:space-between" }, [
          el("h1", { id: "nome-evento", style: "font-size:1.6rem;margin:0" }),
          el("div", { style: "display:flex;gap:8px;flex-wrap:wrap" }, [
            el("button", { classe: "bt", texto: "Telão: tela de espera (QR)", onclick: function () { chamar("oc_int_tela", { p_tipo: null, p_id: null }); } }),
            el("button", { classe: "bt", texto: "Telão: ranking de perguntas", onclick: function () { chamar("oc_int_tela", { p_tipo: "ranking", p_id: null }); } }),
            el("button", { classe: "bt bt--perigo", texto: "Sair", onclick: function () { OC.PIN.apagar(slug); location.reload(); } })
          ])]),
        el("label", { classe: "marcar" }, [ui.aberta, el("span", { texto: "Interação aberta para o público" })]),
        el("div", { style: "display:flex;gap:8px;margin-top:12px" }, [ui.charla,
          el("button", { classe: "bt bt--ouro", texto: "Salvar", onclick: function () { chamar("oc_configurar", { p_cfg: { charla: ui.charla.value } }).then(function () { OC.aviso("Charla salva.", "ok"); }); } })]),
        ui.links
      ]),
      el("div", { classe: "moderar__grade" }, [
        el("div", { classe: "cartao" }, [
          el("h2", { texto: "Enquetes" }),
          el("p", { classe: "obs", texto: "Cadastre antes da charla. Ao abrir uma enquete, ela vai para o celular do público e para o telão; a que estava aberta é encerrada." }),
          ui.tipo, el("div", { style: "height:8px" }), ui.texto, el("div", { style: "height:8px" }), ui.opcoes,
          el("div", { classe: "linha", style: "display:flex;gap:8px;margin:10px 0 6px" }, [ui.salvar, ui.cancelar]),
          ui.enquetes
        ]),
        el("div", { classe: "cartao" }, [
          el("h2", { texto: "Perguntas do público" }),
          el("p", { classe: "obs", texto: "Nada aparece para o público nem no telão sem aprovação." }),
          el("h3", { texto: "Aguardando aprovação" }), ui.pendentes,
          el("h3", { texto: "Aprovadas (mais votadas primeiro)", style: "margin-top:18px" }), ui.aprovadas
        ])
      ])
    ]));
    var base = location.origin + location.pathname.replace(/moderar\/.*$/, "");
    ui.links.textContent = "Público: " + base + "   ·   Telão: " + base + "telao/?e=" + slug;
  }

  function limparForm() {
    editando = null; ui.texto.value = ""; ui.opcoes.value = ""; ui.tipo.value = "multipla"; ui.opcoes.style.display = "";
    ui.salvar.textContent = "Salvar enquete"; ui.cancelar.style.display = "none";
  }

  function salvarEnquete() {
    var ops = ui.opcoes.value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
    if (ui.texto.value.trim().length < 3) return OC.aviso("Escreva a pergunta.", "erro");
    chamar("oc_int_enquete_salvar", { p_id: editando, p_tipo: ui.tipo.value, p_texto: ui.texto.value, p_opcoes: ui.tipo.value === "multipla" ? ops : [], p_ordem: editando ? null : (dados ? dados.enquetes.length + 1 : 1) })
      .then(function () { OC.aviso("Enquete salva.", "ok"); limparForm(); });
  }

  function atualizar() {
    OC.rpc("oc_int_painel", { p_slug: slug, p_pin: pin }).then(function (d) {
      var k = JSON.stringify(d); if (k === ultimo) return; ultimo = k; dados = d; desenhar();
    }, function (e) { OC.aviso(e.message, "erro"); });
  }

  function naTela(tipo, id) { var t = dados.em_tela; return t && t.tipo === tipo && Number(t.id) === id; }

  function desenhar() {
    var ev = dados.evento;
    document.getElementById("nome-evento").textContent = ev.nome;
    ui.aberta.checked = !!ev.interacao_aberta;
    if (document.activeElement !== ui.charla) ui.charla.value = ev.charla || "";

    OC.limpar(ui.enquetes);
    if (!dados.enquetes.length) ui.enquetes.appendChild(el("p", { classe: "obs", texto: "Nenhuma enquete cadastrada." }));
    dados.enquetes.forEach(function (q) {
      var resumo = el("div", { classe: "mini-barras" });
      if (q.tipo === "multipla") q.opcoes.forEach(function (op, i) { resumo.appendChild(el("div", {}, [el("span", { texto: op }), el("b", { texto: String(q.contagem[i]) })])); });
      var abertas = el("div");
      if (q.tipo === "aberta") (q.abertas || []).forEach(function (r) {
        abertas.appendChild(el("div", { classe: "linha", style: "display:flex;gap:8px;align-items:center;margin:4px 0" }, [
          el("span", { style: "flex:1", texto: r.texto }),
          el("button", { classe: "bt" + (r.aprovada ? " ativo" : ""), texto: r.aprovada ? "No mural" : "Aprovar", onclick: function () { chamar("oc_int_resposta_aprovar", { p_id: r.id, p_aprovada: !r.aprovada }); } })]));
      });
      ui.enquetes.appendChild(el("div", { classe: "item" + (naTela("enquete", q.id) ? " no-telao" : "") }, [
        el("div", { classe: "item__tit", texto: q.texto }),
        el("div", { classe: "item__meta", texto: (q.tipo === "multipla" ? "Múltipla escolha" : "Resposta aberta") + " · " + q.estado + " · " + q.total + " resposta(s)" + (naTela("enquete", q.id) ? " · NO TELÃO" : "") }),
        resumo, abertas,
        el("div", { classe: "acoes-mini" }, [
          q.estado !== "aberta" ? el("button", { classe: "bt bt--ouro", texto: "Abrir", onclick: function () { chamar("oc_int_enquete_estado", { p_id: q.id, p_estado: "aberta" }); } })
                                : el("button", { classe: "bt", texto: "Encerrar", onclick: function () { chamar("oc_int_enquete_estado", { p_id: q.id, p_estado: "encerrada" }); } }),
          el("button", { classe: "bt", texto: "Mostrar no telão", onclick: function () { chamar("oc_int_tela", { p_tipo: "enquete", p_id: q.id }); } }),
          el("button", { classe: "bt", texto: "Editar", onclick: function () {
            editando = q.id; ui.tipo.value = q.tipo; ui.texto.value = q.texto; ui.opcoes.value = (q.opcoes || []).join("\n");
            ui.opcoes.style.display = q.tipo === "multipla" ? "" : "none"; ui.salvar.textContent = "Salvar alterações"; ui.cancelar.style.display = ""; ui.texto.focus();
          } }),
          el("button", { classe: "bt bt--perigo", texto: "Apagar", onclick: function () {
            if (confirmar(this, "Confirmar exclusão")) chamar("oc_int_enquete_apagar", { p_id: q.id });
          } })
        ])
      ]));
    });

    OC.limpar(ui.pendentes); OC.limpar(ui.aprovadas);
    var pend = dados.publico.filter(function (p) { return p.estado === "pendente"; });
    var aprov = dados.publico.filter(function (p) { return p.estado === "aprovada" || p.estado === "respondida"; })
      .sort(function (a, b) { return (a.estado === "respondida") - (b.estado === "respondida") || b.votos - a.votos || a.id - b.id; });
    if (!pend.length) ui.pendentes.appendChild(el("p", { classe: "obs", texto: "Nenhuma pergunta aguardando." }));
    pend.forEach(function (p) { ui.pendentes.appendChild(itemPublico(p, [
      el("button", { classe: "bt bt--ouro", texto: "Aprovar", onclick: function () { chamar("oc_int_publico_estado", { p_id: p.id, p_estado: "aprovada" }); } }),
      el("button", { classe: "bt", texto: "Aprovar e mostrar", onclick: function () { chamar("oc_int_tela", { p_tipo: "publico", p_id: p.id }); } }),
      el("button", { classe: "bt bt--perigo", texto: "Ocultar", onclick: function () { chamar("oc_int_publico_estado", { p_id: p.id, p_estado: "oculta" }); } })
    ])); });
    if (!aprov.length) ui.aprovadas.appendChild(el("p", { classe: "obs", texto: "Nenhuma pergunta aprovada." }));
    aprov.forEach(function (p) { ui.aprovadas.appendChild(itemPublico(p, [
      el("button", { classe: "bt", texto: "Mostrar no telão", onclick: function () { chamar("oc_int_tela", { p_tipo: "publico", p_id: p.id }); } }),
      p.estado === "respondida" ? el("button", { classe: "bt", texto: "Reabrir", onclick: function () { chamar("oc_int_publico_estado", { p_id: p.id, p_estado: "aprovada" }); } })
                                : el("button", { classe: "bt", texto: "Respondida", onclick: function () { chamar("oc_int_publico_estado", { p_id: p.id, p_estado: "respondida" }); } }),
      el("button", { classe: "bt bt--perigo", texto: "Ocultar", onclick: function () { chamar("oc_int_publico_estado", { p_id: p.id, p_estado: "oculta" }); } })
    ])); });
  }

  function itemPublico(p, botoes) {
    return el("div", { classe: "item" + (naTela("publico", p.id) ? " no-telao" : "") }, [
      el("div", { classe: "item__tit", texto: p.texto }),
      el("div", { classe: "item__meta", texto: (p.autor || "Anônimo") + " · " + p.votos + " voto(s)" + (p.estado === "respondida" ? " · respondida" : "") + (naTela("publico", p.id) ? " · NO TELÃO" : "") }),
      el("div", { classe: "acoes-mini" }, botoes)]);
  }

  // Segundo clique confirma (evita caixas de diálogo do navegador).
  function confirmar(bt, texto) {
    if (bt.dataset.conf) return true;
    bt.dataset.conf = "1"; var orig = bt.textContent; bt.textContent = texto;
    setTimeout(function () { delete bt.dataset.conf; bt.textContent = orig; }, 3000);
    return false;
  }
})();
