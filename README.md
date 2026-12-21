<p align="center">
  <img src="public/icone.svg" width="72" alt="Ícone da Agenda Torre Forte">
</p>

<h1 align="center">Agenda Torre Forte 2027</h1>

<p align="center">
  Calendário compartilhado dos eventos de 2027 da juventude Torre Forte.<br>
  Qualquer pessoa consulta pelo celular; só a equipe, com senha, adiciona e edita.
</p>

<p align="center">
  <a href="https://agenda-torre-forte-2027.netlify.app"><img src="https://img.shields.io/badge/ver%20a%20agenda-B7301F?style=for-the-badge&logo=netlify&logoColor=white" alt="Ver a agenda"></a>
  <a href="https://github.com/Gustavoblancoc/agenda-torre-forte-2027/actions/workflows/testes.yml"><img src="https://github.com/Gustavoblancoc/agenda-torre-forte-2027/actions/workflows/testes.yml/badge.svg" alt="Testes"></a>
  <a href="https://github.com/Gustavoblancoc/agenda-torre-forte-2027/actions/workflows/codeql.yml"><img src="https://github.com/Gustavoblancoc/agenda-torre-forte-2027/actions/workflows/codeql.yml/badge.svg" alt="Análise de segurança"></a>
  <img src="https://img.shields.io/badge/licen%C3%A7a-MIT-7E5210?style=flat-square" alt="Licença MIT">
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/vers%C3%A3o-1.2.2-B7301F?style=flat-square" alt="Versão 1.2.2"></a>
</p>

<p align="center">
  <img src="docs/computador.png" alt="Agenda no computador, mês de março com eventos coloridos por área" width="100%">
</p>

<p align="center"><sub>Os eventos dos prints são de exemplo.</sub></p>

<details>
<summary><b>🇺🇸 English summary</b></summary>
<br>

A shared 2027 events calendar for a church youth community. It's a static, framework-free site (vanilla JavaScript ES modules) hosted on Netlify, backed by **Supabase/PostgreSQL**.

- **Public read, password-protected writes:** Row Level Security allows anyone to read; no role can write to the tables directly. Every write goes through `SECURITY DEFINER` functions that check a bcrypt-hashed team password, validate every field and rate-limit wrong attempts (per client and globally).
- **Defense in depth on the client:** strict CSP (no inline scripts or styles, `connect-src` limited to Supabase), HTML escaping of all data, re-validation of everything coming from the database, anti-clickjacking, self-hosted fonts and RFC 5545-compliant `.ics` files built on the device.
- **Tested:** unit tests (`node:test`), database security tests against a real PostgreSQL (attacking as the `anon` role), and Playwright end-to-end tests on desktop Chrome, Android and iOS Safari, plus CodeQL on every push.

</details>

---

## 💡 Por que este projeto existe

Os eventos da juventude ficavam espalhados em grupos de WhatsApp, e ninguém sabia ao certo o que ia acontecer no mês. Cada área (Culto, Congresso, Orla, Porto…) divulgava as suas datas por conta própria, e era comum marcar duas coisas no mesmo dia.

A **Agenda Torre Forte** junta tudo num só calendário: cada área tem a sua cor, qualquer pessoa consulta pelo celular sem precisar de conta, e só a equipe, com a senha, mexe nos eventos.

## ✨ O que ela faz

| Recurso | Como funciona |
| --- | --- |
| 📅 **Ano inteiro de 2027** | Abas com os 12 meses, com o número de eventos de cada mês ao lado do nome |
| 🎨 **Cores por área** | Cada área tem uma cor. Toque numa área da legenda para mostrar ou esconder os eventos dela |
| 🇧🇷 **Feriados de 2027** | Feriados nacionais em vermelho; pontos facultativos (Carnaval, Corpus Christi) e datas religiosas (Páscoa) em dourado |
| 📍 **Local com mapa** | Cada evento tem endereço com botão "Abrir no mapa": Mapas da Apple no iPhone, Google Maps nos outros |
| 💬 **Local "em breve"** | Quando o local ainda não está definido, uma opção avisa que a informação sai no WhatsApp da Juventude |
| 🗓️ **Salvar no meu calendário** | Botões para iPhone (arquivo .ics com lembrete de 1 hora antes), Google Agenda e Outlook |
| ✏️ **Modo edição com senha** | Em `/editar`, a equipe entra com a senha e adiciona, edita, muda de data e exclui eventos e áreas |
| 🔄 **Sempre atualizada** | A agenda busca novidades a cada minuto e quando você volta para a aba |
| 📱 **Feita para o celular** | No celular, cada dia mostra bolinhas com as cores dos eventos; o detalhe abre num painel lateral. Pode ser adicionada à Tela de Início, com o ícone da torre e o nome "Agenda" |
| 🌙 **Modo escuro** | Segue o tema do aparelho |
| ♿ **Acessível** | Funciona pelo teclado, com leitor de tela e no modo de alto contraste do Windows |

