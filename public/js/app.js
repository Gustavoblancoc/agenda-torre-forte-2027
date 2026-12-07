// Tela da agenda: calendário, painel do dia, áreas e entrada da equipe.
// Tudo o que vem de fora (banco ou digitação) entra na página só como texto escapado.
import * as api from './api.js';
import {
  ANO, MESES, DIAS_SEMANA, FERIADOS, TIPO_FERIADO, LOCAL_A_DEFINIR,
  chaveDia, dataValida, horarioValido, texto, escapar, corSegura, corDoTexto,
  ordenarEventos, gradeDoMes, linkDoMapa, linkGoogleAgenda, linkOutlook,
  arquivoIcs, nomeArquivoIcs, mensagemErro,
} from './nucleo.js';

const $ = (id) => document.getElementById(id);
const CHAVE_SENHA = 'agenda2027-senha';
const ATUALIZAR_A_CADA = 60000;

// Se outro site tentar abrir a agenda escondida dentro dele (clickjacking), ela não funciona.
if (window.top !== window.self) {
  document.body.textContent = 'Abra a agenda direto pelo endereço oficial.';
  throw new Error('agenda aberta dentro de outro site');
}

const guardar = {
  ler(k, s = localStorage) { try { return s.getItem(k); } catch { return null; } },
  gravar(k, v, s = localStorage) { try { s.setItem(k, v); } catch { /* modo privado */ } },
  apagar(k, s = localStorage) { try { s.removeItem(k); } catch { /* modo privado */ } },
};

const ehApple = (() => {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  if (/Android/i.test(ua)) return false;
  return /Macintosh|Mac OS X/i.test(ua);
})();

const hoje = new Date();
const chaveHoje = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;

const estado = {
  modoEdicao: location.pathname.replace(/\/+$/, '') === '/editar',
  senha: null,
  mes: hoje.getFullYear() === ANO ? hoje.getMonth() : 0,
  areas: [],
  eventos: [],
  escondidas: new Set(),
  painel: null,        // 'dia' | 'areas' | null
  dia: null,
  editando: null,
  carregado: false,
  ultimoFoco: null,
};
const confirmando = new Map();
const podeEditar = () => estado.modoEdicao && !!estado.senha;
const areaDe = (id) => estado.areas.find((a) => a.id === id) || { id, nome: 'Sem área', cor: '#6B7280' };

// Aplica as cores das áreas pelo JavaScript (a política de segurança proíbe estilos escritos no HTML)
function pintar(raiz) {
  raiz.querySelectorAll('[data-cor]').forEach((el) => {
    const cor = corSegura(el.dataset.cor);
    el.style.backgroundColor = cor;
    if (el.hasAttribute('data-texto')) el.style.color = corDoTexto(cor);
  });
}

function status(msg, aviso = false) {
  $('status').textContent = msg;
  $('status').classList.toggle('warn', aviso);
}
const statusNormal = () => status(`${estado.eventos.length} evento(s) no ano · atualizado às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`);

// ---------------------------------------------------------------- desenho
function desenharModo() {
  $('modeTag').textContent = podeEditar() ? 'Modo edição' : 'Somente visualização';
  $('modeTag').className = 'modeTag ' + (podeEditar() ? 'edit' : 'view');
  $('sair').hidden = !podeEditar();
  $('hint').textContent = (podeEditar()
    ? 'Toque em um dia para ver os eventos e adicionar um novo.'
    : 'Toque em um dia para ver os eventos e salvar no seu calendário.')
    + ' Toque numa área da legenda para mostrar ou esconder os eventos dela. Feriados nacionais aparecem em vermelho; pontos facultativos e datas religiosas, em dourado.';
}

function eventosDoDia(dia, todos = false) {
  return ordenarEventos(estado.eventos.filter((e) => e.data === dia && (todos || !estado.escondidas.has(e.area))));
}

