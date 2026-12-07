# Segurança

## Encontrou uma falha?

Obrigado por avisar! Por favor, **não abra uma issue pública**. Use a aba **Security → Report a vulnerability** deste repositório, ou fale comigo pelo [LinkedIn](https://www.linkedin.com/in/gustavo-blancoc). Respondo assim que possível.

## Como a agenda se protege

| Proteção | O que faz |
| --- | --- |
| Row Level Security | As tabelas só permitem leitura. Ninguém grava direto, nem com a chave pública |
| Permissões retiradas | Inserir, alterar e apagar foram tirados do papel público, como segunda trava |
| Funções com senha | A única forma de gravar. Conferem a senha, validam cada campo e só então gravam |
| Senha em bcrypt | O banco guarda só o hash, numa parte privada que o site não enxerga |
| Limite de tentativas | 10 erros em 15 min bloqueiam o aparelho; 50 erros no total travam as tentativas |
| Validação no banco | Data em 2027, horário, tamanhos, cor `#RRGGBB`, área existente, sem caracteres de controle |
| Escape de HTML | Tudo o que vem do banco aparece como texto, nunca como código (XSS) |
| Content Security Policy | Só código, estilos e fontes do próprio site; conexão externa só com o Supabase |
| Anti-clickjacking | `frame-ancestors 'none'`, `X-Frame-Options: DENY` e trava no JavaScript |
| Arquivo .ics seguro | Montado no aparelho, seguindo a RFC 5545, sem injeção de campos |
| Chave secreta bloqueada | O gerador do `config.js` recusa a chave `service_role` |
| Sem bibliotecas no site | Nenhuma dependência no navegador; ferramentas de teste verificadas com `npm audit` |
| CodeQL e Dependabot | Análise de segurança e aviso de atualizações, automáticos |
| Ações fixadas por SHA | As ferramentas do GitHub Actions estão presas a um commit exato |
| Testes automáticos | 18 testes das regras, 13 testes de ataque ao banco e 18 cenários no navegador (computador, Android e iPhone) |

## Avisos do Supabase que são esperados

O painel de segurança do Supabase (Security Advisor) mostra dois tipos de aviso que fazem parte do projeto:

- **"Public Can Execute SECURITY DEFINER Function"** nas funções `entrar`, `salvar_evento`, `excluir_evento`, `salvar_area` e `excluir_area`. Elas precisam ser chamadas pelo site, e cada uma confere a senha da equipe antes de fazer qualquer coisa.
- **"RLS Enabled No Policy"** nas tabelas de `privado`. É de propósito: RLS ligado e nenhuma regra significa que ninguém de fora lê nem grava nelas.

## Limites conhecidos

- **Plano gratuito do Supabase:** o banco pausa depois de 7 dias sem uso. O robô `manter-ativo.yml` abre a agenda duas vezes por semana para isso não acontecer.

- **A senha é compartilhada pela equipe.** Não há contas individuais: qualquer pessoa com a senha pode editar tudo. Para trocar a senha, rode `select privado.definir_senha('nova-senha');` no SQL Editor do Supabase.
- **O limite geral de tentativas** pode travar a edição da equipe por 15 minutos durante um ataque de força bruta. A consulta da agenda continua funcionando.