<table>
  <tr>
    <td width="34%" valign="top"><img src="docs/celular.png" alt="Agenda no celular, com bolinhas coloridas nos dias com eventos"></td>
    <td width="66%" valign="top">
      <img src="docs/dia.png" alt="Painel de um dia com dois eventos, endereço e botões para salvar no calendário">
      <br><br>
      <img src="docs/edicao-escuro.png" alt="Modo edição no tema escuro, com o formulário de novo evento">
    </td>
  </tr>
</table>

## 🏗️ Como funciona por dentro

```
 Celular / computador                    Netlify                     Supabase (PostgreSQL)
┌──────────────────────┐   HTTPS   ┌──────────────────┐   HTTPS   ┌─────────────────────────────┐
│ index.html + JS + CSS│ ◄──────── │ site estático    │           │ tabelas: areas, eventos     │
│ (sem framework)      │           │ (pasta public/)  │           │  └ RLS: leitura pública     │
│                      │ ──────────────────────────────────────►  │ funções com senha:          │
│ lê:   GET /areas     │                                          │  entrar, salvar_evento,     │
│ grava: POST /rpc/... │                                          │  excluir_evento, salvar_area│
└──────────────────────┘                                          │  excluir_area               │
                                                                  │ privado: senha (bcrypt) e   │
                                                                  │  registro de tentativas     │
                                                                  └─────────────────────────────┘
```

- **Não existe servidor próprio.** O Netlify só entrega os arquivos da pasta `public/`. O navegador conversa direto com o Supabase.
- **Ler é livre, gravar exige senha.** A chave que vai para o site é a pública (`anon`): com ela dá para ler a agenda e chamar as funções de gravação, mas cada função confere a senha da equipe antes de fazer qualquer coisa.
- **A senha nunca fica no código.** No banco fica só o "resumo" bcrypt dela. No celular de quem edita, ela fica guardada só na aba aberta e some quando a aba é fechada.

## 🛡️ Inspeção de segurança

Uma agenda pública com senha é um alvo fácil se for feita sem cuidado. Esta é a lista do que foi verificado, **o risco** que cada item evita e **como** a agenda se protege. Toque em cada item para ver a explicação.

<details>
<summary><b>Gravação direta no banco (alguém de fora apagar tudo)</b></summary>
<br>

**O risco:** a chave do Supabase que vai para o site é pública. Sem proteção, qualquer pessoa poderia usá-la para apagar ou alterar todos os eventos.

**A proteção, em três travas:**
1. **Row Level Security (RLS)** ligado nas tabelas, com uma única regra: leitura liberada;
2. as permissões de inserir, alterar e apagar foram **retiradas** do papel público, mesmo que alguém crie uma regra por engano no painel;
3. a única forma de gravar é pelas **funções do banco**, que conferem a senha antes de qualquer coisa.

**Como foi testado:** os testes entram no banco como visitante (`anon`) e tentam `insert`, `update`, `delete` e `truncate` direto nas tabelas. Todos são recusados.

</details>

<details>
<summary><b>Senha guardada de forma segura</b></summary>
<br>

**O risco:** se a senha ficasse escrita no código, no site ou no banco, qualquer pessoa poderia lê-la.

**A proteção:** o banco guarda só o **hash bcrypt** da senha (um "resumo" que não dá para desfazer), numa parte privada (`privado`) que o site nem enxerga. A senha precisa ter pelo menos 10 caracteres. No aparelho de quem edita, ela fica no `sessionStorage`: só naquela aba, e some ao fechá-la.

</details>

<details>
<summary><b>Chutar a senha (força bruta)</b></summary>
<br>

**O risco:** um robô tentar milhares de senhas até acertar.