function desenharMeses() {
  const contagem = Array(12).fill(0);
  estado.eventos.forEach((e) => { if (!estado.escondidas.has(e.area)) contagem[Number(e.data.slice(5, 7)) - 1]++; });
  $('months').innerHTML = MESES.map((m, i) =>
    `<button type="button" data-m="${i}" aria-current="${i === estado.mes}" aria-label="${m}${contagem[i] ? `, ${contagem[i]} evento(s)` : ''}">${m.slice(0, 3)}${contagem[i] ? `<span class="n" aria-hidden="true">${contagem[i]}</span>` : ''}</button>`).join('');
}

function desenharLegenda() {
  $('legend').innerHTML = estado.areas.map((a) =>
    `<button type="button" class="chip" data-area="${escapar(a.id)}" aria-pressed="${!estado.escondidas.has(a.id)}"><span class="sw" data-cor="${a.cor}"></span>${escapar(a.nome)}</button>`).join('')
    + (podeEditar() ? '<button type="button" class="chip add" id="gerenciarAreas">+ Áreas</button>' : '');
  pintar($('legend'));
}

function desenharGrade() {
  $('monthName').textContent = MESES[estado.mes];
  $('prev').disabled = estado.mes === 0;
  $('next').disabled = estado.mes === 11;
  $('grid').innerHTML = gradeDoMes(estado.mes).map((d) => {
    if (!d) return '<div class="cell out" aria-hidden="true"></div>';
    const k = chaveDia(estado.mes, d);
    const evs = eventosDoDia(k);
    const f = FERIADOS[k];
    return `<button type="button" class="cell${k === chaveHoje ? ' today' : ''}${f ? ` isHol ${f.tipo}` : ''}" data-dia="${k}" aria-label="${d} de ${MESES[estado.mes]}${f ? `, ${escapar(f.nome)}` : ''}, ${evs.length} evento(s)">
      <span class="d"><span class="num">${d}</span></span>
      ${f ? `<span class="hol">${escapar(f.nome)}</span><span class="holS" aria-hidden="true">${f.curto}</span>` : ''}
      ${evs.slice(0, 3).map((e) => `<span class="ev" data-cor="${areaDe(e.area).cor}" data-texto>${e.horario ? escapar(e.horario) + ' ' : ''}${escapar(e.titulo)}</span>`).join('')}
      ${evs.length > 3 ? `<span class="more">+${evs.length - 3} mais</span>` : ''}
      ${evs.length ? `<span class="dots">${evs.slice(0, 6).map((e) => `<i data-cor="${areaDe(e.area).cor}"></i>`).join('')}</span>` : ''}
    </button>`;
  }).join('');
  pintar($('grid'));
}

function botaoExcluir(tipo, id, nome) {
  const pendente = confirmando.has(`${tipo}:${id}`);
  return `<button type="button" class="del${pendente ? ' confirm' : ''}" data-excluir="${tipo}" data-id="${escapar(id)}" aria-label="Excluir ${escapar(nome)}">${pendente ? 'Confirmar?' : 'Excluir'}</button>`;
}

function htmlCalendario(e) {
  return `<div class="calAdd"><span>Salvar no meu calendário:</span>
    <button type="button" data-ics="${escapar(e.id)}">${ehApple ? 'Apple (iPhone)' : 'Arquivo .ics'}</button>
    <a href="${escapar(linkGoogleAgenda(e))}" target="_blank" rel="noopener noreferrer">Google Agenda</a>
    <a href="${escapar(linkOutlook(e))}" target="_blank" rel="noopener noreferrer">Outlook</a></div>`;
}

