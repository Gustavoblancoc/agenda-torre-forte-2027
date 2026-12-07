// Testes do banco de dados: rodam o schema.sql num PostgreSQL de verdade e tentam
// burlar as regras como faria alguém de fora (o papel "anon" é o visitante do site).
//
// Precisa de um PostgreSQL: defina PGHOST, PGPORT e PGUSER (no GitHub isso já vem pronto).
// Sem essas variáveis, os testes são pulados.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const temBanco = !!process.env.PGHOST;
const BANCO = 'agenda_teste';
const SENHA = 'senha-de-teste-123';
const arquivo = (nome) => fileURLToPath(new URL(`../supabase/${nome}`, import.meta.url));

function psql(args, banco = BANCO, entrada) {
  return execFileSync('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-tA', '-d', banco, ...args], { encoding: 'utf8', input: entrada, stdio: ['pipe', 'pipe', 'pipe'] }).trim();
}
const sql = (comando) => psql(['-c', comando]);

// Roda um comando como visitante do site, vindo de um "aparelho" (endereço IP) específico.
function comoVisitante(comando, ip = '10.0.0.1') {
  const cabecalhos = JSON.stringify({ 'x-forwarded-for': `${ip}, 172.16.0.1` }).replace(/'/g, "''");
  const saida = psql(['-f', '-'], BANCO, `begin;
set local role anon;
select set_config('request.headers', '${cabecalhos}', true);
${comando};
commit;`);
  return saida.split('\n').slice(1).join('\n'); // a primeira linha é o set_config
}
const erroComoVisitante = (comando) => assert.throws(() => comoVisitante(comando), /permission denied|não|denied/i);
const rpc = (chamada, ip) => JSON.parse(comoVisitante(`select ${chamada}`, ip));
const lit = (v) => (v == null ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const areaId = (nome) => sql(`select id from public.areas where nome = ${lit(nome)}`);
const evento = (campos = {}, senha = SENHA) => {
  const e = { id: null, data: '2027-03-10', horario: '19:30', titulo: 'Culto de jovens', autor: 'Gustavo', local: 'Templo sede', area: areaId('Culto'), ...campos };
  return `public.salvar_evento(${lit(senha)}, ${e.id ? lit(e.id) + '::uuid' : 'null'}, ${lit(e.data)}::date, ${lit(e.horario)}, ${lit(e.titulo)}, ${lit(e.autor)}, ${lit(e.local)}, ${lit(e.area)}::uuid)`;
};
const limparTentativas = () => sql('delete from privado.tentativas');

before(() => {
  if (!temBanco) return;
  psql(['-c', `drop database if exists ${BANCO}`], 'postgres');
  psql(['-c', `create database ${BANCO}`], 'postgres');
  psql(['-f', arquivo('papeis-de-teste.sql')]);
  psql(['-f', arquivo('schema.sql')]);
  sql(`select privado.definir_senha(${lit(SENHA)})`);
});

const t = (nome, fn) => test(nome, { skip: !temBanco && 'sem PostgreSQL (defina PGHOST)' }, fn);

t('visitante lê as áreas iniciais e os eventos', () => {
  assert.equal(comoVisitante('select string_agg(nome, \',\' order by ordem) from public.areas'), 'Culto,Congresso,Orla,Porto');
  assert.equal(comoVisitante('select count(*) from public.eventos'), '0');
});

t('visitante NÃO consegue gravar direto nas tabelas', () => {
  erroComoVisitante(`insert into public.eventos (data, horario, titulo, autor, local, area_id) values ('2027-01-01', '10:00', 'x', 'x', 'x', ${lit(areaId('Culto'))})`);
  erroComoVisitante(`update public.areas set nome = 'Hackeado'`);
  erroComoVisitante('delete from public.areas');
  erroComoVisitante('truncate public.eventos');
  assert.equal(sql("select count(*) from public.areas where nome = 'Hackeado'"), '0');
});

t('visitante NÃO enxerga a senha nem as funções privadas', () => {
  erroComoVisitante('select * from privado.config');
  erroComoVisitante('select * from privado.tentativas');
  erroComoVisitante(`select privado.definir_senha('trocada-pelo-invasor')`);
  erroComoVisitante(`select privado.conferir_senha('x')`);
});

t('a senha fica guardada só como resumo bcrypt', () => {
  const hash = sql('select senha_hash from privado.config');
  assert.match(hash, /^\$2a\$10\$/);
  assert.ok(!hash.includes(SENHA));
  assert.throws(() => sql(`select privado.definir_senha('curta')`), /10 caracteres/);
});

t('entrar: senha errada é recusada e a certa é aceita', () => {
  limparTentativas();
  assert.deepEqual(rpc(`public.entrar('errada')`), { ok: false, erro: 'senha_incorreta' });
  assert.deepEqual(rpc(`public.entrar(null)`), { ok: false, erro: 'senha_incorreta' });
  assert.deepEqual(rpc(`public.entrar(${lit(SENHA)})`), { ok: true });
});

t('criar, editar e excluir evento com a senha certa', () => {
  limparTentativas();
  const criado = rpc(evento());
  assert.equal(criado.ok, true);
  assert.equal(sql(`select titulo || '|' || horario || '|' || local from public.eventos where id = ${lit(criado.id)}`), 'Culto de jovens|19:30|Templo sede');

  const editado = rpc(evento({ id: criado.id, titulo: '  Culto especial  ', data: '2027-04-02', area: areaId('Orla') }));
  assert.equal(editado.ok, true);
  assert.equal(sql(`select titulo || '|' || data || '|' || (editado_em is not null) from public.eventos where id = ${lit(criado.id)}`), 'Culto especial|2027-04-02|true');

  assert.deepEqual(rpc(`public.excluir_evento(${lit(SENHA)}, ${lit(criado.id)}::uuid)`), { ok: true });
  assert.equal(sql('select count(*) from public.eventos'), '0');
});

t('sem a senha certa nada é gravado nem apagado', () => {
  limparTentativas();
  assert.equal(rpc(evento({}, 'errada')).erro, 'senha_incorreta');
  assert.equal(sql('select count(*) from public.eventos'), '0');

  const { id } = rpc(evento());
  assert.equal(rpc(`public.excluir_evento('errada', ${lit(id)}::uuid)`).erro, 'senha_incorreta');
  assert.equal(rpc(`public.salvar_area('errada', null, 'Invasores', '#000000')`).erro, 'senha_incorreta');
  assert.equal(rpc(`public.excluir_area('errada', ${lit(areaId('Porto'))}::uuid)`).erro, 'senha_incorreta');
  assert.equal(sql('select count(*) from public.eventos'), '1');
  assert.equal(sql("select count(*) from public.areas where nome = 'Invasores'"), '0');
  sql('delete from public.eventos');
});

t('o banco confere os dados mesmo se o site for burlado', () => {
  limparTentativas();
  const invalidos = [
    { data: '2028-01-01' }, { data: '2026-12-31' },
    { horario: '25:00' }, { horario: '7:00' }, { horario: '19:30; drop table eventos' },
    { titulo: '' }, { titulo: '   ' }, { titulo: 'x'.repeat(81) }, { titulo: 'linha 1\nlinha 2' },
    { titulo: 'texto\u202Einvertido' }, { autor: null }, { local: 'y'.repeat(121) },
  ];
  for (const campos of invalidos) assert.equal(rpc(evento(campos)).erro, 'dados_invalidos', JSON.stringify(campos));
  assert.equal(rpc(evento({ area: '00000000-0000-0000-0000-000000000000' })).erro, 'area_inexistente');
  assert.equal(rpc(evento({ id: '00000000-0000-0000-0000-000000000000' })).erro, 'nao_encontrado');
  assert.equal(sql('select count(*) from public.eventos'), '0');
});

t('texto com código é guardado como texto comum (a tela escapa na exibição)', () => {
  limparTentativas();
  const { id } = rpc(evento({ titulo: `<img src=x onerror=alert(1)>` }));
  assert.equal(sql(`select titulo from public.eventos where id = ${lit(id)}`), '<img src=x onerror=alert(1)>');
  sql('delete from public.eventos');
});

t('áreas: criar, renomear, trocar cor, nome repetido e exclusão protegida', () => {
  limparTentativas();
  const nova = rpc(`public.salvar_area(${lit(SENHA)}, null, 'Louvor', '#16A34A')`);
  assert.equal(nova.ok, true);
  assert.equal(sql(`select ordem from public.areas where id = ${lit(nova.id)}`), '5');
  assert.equal(rpc(`public.salvar_area(${lit(SENHA)}, null, 'louvor', '#000000')`).erro, 'nome_repetido');
  assert.equal(rpc(`public.salvar_area(${lit(SENHA)}, null, 'Teatro', 'red')`).erro, 'dados_invalidos');
  assert.equal(rpc(`public.salvar_area(${lit(SENHA)}, null, 'Teatro', '#12345')`).erro, 'dados_invalidos');
  assert.equal(rpc(`public.salvar_area(${lit(SENHA)}, ${lit(nova.id)}::uuid, 'Louvor', '#B7301F')`).ok, true);
  assert.equal(sql(`select cor from public.areas where id = ${lit(nova.id)}`), '#B7301F');

  rpc(evento({ area: nova.id }));
  assert.equal(rpc(`public.excluir_area(${lit(SENHA)}, ${lit(nova.id)}::uuid)`).erro, 'area_em_uso');
  sql('delete from public.eventos');
  assert.equal(rpc(`public.excluir_area(${lit(SENHA)}, ${lit(nova.id)}::uuid)`).ok, true);
});

t('limite de tentativas: 10 erros bloqueiam o aparelho por 15 minutos', () => {
  limparTentativas();
  for (let i = 0; i < 10; i++) assert.equal(rpc(`public.entrar('chute-${i}')`, '203.0.113.7').erro, 'senha_incorreta');
  // Bloqueado: nem a senha certa entra a partir desse aparelho...
  assert.equal(rpc(`public.entrar(${lit(SENHA)})`, '203.0.113.7').erro, 'muitas_tentativas');
  assert.equal(rpc(evento(), '203.0.113.7').erro, 'muitas_tentativas');
  // ...mas a equipe, em outro aparelho, continua usando normalmente.
  assert.equal(rpc(`public.entrar(${lit(SENHA)})`, '198.51.100.2').ok, true);
  // Passados 15 minutos, o bloqueio acaba.
  sql("update privado.tentativas set em = now() - interval '16 minutes'");
  assert.equal(rpc(`public.entrar(${lit(SENHA)})`, '203.0.113.7').ok, true);
});

t('limite geral: 50 erros de vários aparelhos travam as tentativas', () => {
  limparTentativas();
  for (let i = 0; i < 50; i++) rpc(`public.entrar('chute')`, `192.0.2.${i}`);
  assert.equal(rpc(`public.entrar(${lit(SENHA)})`, '198.51.100.9').erro, 'muitas_tentativas');
  limparTentativas();
});

t('rodar o schema.sql de novo não apaga nem duplica nada', () => {
  limparTentativas();
  rpc(evento({ titulo: 'Continua aqui' }));
  psql(['-f', arquivo('schema.sql')]);
  assert.equal(sql("select count(*) from public.eventos where titulo = 'Continua aqui'"), '1');
  assert.equal(sql('select count(*) from public.areas'), '4');
  assert.equal(rpc(`public.entrar(${lit(SENHA)})`).ok, true);
});