**A proteção:** cada erro fica registrado. Depois de **10 erros em 15 minutos** vindos do mesmo aparelho, ele é bloqueado, e nem a senha certa entra por ele até o tempo passar. Para quem tenta despistar trocando de endereço, existe um **limite geral de 50 erros em 15 minutos**.

**A escolha consciente:** o limite geral pode travar a edição da equipe por 15 minutos durante um ataque. Para uma agenda, isso é melhor do que deixar a senha ser descoberta. A consulta da agenda nunca é afetada.

</details>

<details>
<summary><b>Dados inválidos mesmo burlando o site</b></summary>
<br>

**O risco:** alguém chamar as funções direto, sem passar pela tela, para gravar datas impossíveis, textos gigantes ou com quebras de linha escondidas.

**A proteção:** o banco confere **tudo de novo**, independentemente do site: data dentro de 2027, horário no formato 00:00 a 23:59, tamanho máximo de cada texto, cor no formato `#RRGGBB`, área existente e recusa de caracteres de controle e de inversão de texto (usados para disfarçar conteúdo). Há ainda regras (`check`) nas próprias tabelas.

</details>

<details>
<summary><b>Código malicioso no título de um evento (XSS)</b></summary>
<br>

**O risco:** alguém da equipe, ou quem descobrisse a senha, escrever `<script>` ou `<img onerror=...>` no título, para o código rodar no celular de todo mundo que abre a agenda.

**A proteção, em duas camadas:**
1. tudo o que vem do banco é **escapado** antes de entrar na página, então aparece como texto comum;
2. mesmo que algo escapasse, a **Política de Segurança de Conteúdo (CSP)** proíbe o navegador de rodar qualquer código que não seja um arquivo do próprio site.

**Como foi testado:** um teste cadastra eventos e áreas com código malicioso e confere que eles aparecem como texto e não rodam. Desligando o escape de propósito, a CSP bloqueia o ataque e o teste falha, como esperado.

</details>

<details>
<summary><b>Política de Segurança de Conteúdo (CSP)</b></summary>
<br>

**O que é:** uma regra que diz ao navegador de onde a página pode carregar código, estilos, fontes e imagens, e com quem pode conversar.

**Como está configurada:** no modo mais fechado possível. Scripts, estilos e fontes só vêm do próprio site, sem `unsafe-inline` nem `unsafe-eval`. A única conexão externa permitida é com o Supabase. Até as cores das áreas são aplicadas pelo JavaScript, porque a CSP proíbe estilos escritos dentro do HTML. Um teste confere que a CSP é a mesma no Netlify, no servidor local e na página.

</details>

<details>
<summary><b>Abrir a agenda escondida em outro site (clickjacking)</b></summary>
<br>

**O risco:** um site malicioso exibir a agenda invisível por cima de outro botão, para a pessoa clicar sem perceber.

**A proteção:** os cabeçalhos `frame-ancestors 'none'` e `X-Frame-Options: DENY` proíbem exibir a agenda dentro de outro site, e o próprio JavaScript se recusa a funcionar nessa situação.

</details>

<details>
<summary><b>Arquivo de calendário (.ics) adulterado</b></summary>
<br>

**O risco:** um título com quebra de linha criar campos falsos no arquivo de calendário, como um anexo ou um link.

