// Testes das regras da agenda (sem abrir navegador).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import {
  FERIADOS, LOCAL_A_DEFINIR, dataValida, horarioValido, texto, escapar, corSegura, corDoTexto,
  limparEvento, limparArea, ordenarEventos, gradeDoMes, linkDoMapa, linkGoogleAgenda, linkOutlook,
  arquivoIcs, nomeArquivoIcs, mensagemErro,
} from '../public/js/nucleo.js';
import { cabecalhosDeSeguranca } from '../scripts/cabecalhos.mjs';

const ev = (campos = {}) => ({ id: 'a1b2c3d4-0000-4000-8000-000000000001', data: '2027-03-10', horario: '19:30', titulo: 'Culto de jovens', autor: 'Gustavo', local: 'Templo sede, Rua A, 10', area: 'x', ...campos });

test('datas: só dias reais de 2027', () => {
  for (const ok of ['2027-01-01', '2027-02-28', '2027-12-31']) assert.ok(dataValida(ok), ok);
  for (const ruim of ['2027-02-29', '2027-04-31', '2027-13-01', '2027-00-10', '2026-12-31', '2028-01-01', '27-01-01', '', null, 20270101, '2027-01-01T00:00'])
    assert.ok(!dataValida(ruim), String(ruim));
});

test('horário no formato HH:MM de 24 horas', () => {
  assert.equal(horarioValido('00:00'), '00:00');
  assert.equal(horarioValido('23:59'), '23:59');
  for (const ruim of ['24:00', '7:00', '19:60', '19h30', '', null, '19:30:00']) assert.equal(horarioValido(ruim), '', String(ruim));
});

test('texto: limpa quebras de linha, invisíveis e inversão, e corta sem partir emoji', () => {
  assert.equal(texto('  Culto   de   jovens  ', 80), 'Culto de jovens');
  assert.equal(texto('linha 1\nlinha 2\r\nfim', 80), 'linha 1 linha 2 fim');
  assert.equal(texto('a\u202Egnp.exe', 80), 'a gnp.exe');
  assert.equal(texto('zero\u200Bwidth', 80), 'zero width');
  assert.equal(texto('🔥🔥🔥', 2), '🔥🔥');
  assert.equal(texto(null, 10), '');
  assert.equal(texto(42, 10), '42');
});

