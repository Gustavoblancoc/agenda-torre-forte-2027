// Regras da agenda, sem nada de tela: datas, feriados, limpeza de texto, cores e calendário.
// Ficam separadas para poderem ser testadas sozinhas (veja test/nucleo.test.js).

export const ANO = 2027;
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const DIAS_SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
export const LOCAL_A_DEFINIR = 'Em breve mais informações no WhatsApp da Juventude';

// tipo: fn = feriado nacional, pf = ponto facultativo, rel = data religiosa
// curto: nome que cabe no celular (&shy; marca onde a palavra pode quebrar com hífen)
export const FERIADOS = {
  '2027-01-01': { nome: 'Confraternização Universal', curto: 'Ano Novo', tipo: 'fn' },
  '2027-02-08': { nome: 'Carnaval', curto: 'Car&shy;na&shy;val', tipo: 'pf' },
  '2027-02-09': { nome: 'Carnaval', curto: 'Car&shy;na&shy;val', tipo: 'pf' },
  '2027-02-10': { nome: 'Quarta-feira de Cinzas (até 14h)', curto: 'Cin&shy;zas', tipo: 'pf' },
  '2027-03-26': { nome: 'Sexta-feira Santa', curto: 'Sex&shy;ta San&shy;ta', tipo: 'fn' },
  '2027-03-28': { nome: 'Páscoa', curto: 'Pás&shy;coa', tipo: 'rel' },
  '2027-04-21': { nome: 'Tiradentes', curto: 'Ti&shy;ra&shy;den&shy;tes', tipo: 'fn' },
  '2027-05-01': { nome: 'Dia do Trabalho', curto: 'Tra&shy;ba&shy;lho', tipo: 'fn' },
  '2027-05-27': { nome: 'Corpus Christi', curto: 'Cor&shy;pus Chris&shy;ti', tipo: 'pf' },
  '2027-09-07': { nome: 'Independência do Brasil', curto: 'In&shy;de&shy;pen&shy;dên&shy;cia', tipo: 'fn' },
  '2027-10-12': { nome: 'Nossa Senhora Aparecida', curto: 'A&shy;pa&shy;re&shy;ci&shy;da', tipo: 'fn' },
  '2027-11-02': { nome: 'Finados', curto: 'Fi&shy;na&shy;dos', tipo: 'fn' },
  '2027-11-15': { nome: 'Proclamação da República', curto: 'Re&shy;pú&shy;bli&shy;ca', tipo: 'fn' },
  '2027-11-20': { nome: 'Dia da Consciência Negra', curto: 'Cons&shy;ciên&shy;cia Ne&shy;gra', tipo: 'fn' },
  '2027-12-25': { nome: 'Natal', curto: 'Na&shy;tal', tipo: 'fn' },
};
export const TIPO_FERIADO = { fn: 'Feriado nacional', pf: 'Ponto facultativo', rel: 'Data religiosa' };

const dois = (n) => String(n).padStart(2, '0');
export const chaveDia = (mes, dia) => `${ANO}-${dois(mes + 1)}-${dois(dia)}`;