**A proteção:** o arquivo é montado **no próprio aparelho**, sem nenhum serviço de fora, seguindo o padrão RFC 5545: quebras de linha viram espaço, `;`, `,` e `\` são escapados e linhas longas são dobradas. Os testes tentam injetar um campo `ATTACH` e conferem que ele não aparece.

</details>

<details>
<summary><b>Chave secreta publicada por engano</b></summary>
<br>

**O risco:** o Supabase tem duas chaves: a pública (`anon`) e a secreta (`service_role`), que ignora todas as regras. Colocar a secreta no site daria acesso total ao banco.

**A proteção:** nenhuma chave fica no código. O Netlify gera o `config.js` na hora de publicar, a partir das variáveis de ambiente, e o gerador **se recusa** a continuar se receber a chave `service_role`. Há um teste para isso.

</details>

<details>
<summary><b>Privacidade de quem consulta</b></summary>
<br>

**O cuidado:** a agenda não usa cookies, não tem rastreador nem análise de visitas, e as fontes ficam guardadas no próprio projeto, em vez de vir do Google. Os links de mapa e calendário só abrem quando a pessoa toca neles, e o navegador não envia de qual página a pessoa veio (`Referrer-Policy: no-referrer`).

</details>

<details>
<summary><b>Ferramentas e bibliotecas</b></summary>
<br>

**O cuidado:** o site não usa nenhuma biblioteca, nem mesmo a do Supabase: as chamadas são feitas com `fetch`, o que diminui o que pode dar errado. As ferramentas de teste são verificadas com `npm audit` a cada mudança, o **Dependabot** avisa toda semana se sair versão nova, e as ações do GitHub estão fixadas pelo SHA do commit, que não pode ser trocado por um invasor.

</details>

<details>
<summary><b>Análise automática do GitHub (CodeQL)</b></summary>
<br>

A ferramenta de segurança do GitHub lê o código procurando padrões de falhas conhecidas, como XSS e injeção. Roda a cada mudança e toda semana, com o conjunto de regras mais rigoroso (`security-extended`).

</details>

## 🧪 Testes

São três tipos de teste, que rodam sozinhos no GitHub a cada mudança:

**1. Testes das regras (19 testes).** Conferem sem abrir a tela: o ícone e o nome na Tela de Início, datas impossíveis, horários, limpeza de texto, escape contra XSS, cores, contraste do texto sobre a cor da área, feriados de 2027, links de mapa e calendário com a conversão de fuso horário, o arquivo .ics, os cabeçalhos de segurança e a recusa da chave secreta.

**2. Testes do banco de dados (13 testes).** Rodam o `schema.sql` num **PostgreSQL de verdade** e atacam como visitante: tentam gravar direto nas tabelas, ler a senha, chamar as funções privadas, gravar sem senha, mandar dados inválidos e chutar a senha até ser bloqueado. Também conferem que rodar o arquivo de novo não apaga nada.

**3. Testes de ponta a ponta (18 cenários).** Abrem a agenda num navegador de verdade, com um banco simulado, e fazem o que uma pessoa faria: consultar, esconder áreas, entrar com senha errada e certa, adicionar, editar, mudar a data, excluir com confirmação, criar áreas, baixar o .ics, ficar sem internet e ter a senha trocada no meio do uso. Cada cenário roda em **três aparelhos**: computador (Chrome), celular Android (Chrome) e **iPhone (Safari)**. Em todos eles, qualquer erro de JavaScript ou bloqueio da CSP faz o teste falhar.

## 🛠️ Tecnologias

| Tecnologia | Para que foi usada |
| --- | --- |
| **HTML, CSS e JavaScript** (módulos ES) | O site inteiro, sem framework e sem biblioteca |
| **Supabase** (PostgreSQL) | Banco de dados, com Row Level Security e funções em PL/pgSQL |
| **pgcrypto** (bcrypt) | Guardar a senha da equipe de forma segura |
| **Netlify** | Hospedagem, cabeçalhos de segurança e geração do `config.js` |
| **Node.js** (`node:test`) | Testes das regras e do banco |
| **Playwright** | Testes no navegador, no computador, no Android e no iPhone |
| **GitHub Actions**, **CodeQL** e **Dependabot** | Testes, análise de segurança e atualizações automáticas |

## 📁 Como o código está organizado

```
agenda-torre-forte-2027/
├── public/                  # tudo o que vai para o ar
│   ├── index.html           # estrutura da página e da tela de entrada
│   ├── css/estilo.css       # visual, celular, modo escuro e alto contraste
│   ├── js/nucleo.js         # regras puras: datas, feriados, limpeza de texto, calendário
│   ├── js/api.js            # conversa com o Supabase (leitura e funções com senha)
│   ├── js/app.js            # tela: calendário, painel do dia, áreas e entrada
│   └── fontes/              # EB Garamond e Manrope, guardadas no projeto
├── supabase/
│   ├── schema.sql           # tabelas, RLS e funções (rode no SQL Editor)
│   └── papeis-de-teste.sql  # só para os testes: imita os papéis do Supabase
├── scripts/
│   ├── config.mjs           # gera o config.js a partir das variáveis de ambiente
│   ├── servidor.mjs         # servidor local com as mesmas regras do Netlify
│   └── cabecalhos.mjs       # cabeçalhos de segurança
├── test/                    # testes das regras e do banco
├── e2e/                     # testes no navegador e o banco simulado
├── netlify.toml             # configuração do Netlify
└── .github/                 # testes automáticos, CodeQL e Dependabot
```

## 🚀 Como publicar a sua própria agenda

<details>
<summary><b>Passo a passo (Supabase + Netlify)</b></summary>
<br>

1. **Crie um projeto no [Supabase](https://supabase.com).** Em **SQL Editor**, cole o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**.
2. **Defina a senha da equipe**, no mesmo SQL Editor (mínimo de 10 caracteres):
   ```sql
   select privado.definir_senha('uma-senha-forte-aqui');
   ```
   Para trocar a senha depois, é só rodar o mesmo comando com a senha nova. Quem estiver editando volta para a tela de entrada na próxima ação.
3. **Pegue o endereço e a chave pública** em **Project Settings → API**: o *Project URL* e a chave `anon` (ou *publishable*). **Nunca** use a `service_role`.
4. **No [Netlify](https://netlify.com)**, importe este repositório e, em **Site configuration → Environment variables**, crie:
   - `SUPABASE_URL` = o Project URL
   - `SUPABASE_ANON_KEY` = a chave `anon`
5. Publique. A agenda fica em `https://seu-site.netlify.app`, e a edição em `/editar`.
6. Com o Netlify ligado ao GitHub, cada mudança enviada para a branch `main` vai para o ar sozinha.
7. No plano gratuito, o Supabase pausa o banco quando ele passa 7 dias sem "atividade suficiente". Duas proteções evitam isso:
   - **No próprio Supabase (principal):** rode [`supabase/manter-ativo.sql`](supabase/manter-ativo.sql) no SQL Editor, trocando o id do projeto e a chave `anon`. O banco passa a visitar a agenda pela API pública de hora em hora. Para conferir: `select jobname, status, start_time from cron.job_run_details join cron.job using (jobid) order by start_time desc limit 5;`
   - **No GitHub (reserva):** o robô [`manter-ativo.yml`](.github/workflows/manter-ativo.yml) também tenta visitar de hora em hora e reativa o próprio agendamento a cada visita. O agendamento do GitHub atrasa ou pula horários, por isso ele é só a reserva. Para conferir, abra **Actions → Manter o banco ativo**. Se você mudar o endereço do site, troque-o nesse arquivo.

