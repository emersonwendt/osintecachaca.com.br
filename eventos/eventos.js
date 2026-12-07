// Agenda de eventos: lê eventos.json, filtra por região e busca, e envia sugestões pelo FormSubmit.
const FORM_DESTINO = "c9de17376398da4020c1bc30fc92c231";
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MESES_LONGOS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

let EVENTOS = [];
let regiao = "";
const CHAMADAS = [["papers", "Call for papers"], ["voluntarios", "Voluntários"], ["patrocinio", "Patrocínio"]];
const br = s => s.split("-").reverse().join("/");
// "aberta" com prazo vencido vira "fechada" sozinha, sem esperar a próxima atualização da agenda.
function estado(c) {
  if (!c || !c.status) return null;
  if (c.status === "aberta" && c.ate && dt(c.ate) < hoje) return "fechada";
  return c.status;
}
const temAberta = ev => CHAMADAS.some(([k]) => estado((ev.chamadas || {})[k]) === "aberta");

const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
const dt = s => { const [a, m, d] = s.split("-").map(Number); return new Date(a, m - 1, d); };

function faixa(ev) {
  const i = dt(ev.inicio), f = ev.fim ? dt(ev.fim) : i;
  if (+i === +f) return { dia: String(i.getDate()), mes: MESES[i.getMonth()] + " " + i.getFullYear() };
  if (i.getMonth() === f.getMonth()) return { dia: i.getDate() + "–" + f.getDate(), mes: MESES[i.getMonth()] + " " + i.getFullYear() };
  return { dia: i.getDate() + "/" + (i.getMonth() + 1) + "–" + f.getDate() + "/" + (f.getMonth() + 1), mes: String(i.getFullYear()) };
}

function cartao(ev, compacto) {
  const c = el("article", "ev" + (ev.oc ? " ev--oc" : "") + (ev.parceiro ? " ev--parceiro" : ""));
  if (!compacto) {
    const f = faixa(ev);
    const d = el("div", "ev__data", f.dia);
    d.appendChild(el("small", null, f.mes));
    c.appendChild(d);
  }
  const corpo = el("div");
  corpo.appendChild(el("h3", "ev__nome", ev.nome));
  corpo.appendChild(el("p", "ev__meta", [ev.cidade, ev.pais].filter(Boolean).join(", ") + (ev.formato && ev.formato !== "presencial" ? " · " + ev.formato : "")));
  const tags = el("div", "ev__tags");
  [ev.parceiro ? "Parceiro do Osint & Cachaça" : "", ev.regiao, ev.tema, ev.oc ? (ev.oc === "village" ? "Digital Investigation Village" : "Osint & Cachaça") : ""].filter(Boolean)
    .forEach(t => tags.appendChild(el("span", "tag", t)));
  corpo.appendChild(tags);
  const ch = ev.chamadas || {}, linha = el("div", "ev__chamadas");
  CHAMADAS.forEach(([k, rot]) => {
    const st = estado(ch[k]);
    if (!st) return;
    const txt = rot + (st === "aberta" ? (ch[k].ate ? " · aberta até " + br(ch[k].ate).slice(0, 5) : " · aberta") : " · encerrada");
    const b = el(ch[k].url && st === "aberta" ? "a" : "span", "chamada chamada--" + st, txt);
    if (b.tagName === "A") { b.href = ch[k].url; b.target = "_blank"; b.rel = "noopener"; }
    linha.appendChild(b);
  });
  if (linha.children.length) corpo.appendChild(linha);
  c.appendChild(corpo);
  if (ev.url) {
    const a = el("a", "ev__link", "Site oficial");
    a.href = ev.url; a.target = "_blank"; a.rel = "noopener";
    c.appendChild(a);
  }
  return c;
}

function render() {
  const q = norm(document.getElementById("busca").value);
  const soOc = document.getElementById("so-oc").checked;
  const soCall = document.getElementById("so-call").checked;
  const passa = ev => (!regiao || ev.regiao === regiao) && (!soOc || ev.oc) && (!soCall || temAberta(ev)) &&
    (!q || norm([ev.nome, ev.cidade, ev.pais, ev.tema].join(" ")).includes(q));

  const datados = EVENTOS.filter(ev => ev.inicio && dt(ev.fim || ev.inicio) >= hoje && passa(ev))
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
  const semData = EVENTOS.filter(ev => !ev.inicio && passa(ev)).sort((a, b) => a.nome.localeCompare(b.nome));

  const lista = document.getElementById("lista");
  lista.replaceChildren();
  let mesAtual = "";
  datados.forEach(ev => {
    const i = dt(ev.inicio), m = MESES_LONGOS[i.getMonth()] + " de " + i.getFullYear();
    if (m !== mesAtual) { lista.appendChild(el("h3", "ev-mes", m)); mesAtual = m; }
    lista.appendChild(cartao(ev));
  });
  if (!datados.length) lista.appendChild(el("p", "ev-vazio", "Nenhum evento com data para esse filtro."));

  const l2 = document.getElementById("lista-confirmar");
  l2.replaceChildren();
  semData.forEach(ev => l2.appendChild(cartao(ev, true)));
  if (!semData.length) l2.appendChild(el("p", "ev-vazio", "Nada por aqui para esse filtro."));

  document.getElementById("total").textContent =
    datados.length + (datados.length === 1 ? " evento com data" : " eventos com data") +
    " · " + semData.length + " a confirmar";
}