function htmlPainelDia() {
  const k = estado.dia;
  const [a, m, d] = k.split('-').map(Number);
  const semana = DIAS_SEMANA[new Date(a, m - 1, d).getDay()];
  const f = FERIADOS[k];
  const evs = eventosDoDia(k, true);
  const ed = estado.editando ? estado.eventos.find((e) => e.id === estado.editando) : null;
  if (estado.editando && !ed) estado.editando = null;
  const nome = ed ? ed.autor : guardar.ler('agenda2027-nome') || '';
  const areaPadrao = ed ? ed.area : guardar.ler('agenda2027-area');
  const areaMarcada = estado.areas.some((x) => x.id === areaPadrao) ? areaPadrao : estado.areas[0]?.id;
  const aDefinir = ed && ed.local === LOCAL_A_DEFINIR;

  const lista = evs.length ? evs.map((e) => {
    const ar = areaDe(e.area);
    return `<div class="item">
      <span class="stripe" data-cor="${ar.cor}"></span>
      <div>
        <div class="t">${escapar(e.titulo)}</div>
        <div class="meta">${e.horario ? `<b>${escapar(e.horario)}</b> · ` : ''}${escapar(ar.nome)} · adicionado por <b>${escapar(e.autor || '—')}</b></div>
        ${e.local ? `<div class="local${e.local === LOCAL_A_DEFINIR ? ' tbd' : ''}"><b>Local:</b> ${escapar(e.local)}${e.local !== LOCAL_A_DEFINIR ? ` <a class="mapLink" href="${escapar(linkDoMapa(e.local, ehApple))}" target="_blank" rel="noopener noreferrer">Abrir no mapa</a>` : ''}</div>` : ''}
        ${!podeEditar() && e.horario ? htmlCalendario(e) : ''}
      </div>
      ${podeEditar() ? `<div class="acts"><button type="button" class="edit" data-editar="${escapar(e.id)}" aria-label="Editar ${escapar(e.titulo)}">Editar</button>${botaoExcluir('evento', e.id, e.titulo)}</div>` : ''}
    </div>`;
  }).join('') : '<div class="empty">Nenhum evento neste dia ainda.</div>';

  const formulario = !podeEditar() ? '' : `
    <form id="evForm" autocomplete="off" class="${ed ? 'editing' : ''}" novalidate>
      <h4>${ed ? 'Editando evento' : 'Novo evento'}</h4>
      <label>Título<input type="text" id="fTitulo" required maxlength="80" placeholder="Ex.: Culto de jovens" value="${ed ? escapar(ed.titulo) : ''}"></label>
      <div class="row2">
        <label>Seu nome<input type="text" id="fAutor" required maxlength="40" placeholder="Quem está adicionando" value="${escapar(nome)}"></label>
        <label>Horário<input type="time" id="fHorario" required value="${ed ? escapar(ed.horario) : ''}"></label>
      </div>
      <div class="localBox">
        <label>Local<input type="text" id="fLocal" required maxlength="120" placeholder="Ex.: Templo sede, Rua..." value="${ed && !aDefinir ? escapar(ed.local) : ''}" ${aDefinir ? 'disabled' : ''}></label>
        <a class="mapLink checkMap" id="fMapa" href="#" target="_blank" rel="noopener noreferrer" hidden>Conferir este endereço no mapa</a>
        <label class="tbd"><input type="checkbox" id="fADefinir" ${aDefinir ? 'checked' : ''}> ${escapar(LOCAL_A_DEFINIR)}</label>
      </div>
      ${ed ? `<label>Data<input type="date" id="fData" required min="${ANO}-01-01" max="${ANO}-12-31" value="${escapar(ed.data)}"></label>` : ''}
      <div>
        <div class="areaTitle" id="areaTitulo">Área</div>
        ${estado.areas.length ? `<div class="areaPick" role="radiogroup" aria-labelledby="areaTitulo">${estado.areas.map((x) =>
          `<label${x.id === areaMarcada ? ' class="sel"' : ''}><input type="radio" name="fArea" value="${escapar(x.id)}" ${x.id === areaMarcada ? 'checked' : ''}><span class="sw" data-cor="${x.cor}"></span>${escapar(x.nome)}</label>`).join('')}</div>`
          : '<div class="empty">Nenhuma área criada. <button type="button" class="ghost" id="irAreas">Criar área</button></div>'}
      </div>
      <div class="formmsg" id="fMsg" role="alert"></div>
      <div class="formBtns">
        <button class="primary" type="submit" id="fSalvar" ${estado.areas.length ? '' : 'disabled'}>${ed ? 'Salvar alterações' : 'Adicionar evento'}</button>
        ${ed ? '<button class="ghost" type="button" id="fCancelar">Cancelar</button>' : ''}
      </div>
    </form>`;

  return `
    <div class="phead">
      <div>
        <div class="wd">${semana.charAt(0).toUpperCase() + semana.slice(1)}</div>
        <h3 id="pTitle">${d} de ${MESES[m - 1]}</h3>
        ${f ? `<div class="holtag ${f.tipo}">${TIPO_FERIADO[f.tipo]}: ${escapar(f.nome)}</div>` : ''}
      </div>
      <button type="button" class="iconbtn" id="fechar" aria-label="Fechar">✕</button>
    </div>
    <div class="list">${lista}</div>
    ${formulario}`;
}