// Data real dentro de 2027 (recusa 30/02, 31/04, mês 13...)
export function dataValida(s) {
  if (typeof s !== 'string' || !/^2027-\d{2}-\d{2}$/.test(s)) return false;
  const [a, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
export const horarioValido = (h) => (typeof h === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(h) ? h : '');

// Quebras de linha, controles e caracteres invisíveis ou de inversão de texto (usados para disfarçar conteúdo)
const INVISIVEIS = /[\u0000-\u001F\u007F-\u009F\u00AD\u061C\u115F\u1160\u17B4\u17B5\u180E\u200B-\u200F\u202A-\u202E\u2028\u2029\u2060-\u206F\u3164\uFE00-\uFE0E\uFEFF\uFFA0\uFFF9-\uFFFB]/g;
// Limpa o texto e corta no tamanho máximo sem partir emojis ao meio
export function texto(v, max) {
  const s = (typeof v === 'string' ? v : v == null ? '' : String(v)).replace(INVISIVEIS, ' ').replace(/\s{2,}/g, ' ').trim();
  const letras = Array.from(s);
  return (letras.length > max ? letras.slice(0, max).join('') : s).trim();
}

export const escapar = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const corSegura = (c) => (/^#[0-9a-fA-F]{6}$/.test(c || '') ? c : '#6B7280');

// Texto branco ou escuro sobre a cor da área, pelo contraste real (padrão WCAG)
export function corDoTexto(hex) {
  const h = corSegura(hex);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const comBranco = 1.05 / (L + 0.05);
  const comEscuro = (L + 0.05) / 0.0603; // escuro = #1F1410
  return comBranco >= 4.5 || comBranco >= comEscuro ? '#FFFFFF' : '#1F1410';
}

// Dados vindos do banco são tratados como desconhecidos: tudo é conferido de novo
const idValido = (id) => typeof id === 'string' && /^[0-9a-f-]{1,64}$/i.test(id);
export function limparEvento(d) {
  if (!d || typeof d !== 'object' || !idValido(d.id) || !dataValida(d.data)) return null;
  return {
    id: d.id, data: d.data, horario: horarioValido(d.horario),
    titulo: texto(d.titulo, 80) || '(sem título)', autor: texto(d.autor, 40),
    local: texto(d.local, 120), area: idValido(d.area_id) ? d.area_id : '',
  };
}
export function limparArea(d) {
  if (!d || typeof d !== 'object' || !idValido(d.id)) return null;
  return { id: d.id, nome: texto(d.nome, 40) || 'Área sem nome', cor: corSegura(d.cor), ordem: Number.isFinite(d.ordem) ? d.ordem : 99 };
}

export const ordenarEventos = (lista) => lista.slice().sort((a, b) =>
  (a.horario || '99').localeCompare(b.horario || '99') || a.titulo.localeCompare(b.titulo, 'pt-BR'));

// Grade do mês: dias vazios (null) antes do dia 1 e depois do último dia, para fechar as semanas
export function gradeDoMes(mes) {
  const primeiro = new Date(Date.UTC(ANO, mes, 1)).getUTCDay();
  const dias = new Date(Date.UTC(ANO, mes + 1, 0)).getUTCDate();
  const total = Math.ceil((primeiro + dias) / 7) * 7;
  return Array.from({ length: total }, (_, i) => {
    const d = i - primeiro + 1;
    return d >= 1 && d <= dias ? d : null;
  });
}

// ---------- Mapa ----------
export function linkDoMapa(endereco, ehApple) {
  return ehApple
    ? 'https://maps.apple.com/?' + new URLSearchParams({ q: endereco })
    : 'https://www.google.com/maps/search/?' + new URLSearchParams({ api: '1', query: endereco });
}

// ---------- Calendário ----------
// Horário de Brasília (UTC-3, sem horário de verão em 2027). Todo evento dura 1 hora.
function inicioEFim(ev) {
  const [a, m, d] = ev.data.split('-').map(Number);
  const [h, min] = ev.horario.split(':').map(Number);
  const inicio = new Date(Date.UTC(a, m - 1, d, h + 3, min));
  return [inicio, new Date(inicio.getTime() + 3600000)];
}
const utcCompacto = (dt) => dt.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
const localReal = (ev) => (ev.local && ev.local !== LOCAL_A_DEFINIR ? ev.local : '');
const detalhes = (ev) => (ev.local === LOCAL_A_DEFINIR ? `Local: ${LOCAL_A_DEFINIR}` : '');

export function linkGoogleAgenda(ev) {
  const [i, f] = inicioEFim(ev);
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({
    action: 'TEMPLATE', text: ev.titulo, dates: `${utcCompacto(i)}/${utcCompacto(f)}`,
    details: detalhes(ev), location: localReal(ev), ctz: 'America/Sao_Paulo',
  });
}
export function linkOutlook(ev) {
  const [i, f] = inicioEFim(ev);
  return 'https://outlook.live.com/calendar/0/action/compose?' + new URLSearchParams({
    path: '/calendar/action/compose', rru: 'addevent', subject: ev.titulo,
    startdt: i.toISOString().slice(0, 19) + 'Z', enddt: f.toISOString().slice(0, 19) + 'Z',
    body: detalhes(ev), location: localReal(ev),
  });
}

// Arquivo .ics (iPhone, Mac e qualquer app de calendário), montado no próprio aparelho.
// Segue a RFC 5545: escapa \ ; , e quebra linhas longas, para nenhum texto virar comando no arquivo.
const escaparIcs = (s) => texto(s, 400).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,');
function dobrarLinha(linha) {
  const partes = [];
  let atual = '';
  for (const ch of linha) {
    if (new TextEncoder().encode(atual + ch).length > 73) { partes.push(atual); atual = ' ' + ch; } else atual += ch;
  }
  partes.push(atual);
  return partes.join('\r\n');
}
export function arquivoIcs(ev, agora = new Date()) {
  const [i, f] = inicioEFim(ev);
  const linhas = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Torre Forte//Agenda 2027//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${String(ev.id).replace(/[^0-9a-zA-Z-]/g, '')}@agenda-torre-forte-2027`,
    `DTSTAMP:${utcCompacto(agora)}`, `DTSTART:${utcCompacto(i)}`, `DTEND:${utcCompacto(f)}`,
    `SUMMARY:${escaparIcs(ev.titulo)}`,
    ...(localReal(ev) ? [`LOCATION:${escaparIcs(localReal(ev))}`] : []),
    ...(detalhes(ev) ? [`DESCRIPTION:${escaparIcs(detalhes(ev))}`] : []),
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Lembrete', 'TRIGGER:-PT1H', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return linhas.map(dobrarLinha).join('\r\n') + '\r\n';
}
export const nomeArquivoIcs = (ev) => (texto(ev.titulo, 40).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'evento') + '.ics';

// Mensagens dos erros que o banco devolve
export const MENSAGENS_ERRO = {
  senha_incorreta: 'Senha incorreta.',
  muitas_tentativas: 'Muitas tentativas erradas. Espere 15 minutos e tente de novo.',
  dados_invalidos: 'Algum campo está vazio ou inválido. Confira e tente de novo.',
  area_inexistente: 'Essa área não existe mais. Escolha outra.',
  nao_encontrado: 'Esse item foi excluído por outra pessoa.',
  nome_repetido: 'Já existe uma área com esse nome.',
  area_em_uso: 'Essa área tem eventos. Mude os eventos para outra área antes de excluir.',
  rede: 'Sem conexão com o servidor. Verifique sua internet.',
};
export const mensagemErro = (codigo) => MENSAGENS_ERRO[codigo] || 'Não foi possível concluir. Tente de novo.';