document.querySelectorAll("#filtro-regiao .chip").forEach(b => b.addEventListener("click", () => {
  document.querySelectorAll("#filtro-regiao .chip").forEach(x => x.classList.toggle("ativo", x === b));
  regiao = b.dataset.regiao; render();
}));
document.getElementById("busca").addEventListener("input", render);
document.getElementById("so-oc").addEventListener("change", render);
document.getElementById("so-call").addEventListener("change", render);

fetch("eventos.json?v=" + Date.now()).then(r => r.json()).then(d => {
  EVENTOS = d.eventos || [];
  if (d.atualizado_em) document.getElementById("atualizado").textContent = "Agenda conferida nos sites oficiais em " + br(d.atualizado_em) + ".";
  render();
  convite();
})
  .catch(() => { document.getElementById("total").textContent = "Não foi possível carregar a agenda agora."; });

// Formulário de sugestão (mesmo padrão dos formulários do site)
const f = document.getElementById("form-evento");
f.addEventListener("submit", async ev => {
  ev.preventDefault();
  const msg = f.querySelector(".form__msg"), btn = f.querySelector("button[type=submit]");
  msg.className = "form__msg";
  if (!f.checkValidity()) { msg.textContent = "Confira os campos obrigatórios (*) e o aceite."; msg.classList.add("erro"); f.querySelector(":invalid").focus(); return; }
  if (f.querySelector("[name=_honey]").value) return;
  const dados = {};
  new FormData(f).forEach((v, k) => { if (k !== "_honey") dados[k] = v; });
  Object.assign(dados, { _subject: f.dataset.assunto, _template: "table", _captcha: "false", Origem: "Site osintecachaca.com.br/eventos" });
  btn.disabled = true; msg.textContent = "Enviando…";
  try {
    const r = await fetch("https://formsubmit.co/ajax/" + FORM_DESTINO, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(dados) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || String(j.success) === "false") throw new Error(j.message || r.status);
    f.reset(); msg.textContent = "Recebido! A curadoria confere e inclui na próxima atualização da agenda."; msg.classList.add("ok");
  } catch (e) {
    msg.textContent = "Não foi possível enviar agora. Tente de novo em instantes ou chame no Instagram @osintecachaca."; msg.classList.add("erro");
  } finally { btn.disabled = false; }
});

document.getElementById("ano").textContent = new Date().getFullYear();

// Pop-up do evento parceiro (DICB) com chamadas abertas: uma vez por sessão do navegador.
function convite() {
  const ev = EVENTOS.find(e => e.parceiro && temAberta(e));
  const dlg = document.getElementById("convite");
  if (!ev || !dlg || !dlg.showModal || sessionStorage.getItem("convite-visto") === ev.nome) return;
  document.getElementById("convite-nome").textContent = ev.nome;
  const f = faixa(ev);
  document.getElementById("convite-quando").textContent = f.dia + " " + f.mes + " · " + [ev.cidade, ev.pais].filter(Boolean).join(", ");
  const lista = document.getElementById("convite-chamadas");
  lista.replaceChildren();
  CHAMADAS.forEach(([k, rot]) => {
    const c = (ev.chamadas || {})[k];
    if (estado(c) !== "aberta") return;
    const a = el("a", "btn btn--caramelo convite__btn", rot + (c.ate ? " · até " + br(c.ate).slice(0, 5) : ""));
    a.href = c.url || ev.url; a.target = "_blank"; a.rel = "noopener";
    a.addEventListener("click", () => { if (window.goatcounter && goatcounter.count) goatcounter.count({ path: "convite-dicb-" + k, event: true }); });
    lista.appendChild(a);
  });
  const site = document.getElementById("convite-site");
  site.href = ev.url;
  const fechar = () => { sessionStorage.setItem("convite-visto", ev.nome); dlg.close(); };
  dlg.querySelectorAll("[data-fechar]").forEach(b => b.addEventListener("click", fechar));
  dlg.addEventListener("cancel", () => sessionStorage.setItem("convite-visto", ev.nome));
  dlg.addEventListener("click", e => { if (e.target === dlg) fechar(); });
  setTimeout(() => dlg.showModal(), 900);
}
