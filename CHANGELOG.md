# Histórico de versões

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e as versões seguem o [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [1.0.0] - 2026-12-07

### Adicionado
- Calendário de 2027 com abas dos meses, legenda de áreas com cores e feriados nacionais
- Painel do dia com local, link para o mapa e botões para salvar no calendário (iPhone, Google e Outlook)
- Modo edição em `/editar`, protegido pela senha da equipe
- Banco no Supabase com Row Level Security e funções que conferem senha e dados
- Limite de tentativas de senha por aparelho e geral
- Fontes guardadas no projeto, CSP restritiva e cabeçalhos de segurança no Netlify
- Testes das regras, testes de ataque ao banco num PostgreSQL de verdade e testes no navegador
- GitHub Actions, CodeQL e Dependabot