function htmlPainelAreas() {
  return `
    <div class="phead">
      <div><div class="wd">Configuração</div><h3 id="pTitle">Áreas e cores</h3></div>
      <button type="button" class="iconbtn" id="fechar" aria-label="Fechar">✕</button>
    </div>
    <div class="areasList">
      ${estado.areas.map((a) => `<div class="a"><span class="sw" data-cor="${a.cor}"></span><span class="nm">${escapar(a.nome)}</span>
        <input type="color" value="${corSegura(a.cor)}" data-recolorir="${escapar(a.id)}" aria-label="Cor de ${escapar(a.nome)}">
        ${botaoExcluir('area', a.id, a.nome)}</div>`).join('') || '<div class="empty">Nenhuma área ainda.</div>'}
    </div>
    <div class="formmsg" id="aMsg" role="alert"></div>
    <form id="areaForm" autocomplete="off" novalidate>
      <h4>Nova área</h4>
      <label>Nome da área<input type="text" id="aNome" required maxlength="40" placeholder="Ex.: Louvor"></label>
      <div class="colorRow"><input type="color" id="aCor" value="#16A34A" aria-label="Cor da área"><span class="hint">Escolha a cor que vai aparecer no calendário.</span></div>
      <button class="primary" type="submit" id="aCriar">Criar área</button>
    </form>`;
}

// Redesenha o painel sem perder o que a pessoa está digitando
function desenharPainel() {
  if (!estado.painel) return;
  const p = $('panel');
  const assinatura = `${estado.painel}|${estado.dia}|${estado.editando || ''}`;
  const campos = ['fTitulo', 'fAutor', 'fHorario', 'fLocal', 'fData', 'aNome', 'aCor'];
  const guardado = {};
  if (p.dataset.assinatura === assinatura) {
    campos.forEach((id) => { if ($(id)) guardado[id] = $(id).value; });
    const r = p.querySelector('input[name="fArea"]:checked'); if (r) guardado.area = r.value;
    if ($('fADefinir')) guardado.aDefinir = $('fADefinir').checked;
    ['fMsg', 'aMsg'].forEach((id) => { if ($(id)) guardado[id] = $(id).textContent; });
  }
  const focado = p.contains(document.activeElement) ? document.activeElement.id : null;

  p.innerHTML = estado.painel === 'areas' ? htmlPainelAreas() : htmlPainelDia();
  p.dataset.assinatura = assinatura;
  pintar(p);

  campos.forEach((id) => { if ($(id) && guardado[id] != null) $(id).value = guardado[id]; });
  if (guardado.aDefinir != null && $('fADefinir')) { $('fADefinir').checked = guardado.aDefinir; $('fLocal').disabled = guardado.aDefinir; }
  if (guardado.area) p.querySelectorAll('input[name="fArea"]').forEach((r) => { r.checked = r.value === guardado.area; });
  ['fMsg', 'aMsg'].forEach((id) => { if ($(id) && guardado[id]) $(id).textContent = guardado[id]; });
  marcarArea(); atualizarLinkMapa();
  if (focado && $(focado)) $(focado).focus({ preventScroll: true });
}

function desenharTudo() {
  desenharModo(); desenharMeses(); desenharLegenda(); desenharGrade(); desenharPainel();
}