</details>

## ▶️ Como rodar no seu computador

```bash
git clone https://github.com/Gustavoblancoc/agenda-torre-forte-2027.git
cd agenda-torre-forte-2027
npm install

# conecta ao seu projeto do Supabase
SUPABASE_URL=https://xxxx.supabase.co SUPABASE_ANON_KEY=eyJ... npm run config
npm start                    # abre em http://127.0.0.1:4173

npm test                     # regras (e banco, se houver PostgreSQL: defina PGHOST)
npx playwright test          # testes no navegador
```

## 👤 Autor

Feito por **Gustavo Blanco** para a juventude Torre Forte.

[![LinkedIn](https://img.shields.io/badge/LinkedIn-Gustavo%20Blanco-0A66C2?style=flat-square&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/gustavo-blancoc)
[![GitHub](https://img.shields.io/badge/GitHub-Gustavoblancoc-181717?style=flat-square&logo=github&logoColor=white)](https://github.com/Gustavoblancoc)

## 🗒️ Histórico de versões

| Versão | Data | O que mudou |
| --- | --- | --- |
| **1.2.2** | 21/12/2026 | O próprio banco visita a agenda de hora em hora; o robô do GitHub vira reserva |
| **1.2.1** | 21/12/2026 | Robô que mantém o banco ativo passa a visitar a agenda de hora em hora |
| **1.2.0** | 07/12/2026 | Site no ar com este código e o banco novo, publicação automática pelo GitHub e robô que mantém o banco ativo |
| **1.1.0** | 07/12/2026 | Ícone da torre e nome "Agenda" na Tela de Início do celular |
| **1.0.0** | 07/12/2026 | Código completo no GitHub, banco com RLS e funções com senha, testes e CI |
| 0.2 | 13/11/2026 | Primeira versão no Netlify, com Supabase e edição em `/editar` |
| 0.1 | 13/11/2026 | Primeira versão, com link de edição e link só de visualização |

Os detalhes de cada versão estão no [CHANGELOG.md](CHANGELOG.md). A versão atual também aparece no rodapé da agenda.

## 📄 Licença

[MIT](LICENSE). As fontes EB Garamond e Manrope seguem a [SIL Open Font License](public/fontes/).