test('escapar: nada digitado vira código na página', () => {
  assert.equal(escapar('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(escapar(`"' &`), '&quot;&#39; &amp;');
  assert.equal(escapar(null), '');
});

test('cores: só #RRGGBB passa, e o texto sobre a cor tem contraste', () => {
  assert.equal(corSegura('#B7301F'), '#B7301F');
  for (const ruim of ['red', '#fff', 'url(javascript:alert(1))', '#12345G', '#B7301F;background:red', null]) assert.equal(corSegura(ruim), '#6B7280');
  assert.equal(corDoTexto('#1B2A5C'), '#FFFFFF');
  assert.equal(corDoTexto('#F1D892'), '#1F1410');
});

test('dados do banco são conferidos de novo antes de aparecer', () => {
  const bom = limparEvento({ id: 'a1b2-c3', data: '2027-05-01', horario: '10:00', titulo: ' Festa\n', autor: 'Ana', local: 'Sede', area_id: 'f0-1' });
  assert.deepEqual(bom, { id: 'a1b2-c3', data: '2027-05-01', horario: '10:00', titulo: 'Festa', autor: 'Ana', local: 'Sede', area: 'f0-1' });
  assert.equal(limparEvento({ id: 'a1', data: '2027-02-30' }), null);
  assert.equal(limparEvento({ id: '"><script>', data: '2027-05-01' }), null);
  assert.equal(limparEvento(null), null);
  assert.equal(limparEvento({ id: 'a1', data: '2027-05-01', titulo: '' }).titulo, '(sem título)');
  assert.equal(limparEvento({ id: 'a1', data: '2027-05-01', area_id: 'x" onclick="y' }).area, '');
  assert.deepEqual(limparArea({ id: 'b2', nome: 'Louvor', cor: 'javascript:x', ordem: 'a' }), { id: 'b2', nome: 'Louvor', cor: '#6B7280', ordem: 99 });
});

test('eventos do dia em ordem de horário e depois de título', () => {
  const lista = [ev({ titulo: 'B', horario: '19:00' }), ev({ titulo: 'A', horario: '19:00' }), ev({ titulo: 'C', horario: '08:00' })];
  assert.deepEqual(ordenarEventos(lista).map((e) => e.titulo), ['C', 'A', 'B']);
});

test('grade do mês começa no dia da semana certo', () => {
  const jan = gradeDoMes(0); // 1º de janeiro de 2027 é sexta-feira
  assert.equal(jan.indexOf(1), 5);
  assert.equal(jan.length % 7, 0);
  assert.equal(Math.max(...gradeDoMes(1).filter(Boolean)), 28);
  assert.equal(gradeDoMes(7).indexOf(1), 0); // agosto começa no domingo
});

test('feriados de 2027 caem nas datas certas', () => {
  assert.equal(FERIADOS['2027-03-28'].nome, 'Páscoa');
  assert.equal(FERIADOS['2027-03-26'].tipo, 'fn');
  assert.equal(FERIADOS['2027-02-09'].tipo, 'pf');
  assert.equal(FERIADOS['2027-05-27'].nome, 'Corpus Christi'); // 60 dias após a Páscoa
  assert.equal(Object.keys(FERIADOS).length, 15);
});

test('mapa: Apple no iPhone e Google nos outros, com o endereço codificado', () => {
  assert.equal(linkDoMapa('Rua A & B', true), 'https://maps.apple.com/?q=Rua+A+%26+B');
  assert.equal(linkDoMapa('Rua A', false), 'https://www.google.com/maps/search/?api=1&query=Rua+A');
});

test('Google Agenda e Outlook: horário de Brasília convertido para UTC, 1 hora de duração', () => {
  const g = new URL(linkGoogleAgenda(ev()));
  assert.equal(g.searchParams.get('dates'), '20270310T223000Z/20270310T233000Z');
  assert.equal(g.searchParams.get('location'), 'Templo sede, Rua A, 10');
  const o = new URL(linkOutlook(ev({ local: LOCAL_A_DEFINIR })));
  assert.equal(o.searchParams.get('startdt'), '2027-03-10T22:30:00Z');
  assert.equal(o.searchParams.get('location'), '');
  assert.match(o.searchParams.get('body'), /WhatsApp/);
  // Evento perto da meia-noite passa para o dia seguinte em UTC
  assert.equal(new URL(linkGoogleAgenda(ev({ horario: '23:30' }))).searchParams.get('dates'), '20270311T023000Z/20270311T033000Z');
});

test('arquivo .ics segue o padrão e não deixa texto virar comando', () => {
  const ics = arquivoIcs(ev({ titulo: 'Culto; especial, com\\barra', local: 'Rua X' }), new Date('2026-12-07T12:00:00Z'));
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.match(ics, /DTSTART:20270310T223000Z\r\n/);
  assert.match(ics, /SUMMARY:Culto\\; especial\\, com\\\\barra\r\n/);
  assert.match(ics, /TRIGGER:-PT1H/);
  // Tentativa de injetar um novo campo no arquivo vira texto comum na mesma linha
  const ataque = arquivoIcs(ev({ titulo: 'Oi\r\nATTACH:http://mal.example' }));
  assert.ok(!/\r\nATTACH:/.test(ataque));
  // Linhas longas são dobradas (máximo de 75 bytes por linha)
  const longo = arquivoIcs(ev({ titulo: 'á'.repeat(80) }));
  for (const linha of longo.split('\r\n')) assert.ok(new TextEncoder().encode(linha).length <= 75, linha);
});

test('nome do arquivo .ics sem acentos nem caracteres perigosos', () => {
  assert.equal(nomeArquivoIcs(ev({ titulo: 'Congresso de Jovens 2027!' })), 'congresso-de-jovens-2027.ics');
  assert.equal(nomeArquivoIcs(ev({ titulo: '../../etc/passwd' })), 'etc-passwd.ics');
  assert.equal(nomeArquivoIcs(ev({ titulo: '🔥' })), 'evento.ics');
});

test('toda resposta de erro do banco tem mensagem em português', () => {
  for (const c of ['senha_incorreta', 'muitas_tentativas', 'dados_invalidos', 'area_inexistente', 'nao_encontrado', 'nome_repetido', 'area_em_uso', 'rede'])
    assert.notEqual(mensagemErro(c), mensagemErro('desconhecido'), c);
});

test('cabeçalhos de segurança iguais no Netlify, no servidor local e na página', async () => {
  const toml = await readFile(new URL('../netlify.toml', import.meta.url), 'utf8');
  for (const [nome, valor] of Object.entries(cabecalhosDeSeguranca)) assert.ok(toml.includes(`${nome} = "${valor}"`), nome);
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const csp = cabecalhosDeSeguranca['Content-Security-Policy'].replace("; frame-ancestors 'none'", '');
  assert.ok(html.includes(`content="${csp}"`), 'CSP da página');
  assert.ok(!/unsafe-inline|unsafe-eval/.test(toml + html));
});

test('nenhum estilo ou script escrito direto no HTML (a CSP bloquearia)', async () => {
  const arquivos = ['../public/index.html', '../public/js/app.js'];
  for (const a of arquivos) {
    const conteudo = await readFile(new URL(a, import.meta.url), 'utf8');
    assert.ok(!/style="/.test(conteudo), `${a} tem style=""`);
    assert.ok(!/\son[a-z]+="/.test(conteudo), `${a} tem onclick=""`);
  }
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.ok(!/<script>[^<]/.test(html));
});

test('o gerador de config recusa a chave secreta service_role', () => {
  const jwt = (papel) => `x.${Buffer.from(JSON.stringify({ role: papel })).toString('base64url')}.y`;
  const rodar = (env) => execFileSync('node', ['scripts/config.mjs'], { env: { ...process.env, ...env, PATH: process.env.PATH }, cwd: new URL('..', import.meta.url), stdio: 'pipe' });
  assert.throws(() => rodar({ SUPABASE_URL: 'https://abc.supabase.co', SUPABASE_ANON_KEY: jwt('service_role') }), /service_role/);
  assert.throws(() => rodar({ SUPABASE_URL: 'https://evil.example', SUPABASE_ANON_KEY: jwt('anon') }), /SUPABASE_URL/);
  assert.throws(() => rodar({ SUPABASE_URL: 'https://abc.supabase.co', SUPABASE_ANON_KEY: 'sb_secret_abc' }), /service_role/);
});

test('na Tela de Início do celular aparece o ícone da torre e o nome "Agenda"', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(html, /<link rel="apple-touch-icon" href="\/icones\/icone-180.png">/);
  assert.match(html, /<meta name="apple-mobile-web-app-title" content="Agenda">/);
  const manifesto = JSON.parse(await readFile(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
  assert.equal(manifesto.short_name, 'Agenda');
  for (const icone of [{ src: '/icones/icone-180.png' }, ...manifesto.icons]) {
    const png = await readFile(new URL(`../public${icone.src}`, import.meta.url));
    assert.equal(png.subarray(1, 4).toString(), 'PNG', icone.src);
    if (icone.sizes) assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icone.sizes);
  }
});

test('a versão é a mesma no package.json, no rodapé do site, no README e no CHANGELOG', async () => {
  const ler = (a) => readFile(new URL(a, import.meta.url), 'utf8');
  const { version } = JSON.parse(await ler('../package.json'));
  assert.match(await ler('../public/index.html'), new RegExp(`Versão ${version.replace(/\./g, '\\.')}<`));
  assert.match(await ler('../README.md'), new RegExp(`vers%C3%A3o-${version}-`));
  assert.match(await ler('../CHANGELOG.md'), new RegExp(`## \\[${version.replace(/\./g, '\\.')}\\]`));
});
