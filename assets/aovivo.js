/* Osint & Cachaça · funções comuns do sorteio e da interação ao vivo.
   O navegador só chama funções do banco (RPC). Todo dado vindo do banco entra
   na página por textContent, nunca por innerHTML. */
(function () {
  "use strict";

  var CFG = {
    url: "https://cprpzmdwjvpmrbjyezra.supabase.co",
    key: "sb_publishable_ZaJR8ZWIeuM_sm4wrlGr_Q_QlHwpNID"
  };

  function rpc(fn, args) {
    return fetch(CFG.url + "/rest/v1/rpc/" + fn, {
      method: "POST",
      headers: { "apikey": CFG.key, "Content-Type": "application/json" },
      body: JSON.stringify(args || {})
    }).then(function (r) {
      return r.text().then(function (t) {
        var d = t ? JSON.parse(t) : null;
        if (!r.ok) {
          var msg = (d && d.message) || "Não foi possível falar com o servidor.";
          throw new Error(msg);
        }
        return d;
      });
    }, function () {
      throw new Error("Sem conexão. Confira a internet e tente de novo.");
    });
  }

  function slugDaUrl() {
    var p = new URLSearchParams(location.search).get("e");
    return p && /^[a-z0-9-]{3,40}$/.test(p) ? p : null;
  }

  // Encontro da URL (?e=slug) ou, sem parâmetro, o encontro com sorteio ou interação aberta.
  function evento() {
    return rpc("oc_evento_info", { p_slug: slugDaUrl() });
  }

  // Identificador aleatório deste aparelho (não é dado pessoal): evita voto duplicado.
  function dispositivo() {
    var k = "oc_dispositivo", v = localStorage.getItem(k);
    if (!v) {
      v = (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, function (c) {
        return (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16);
      }));
      localStorage.setItem(k, v);
    }
    return v;
  }

  function el(tag, attrs, filhos) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (a) {
      if (a === "texto") n.textContent = attrs[a];
      else if (a === "classe") n.className = attrs[a];
      else if (a.slice(0, 2) === "on") n.addEventListener(a.slice(2), attrs[a]);
      else if (attrs[a] !== null && attrs[a] !== undefined && attrs[a] !== false) n.setAttribute(a, attrs[a] === true ? "" : attrs[a]);
    });
    (filhos || []).forEach(function (f) { if (f) n.appendChild(typeof f === "string" ? document.createTextNode(f) : f); });
    return n;
  }

  function limpar(n) { while (n.firstChild) n.removeChild(n.firstChild); return n; }

  function aviso(msg, tipo) {
    var c = document.getElementById("avisos");
    if (!c) { c = el("div", { id: "avisos", classe: "avisos", "aria-live": "polite" }); document.body.appendChild(c); }
    var a = el("div", { classe: "aviso" + (tipo ? " aviso--" + tipo : ""), texto: msg });
    c.appendChild(a);
    setTimeout(function () { a.remove(); }, 4500);
  }

  function dataBR(iso) {
    if (!iso) return "";
    var p = String(iso).slice(0, 10).split("-");
    return p[2] + "/" + p[1] + "/" + p[0];
  }

  // PIN da moderação: fica só neste navegador, por encontro.
  var PIN = {
    ler: function (slug) { return localStorage.getItem("oc_pin_" + slug); },
    gravar: function (slug, pin) { localStorage.setItem("oc_pin_" + slug, pin); },
    apagar: function (slug) { localStorage.removeItem("oc_pin_" + slug); }
  };

  /* Tela de acesso com PIN. Se o encontro ainda não tem PIN, permite defini-lo.
     Chama aoEntrar(slug, pin, info) quando o PIN confere. */
  function portaPin(caixa, aoEntrar) {
    evento().then(function (info) {
      if (!info) { limpar(caixa).appendChild(el("p", { classe: "vazio", texto: "Nenhum encontro com sorteio ou interação aberta. Use o link com ?e= e o código do encontro." })); return; }
      var slug = info.slug, salvo = PIN.ler(slug);
      if (salvo) {
        rpc("oc_entrar", { p_slug: slug, p_pin: salvo }).then(function () { aoEntrar(slug, salvo, info); },
          function () { PIN.apagar(slug); desenhar(); });
      } else desenhar();

      function desenhar() {
        var definir = !info.pin_definido;
        var inp = el("input", { type: "password", id: "pin", autocomplete: "off", minlength: "6", required: true });
        var inp2 = definir ? el("input", { type: "password", id: "pin2", autocomplete: "off", minlength: "6", required: true }) : null;
        var form = el("form", { classe: "porta" }, [
          el("p", { classe: "kicker", texto: info.nome }),
          el("h1", { texto: definir ? "Defina o PIN da moderação" : "Acesso da moderação" }),
          definir ? el("p", { texto: "Primeiro acesso a este encontro. Escolha um PIN de pelo menos 6 caracteres. Ele vale para o telão e para a moderação; passe só a quem vai moderar." }) : null,
          el("label", { for: "pin", texto: "PIN" }), inp,
          definir ? el("label", { for: "pin2", texto: "Repita o PIN" }) : null, inp2,
          el("button", { classe: "btn btn--ouro", type: "submit", texto: definir ? "Definir e entrar" : "Entrar" })
        ]);
        form.addEventListener("submit", function (ev) {
          ev.preventDefault();
          var pin = inp.value.trim();
          if (definir && pin !== inp2.value.trim()) { aviso("Os dois PINs não conferem.", "erro"); return; }
          var passo = definir ? rpc("oc_definir_pin", { p_slug: slug, p_pin: pin }) : Promise.resolve();
          passo.then(function () { return rpc("oc_entrar", { p_slug: slug, p_pin: pin }); })
            .then(function () { PIN.gravar(slug, pin); aoEntrar(slug, pin, info); }, function (e) { aviso(e.message, "erro"); });
        });
        limpar(caixa).appendChild(form);
        inp.focus();
      }
    }, function (e) { limpar(caixa).appendChild(el("p", { classe: "vazio", texto: e.message })); });
  }

  // Logos de apoiadores (arquivo em assets/img/apoio/). A chave é o nome gravado em oc.eventos.patrocinador.
  var LOGOS = { "WB Educação": "wb-educacao.png" };
  function logoApoio(nome, raiz) {
    var arq = LOGOS[nome];
    if (!arq) return null;
    return el("span", { classe: "apoio-logo" }, [el("img", { src: (raiz || "../") + "assets/img/apoio/" + arq, alt: nome })]);
  }

  function telaCheia() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(function () {});
  }

  window.OC = { rpc: rpc, evento: evento, slugDaUrl: slugDaUrl, dispositivo: dispositivo, el: el, limpar: limpar,
    aviso: aviso, dataBR: dataBR, PIN: PIN, portaPin: portaPin, telaCheia: telaCheia, logoApoio: logoApoio };
})();