// ---------------------------------------------------------------- painel
function abrirDia(k) {
  estado.ultimoFoco = document.activeElement;
  Object.assign(estado, { painel: 'dia', dia: k, editando: null });
  $('panel').dataset.assinatura = '';
  $('overlay').hidden = false;
  desenharPainel();
  setTimeout(() => ($('fTitulo') || $('fechar'))?.focus(), 30);
}
function abrirAreas() {
  if ($('overlay').hidden) estado.ultimoFoco = document.activeElement;
  estado.painel = 'areas';
  $('panel').dataset.assinatura = '';
  $('overlay').hidden = false;
  desenharPainel();
  setTimeout(() => $('aNome')?.focus(), 30);
}
function fecharPainel() {
  $('overlay').hidden = true;
  Object.assign(estado, { painel: null, dia: null, editando: null });
  $('panel').dataset.assinatura = '';
  confirmando.forEach(clearTimeout); confirmando.clear();
  const volta = estado.ultimoFoco?.dataset?.dia ? document.querySelector(`[data-dia="${estado.ultimoFoco.dataset.dia}"]`) : estado.ultimoFoco;
  if (volta?.isConnected) volta.focus({ preventScroll: true });
}

function marcarArea() {
  document.querySelectorAll('.areaPick label').forEach((l) => l.classList.toggle('sel', !!l.querySelector('input')?.checked));
}
function atualizarLinkMapa() {
  const a = $('fMapa'); if (!a) return;
  const v = texto($('fLocal').value, 120);
  a.hidden = v.length < 4 || $('fADefinir').checked;
  if (!a.hidden) a.href = linkDoMapa(v, ehApple);
}

// ---------------------------------------------------------------- dados
async function atualizar() {
  try {
    const dados = await api.carregar();
    estado.areas = dados.areas;
    estado.eventos = dados.eventos;
    estado.carregado = true;
    statusNormal();
  } catch {
    status(estado.carregado ? 'Sem conexão no momento. Mostrando a última versão carregada.' : 'Não foi possível carregar a agenda. Verifique sua internet.', true);
  }
  desenharTudo();
}

// Resposta de gravação: em caso de senha errada (por exemplo, trocada pela equipe), volta para a entrada.
function tratarErro(resposta, campoMsg) {
  if (resposta.erro === 'senha_incorreta') {
    sairDaEdicao('A senha da equipe mudou. Entre de novo.');
    return;
  }
  if ($(campoMsg)) $(campoMsg).textContent = mensagemErro(resposta.erro);
}

async function salvarEvento(form) {
  const btn = $('fSalvar');
  if (btn.disabled) return;
  const titulo = texto($('fTitulo').value, 80);
  const autor = texto($('fAutor').value, 40);
  const horario = horarioValido($('fHorario').value);
  const local = $('fADefinir').checked ? LOCAL_A_DEFINIR : texto($('fLocal').value, 120);
  const area = form.querySelector('input[name="fArea"]:checked')?.value;
  const faltando = [[!titulo, 'título', 'fTitulo'], [!autor, 'seu nome', 'fAutor'], [!horario, 'horário', 'fHorario'], [!local, 'local', 'fLocal'], [!area, 'área']].filter((x) => x[0]);
  if (faltando.length) {
    $('fMsg').textContent = 'Preencha: ' + faltando.map((x) => x[1]).join(', ') + '.';
    if (faltando[0][2]) $(faltando[0][2]).focus();
    return;
  }
  const data = estado.editando ? $('fData').value : estado.dia;
  if (!dataValida(data)) { $('fMsg').textContent = `Escolha uma data válida dentro de ${ANO}.`; return; }

  guardar.gravar('agenda2027-nome', autor);
  guardar.gravar('agenda2027-area', area);
  const textoBotao = btn.textContent;
  btn.disabled = true; btn.textContent = 'Salvando…';
  const r = await api.salvarEvento(estado.senha, { id: estado.editando, data, horario, titulo, autor, local, area });
  if (!r.ok) {
    btn.disabled = false; btn.textContent = textoBotao;
    tratarErro(r, 'fMsg');
    return;
  }
  const mudouDeDia = estado.editando && data !== estado.dia;
  estado.editando = null;
  if (mudouDeDia) { estado.mes = Number(data.slice(5, 7)) - 1; estado.dia = data; }
  $('panel').dataset.assinatura = ''; // formulário salvo: recomeça limpo
  await atualizar();
  if (mudouDeDia) status(`Evento movido para ${Number(data.slice(8))} de ${MESES[estado.mes]}.`);
  setTimeout(() => $('fTitulo')?.focus(), 30);
}

