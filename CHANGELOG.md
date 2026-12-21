# Histórico de versões

Todas as mudanças importantes da **Agenda Torre Forte 2027** ficam registradas aqui.
O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e as versões seguem o [Versionamento Semântico](https://semver.org/lang/pt-BR/):

- **MAIOR** (2.0.0): mudança que quebra algo que já funcionava, como o formato do banco
- **MENOR** (1.1.0): recurso novo, sem quebrar nada
- **CORREÇÃO** (1.0.1): conserto de erro

## [1.2.2] - 2026-12-21

### Corrigido
- O agendamento do GitHub não rodou nenhuma vez nas primeiras horas depois da mudança para "de hora em hora". Agora o próprio banco do Supabase visita a agenda pela API pública de hora em hora ([`supabase/manter-ativo.sql`](supabase/manter-ativo.sql)), e o robô do GitHub fica como reserva

## [1.2.1] - 2026-12-21

### Corrigido
- O Supabase pausou o banco em 21/12 mesmo com o robô visitando duas vezes por semana. O robô agora visita de hora em hora, lê as áreas e os eventos e tenta de novo antes de dar erro
- O robô reativa o próprio agendamento a cada visita, para o GitHub não desligá-lo depois de 60 dias sem mudanças no repositório

## [1.2.0] - 2026-12-07

### Adicionado
- Publicação automática: o Netlify publica sozinho cada mudança enviada ao GitHub
- Robô que visita a agenda duas vezes por semana, para o plano gratuito do Supabase não pausar o banco
- Versão do site no rodapé, com link para este histórico

### Alterado
- O site no ar passou a usar este código e o banco novo, com as mesmas áreas e cores da versão anterior
- Senha da equipe trocada

### Removido
- Funções antigas do banco, que ficaram sem uso (menos portas abertas)

### Segurança
- Caracteres invisíveis escritos como códigos (`​`) no código-fonte, para não ficarem escondidos na leitura
- Avisos esperados do painel de segurança do Supabase explicados no SECURITY.md

## [1.1.0] - 2026-12-07

### Adicionado
- Ícone da torre e nome "Agenda" ao adicionar à Tela de Início do iPhone e do Android
- Abertura em tela cheia, como um aplicativo

## [1.0.0] - 2026-12-07

### Adicionado
- Código completo no GitHub, sem framework: calendário de 2027, áreas com cores, feriados, painel do dia, mapa e salvar no calendário (.ics, Google e Outlook)
- Banco com Row Level Security: leitura pública e gravação só por funções que conferem a senha (bcrypt), validam os dados e limitam tentativas
- CSP sem `unsafe-inline`, cabeçalhos de segurança e fontes guardadas no projeto
- Testes das regras, testes de ataque ao banco num PostgreSQL de verdade e testes no navegador (computador, Android e iPhone)
- GitHub Actions, CodeQL, Dependabot e README explicativo

## Antes do GitHub

### [0.2] - 2026-11-13
- Primeira versão no Netlify, aberta para qualquer pessoa sem login, com banco no Supabase e edição em `/editar` com senha

### [0.1] - 2026-11-13
- Primeira versão, com link de edição e link só de visualização

[1.2.2]: https://github.com/Gustavoblancoc/agenda-torre-forte-2027/compare/8b78d05...main
[1.2.1]: https://github.com/Gustavoblancoc/agenda-torre-forte-2027/compare/37fe8a8...8b78d05
[1.2.0]: https://github.com/Gustavoblancoc/agenda-torre-forte-2027/compare/a096b4f...37fe8a8
[1.1.0]: https://github.com/Gustavoblancoc/agenda-torre-forte-2027/compare/45a4bc3...a096b4f
[1.0.0]: https://github.com/Gustavoblancoc/agenda-torre-forte-2027/tree/45a4bc3
