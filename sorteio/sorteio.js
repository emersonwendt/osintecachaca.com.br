/* Inscrição no sorteio: QR code > formulário LGPD > número da sorte */
(function () {
  "use strict";
  var el = OC.el, caixa = document.getElementById("caixa");

  OC.evento().then(function (info) {
    if (!info) return fechado("Nenhum sorteio aberto agora.", "Quando houver sorteio num encontro, o QR code do telão traz você para cá.");
    var guardado = localStorage.getItem("oc_sorteio_" + info.slug);
    if (guardado) return mostrarNumero(info, JSON.parse(guardado));
    if (!info.sorteio_aberto) return fechado("Inscrições encerradas.", "As inscrições do sorteio de " + info.nome + " não estão abertas no momento.");
    formulario(info);
  }, function (e) { fechado("Não foi possível carregar o sorteio.", e.message); });

  function fechado(tit, txt) {
    OC.limpar(caixa).appendChild(el("div", { classe: "cartao" }, [el("h1", { texto: tit }), el("p", { texto: txt })]));
  }

  function cabecalho(info) {
    var f = [el("p", { classe: "kicker", texto: info.nome + (info.data ? " · " + OC.dataBR(info.data) : "") }),
             el("h1", { texto: info.sorteio_titulo || "Sorteio" })];
    if (info.sorteio_premio) f.push(el("p", { classe: "premio" }, [el("b", { texto: "Prêmio: " }), info.sorteio_premio]));
    if (info.patrocinador) f.push(el("p", { classe: "patrocinio" }, [el("span", { texto: "Sorteio com apoio de " + info.patrocinador + "." }), OC.logoApoio(info.patrocinador, "../")]));
    return f;
  }

  function formulario(info) {
    var nome = el("input", { type: "text", id: "nome", name: "nome", autocomplete: "name", maxlength: "120", required: true });
    var email = el("input", { type: "email", id: "email", name: "email", autocomplete: "email", maxlength: "254", required: true });
    var lgpd = el("input", { type: "checkbox", id: "lgpd", required: true });
    var novidades = el("input", { type: "checkbox", id: "novidades" });
    var patro = info.patrocinador && info.patrocinador_compartilha ? el("input", { type: "checkbox", id: "patrocinador" }) : null;
    var mel = el("input", { type: "text", name: "site", tabindex: "-1", autocomplete: "off" });
    var enviar = el("button", { type: "submit", classe: "btn btn--ouro", texto: "Quero meu número da sorte" });

    var form = el("form", { classe: "form cartao", novalidate: true }, cabecalho(info).concat([
      el("p", { texto: "Preencha seus dados para receber um número. O sorteio acontece ao vivo, no telão." }),
      el("label", { for: "nome", texto: "Nome" }), nome,
      el("label", { for: "email", texto: "E-mail" }), email,
      el("div", { classe: "mel", "aria-hidden": "true" }, [mel]),
      el("label", { classe: "marcar" }, [lgpd, el("span", { texto: "Concordo com a coleta do meu nome e e-mail para participar deste sorteio e para contato em caso de premiação, nos termos da Lei Geral de Proteção de Dados (Lei nº 13.709/2018). Os dados não são compartilhados com terceiros sem a minha autorização. No telão aparecem apenas o número da sorte e o primeiro nome. (obrigatório)" })]),
      el("label", { classe: "marcar" }, [novidades, el("span", { texto: "Aceito receber por e-mail novidades do Osint & Cachaça, como encontros, charlas e conteúdos. Posso cancelar quando quiser. Se eu não marcar esta opção, meus dados serão excluídos após o encerramento do sorteio. (opcional)" })]),
      patro ? el("label", { classe: "marcar" }, [patro, el("span", { texto: "Aceito que meu nome e e-mail sejam compartilhados com " + info.patrocinador + ", apoiador deste sorteio, para contato comercial. Marcar ou não esta opção não muda minha chance de ganhar. (opcional)" })]) : null,
      enviar,
      regulamento()
    ]));

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (mel.value) return;
      if (nome.value.trim().length < 2) return OC.aviso("Informe seu nome.", "erro");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.value.trim())) return OC.aviso("Informe um e-mail válido.", "erro");
      if (!lgpd.checked) return OC.aviso("Para participar, marque a concordância com o uso dos dados.", "erro");
      enviar.disabled = true; enviar.textContent = "Enviando…";
      OC.rpc("oc_sorteio_inscrever", {
        p_slug: info.slug, p_nome: nome.value, p_email: email.value, p_consentimento: true,
        p_novidades: novidades.checked, p_patrocinador: !!(patro && patro.checked)
      }).then(function (r) {
        var d = r[0];
        localStorage.setItem("oc_sorteio_" + info.slug, JSON.stringify(d));
        mostrarNumero(info, d);
      }, function (e) {
        OC.aviso(e.message, "erro");
        enviar.disabled = false; enviar.textContent = "Quero meu número da sorte";
      });
    });
    OC.limpar(caixa).appendChild(form);
  }

  function mostrarNumero(info, d) {
    OC.limpar(caixa).appendChild(el("div", {}, cabecalho(info).concat([
      el("div", { classe: "bilhete" }, [
        el("p", { classe: "kicker", texto: d.ja_inscrito ? "Este e-mail já estava inscrito" : "Inscrição confirmada" }),
        el("p", { texto: "Seu número da sorte é" }),
        el("p", { classe: "bilhete__num", texto: String(d.numero) }),
        el("p", { texto: (d.primeiro_nome ? d.primeiro_nome + ", " : "") + "guarde este número e fique de olho no telão. Boa sorte!" })
      ]),
      regulamento()
    ])));
  }

  function regulamento() {
    var itens = [
      "A participação é gratuita, com uma inscrição por e-mail.",
      "O sorteio acontece ao vivo no encontro, entre os inscritos até o encerramento das inscrições.",
      "Quem for sorteado precisa estar presente. Se não estiver, um novo número é sorteado.",
      "O número é escolhido no servidor por um gerador aleatório criptográfico, e cada resultado fica registrado com data e hora.",
      "No telão aparecem apenas o número e o primeiro nome. A lista de inscritos não é publicada.",
      "Os dados de quem não aceitou receber novidades são excluídos depois do sorteio. Pedidos sobre os seus dados podem ser feitos pelos formulários de contato do site do Osint & Cachaça."
    ];
    return el("details", { classe: "regras" }, [el("summary", { texto: "Regras do sorteio e uso dos dados" }),
      el("ol", {}, itens.map(function (t) { return el("li", { texto: t }); }))]);
  }
})();