async function criarArea() {
  const btn = $('aCriar');
  if (btn.disabled) return;
  const nome = texto($('aNome').value, 40);
  const cor = corSegura($('aCor').value);
  if (!nome) { $('aMsg').textContent = 'Dê um nome para a área.'; $('aNome').focus(); return; }
  if (estado.areas.some((a) => a.nome.toLowerCase() === nome.toLowerCase())) { $('aMsg').textContent = mensagemErro('nome_repetido'); return; }
  btn.disabled = true; btn.textContent = 'Criando…';
  const r = await api.salvarArea(estado.senha, { nome, cor });
  if (!r.ok) { btn.disabled = false; btn.textContent = 'Criar área'; tratarErro(r, 'aMsg'); return; }
  $('panel').dataset.assinatura = '';
  await atualizar();
}

async function excluir(botao) {
  const { excluir: tipo, id } = botao.dataset;
  const msg = tipo === 'area' ? 'aMsg' : 'fMsg';
  if (tipo === 'area') {
    const usados = estado.eventos.filter((e) => e.area === id).length;
    if (usados) { $(msg).textContent = `A área "${areaDe(id).nome}" tem ${usados} evento(s). Mude esses eventos para outra área antes de excluir.`; return; }
  }
  const chave = `${tipo}:${id}`;
  if (!confirmando.has(chave)) { // primeiro toque: pede confirmação por 3 segundos
    confirmando.set(chave, setTimeout(() => { confirmando.delete(chave); desenharPainel(); }, 3000));
    botao.textContent = 'Confirmar?'; botao.classList.add('confirm');
    return;
  }
  clearTimeout(confirmando.get(chave)); confirmando.delete(chave);
  botao.disabled = true;
  const r = tipo === 'area' ? await api.excluirArea(estado.senha, id) : await api.excluirEvento(estado.senha, id);
  if (!r.ok) { botao.disabled = false; tratarErro(r, msg); return; }
  if (estado.editando === id) estado.editando = null;
  await atualizar();
}

async function recolorir(input) {
  const area = estado.areas.find((a) => a.id === input.dataset.recolorir);
  if (!area) return;
  const r = await api.salvarArea(estado.senha, { id: area.id, nome: area.nome, cor: corSegura(input.value) });
  if (!r.ok) { tratarErro(r, 'aMsg'); return; }
  await atualizar();
}

function baixarIcs(id) {
  const ev = estado.eventos.find((e) => e.id === id);
  if (!ev) return;
  const url = URL.createObjectURL(new Blob([arquivoIcs(ev)], { type: 'text/calendar;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nomeArquivoIcs(ev) });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// ---------------------------------------------------------------- eventos da tela
function ligarTela() {
  $('months').addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) { estado.mes = Number(b.dataset.m); desenharTudo(); } });
  $('prev').addEventListener('click', () => { if (estado.mes > 0) { estado.mes--; desenharTudo(); } });
  $('next').addEventListener('click', () => { if (estado.mes < 11) { estado.mes++; desenharTudo(); } });
  $('grid').addEventListener('click', (e) => { const c = e.target.closest('[data-dia]'); if (c && dataValida(c.dataset.dia)) abrirDia(c.dataset.dia); });
  $('legend').addEventListener('click', (e) => {
    if (e.target.closest('#gerenciarAreas')) return abrirAreas();
    const c = e.target.closest('[data-area]'); if (!c) return;
    const id = c.dataset.area;
    if (estado.escondidas.has(id)) estado.escondidas.delete(id); else estado.escondidas.add(id);
    desenharTudo();
  });
  $('sair').addEventListener('click', () => sairDaEdicao());
  $('overlay').addEventListener('click', (e) => { if (e.target.id === 'overlay') fecharPainel(); });

  document.addEventListener('keydown', (e) => {
    if ($('overlay').hidden) return;
    if (e.key === 'Escape') { fecharPainel(); return; }
    if (e.key !== 'Tab') return; // mantém o Tab dentro do painel aberto
    const focaveis = [...$('panel').querySelectorAll('button:not([disabled]), a[href], input:not([disabled]):not([type=radio]), input[type=radio]:checked')]
      .filter((el) => el.offsetParent !== null || el.type === 'radio');
    if (!focaveis.length) return;
    const [primeiro, ultimo] = [focaveis[0], focaveis[focaveis.length - 1]];
    if (!$('panel').contains(document.activeElement)) { e.preventDefault(); primeiro.focus(); }
    else if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
  });

  const p = $('panel');
  p.addEventListener('click', (e) => {
    if (e.target.closest('#fechar')) return fecharPainel();
    if (e.target.closest('#irAreas')) return abrirAreas();
    const ics = e.target.closest('[data-ics]'); if (ics) return baixarIcs(ics.dataset.ics);
    const ed = e.target.closest('[data-editar]');
    if (ed) {
      estado.editando = ed.dataset.editar;
      desenharPainel();
      $('evForm')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      setTimeout(() => $('fTitulo')?.focus(), 30);
      return;
    }
    if (e.target.closest('#fCancelar')) { estado.editando = null; desenharPainel(); return; }
    const del = e.target.closest('[data-excluir]'); if (del) excluir(del);
  });
  p.addEventListener('input', (e) => {
    if (e.target.closest('#evForm') && $('fMsg')) $('fMsg').textContent = '';
    if (e.target.closest('#areaForm') && $('aMsg')) $('aMsg').textContent = '';
    if (e.target.id === 'fLocal') atualizarLinkMapa();
  });
  p.addEventListener('change', (e) => {
    if (e.target.name === 'fArea') marcarArea();
    if (e.target.id === 'fADefinir') {
      $('fLocal').disabled = e.target.checked;
      atualizarLinkMapa();
      if (!e.target.checked) $('fLocal').focus();
    }
    if (e.target.matches('[data-recolorir]')) recolorir(e.target);
  });
  p.addEventListener('focusin', (e) => { if (e.target.name === 'fArea') e.target.closest('label').classList.add('foc'); });
  p.addEventListener('focusout', (e) => { if (e.target.name === 'fArea') e.target.closest('label').classList.remove('foc'); });
  p.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.target.id === 'evForm') salvarEvento(e.target);
    if (e.target.id === 'areaForm') criarArea();
  });

  // Mantém a agenda em dia: atualiza a cada minuto e quando a pessoa volta para a aba
  setInterval(() => { if (document.visibilityState === 'visible') atualizar(); }, ATUALIZAR_A_CADA);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') atualizar(); });
}

// ---------------------------------------------------------------- entrada da equipe
function mostrarAgenda() {
  $('login').hidden = true;
  $('agenda').hidden = false;
  desenharTudo();
}

function mostrarLogin(msg = '') {
  $('agenda').hidden = true;
  $('overlay').hidden = true;
  $('login').hidden = false;
  $('loginMsg').textContent = msg;
  $('senha').value = '';
  $('senha').focus();
}

function sairDaEdicao(msg) {
  estado.senha = null;
  guardar.apagar(CHAVE_SENHA, sessionStorage);
  fecharPainel();
  mostrarLogin(msg);
}

$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('loginBtn');
  const senha = $('senha').value;
  if (btn.disabled || !senha) return;
  btn.disabled = true; btn.textContent = 'Conferindo…';
  const r = await api.entrar(senha);
  btn.disabled = false; btn.textContent = 'Entrar';
  if (!r.ok) { $('loginMsg').textContent = mensagemErro(r.erro); $('senha').select(); return; }
  estado.senha = senha;
  // Guardada só nesta aba, enquanto ela estiver aberta (some ao fechar)
  guardar.gravar(CHAVE_SENHA, senha, sessionStorage);
  mostrarAgenda();
});

// ---------------------------------------------------------------- início
function iniciar() {
  if (!api.configurado()) {
    $('aviso').hidden = false;
    $('aviso').textContent = 'A agenda ainda não foi configurada: falta o endereço do banco de dados (veja o README).';
    return;
  }
  ligarTela();
  if (estado.modoEdicao) {
    estado.senha = guardar.ler(CHAVE_SENHA, sessionStorage);
    if (!estado.senha) { mostrarLogin(); atualizar(); return; }
  }
  mostrarAgenda();
  atualizar();
}
iniciar();
