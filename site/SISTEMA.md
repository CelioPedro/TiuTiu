# TIU 26 — Sistema (área do tutor + painel da equipe)

**Cliente:** clínica veterinária + petshop que ainda não usa nenhum sistema.
**Formato:** site que funciona como app no celular (PWA: instala na tela inicial, abre em tela cheia, recebe aviso). Sem app nas lojas por enquanto.
**Identidade:** a mesma da landing (cores, fontes, ilustrações, tom de voz), para parecer a mesma marca.

> **Decisão de 2026-12-01: protótipo com dados simulados.** Por enquanto não há banco nem servidor. O app inteiro funciona com dados de exemplo guardados no navegador, e o login é simulado (código fixo 123456). Se o projeto for para frente, entra o Supabase.
>
> - **O que muda:** só a camada de dados (`src/lib/dados.ts` e `src/lib/autenticacao.ts`).
> - **O que já está pronto:** as tabelas e as regras de acesso, escritas e testadas em `supabase/migrations/`.
> - **WhatsApp (S4):** vira simulado. Ver as mensagens na tela, sem enviar de verdade.

## Visão geral

O sistema tem duas portas de entrada, que usam os mesmos dados:

| | Quem usa | Para quê |
|---|---|---|
| **Área do tutor** (`app.tiu26.com.br`) | clientes | cadastrar os pets, agendar, remarcar, receber lembretes e, nas etapas seguintes, acompanhar o banho, ver vacinas e exames |
| **Painel da equipe** (`app.tiu26.com.br/equipe`) | recepção, veterinários, tosadores, dono | ver e montar a agenda, cadastrar clientes que ligam ou chegam no balcão, atualizar o status dos atendimentos |

A landing atual continua como está. Os botões "Agendar" dela passam a levar para a área do tutor.

## Etapas

| Etapa | Entrega | Por quê nesta ordem |
|---|---|---|
| **1 — Base** | contas, clientes e pets, serviços e preços, agenda da equipe, agendamento online, lembretes no WhatsApp | sem agenda nada mais funciona; a clínica começa a usar no dia a dia |
| **2 — Diferencial** | acompanhamento do banho/tosa ao vivo com fotos, carteirinha de vacinas com lembretes de reforço, pesquisa de satisfação | é o que faz o tutor falar da TIU 26; depende da equipe já usar o painel |
| **3 — Operação completa** | prontuário eletrônico, termos de consentimento, hotel e creche, loja com recompra de ração, Pix/cartão, planos por assinatura, financeiro | mais regras e mais integrações; só depois que a base está estável |

Este documento detalha a **etapa 1**. O modelo de dados já prevê as etapas 2 e 3 para não precisar refazer nada.

---

# Etapa 1 — Base

## Perfis e permissões

| Perfil | Vê | Faz |
|---|---|---|
| **Tutor** | só os próprios pets e agendamentos | cadastra pets, agenda, remarca e cancela dentro da regra |
| **Recepção** | agenda de todos, clientes, pets | agenda por telefone/balcão, confirma, encaixa, marca falta, cadastra cliente |
| **Profissional** (veterinário, tosador, banhista) | a própria agenda do dia | muda o status do atendimento (chegou → em atendimento → pronto) |
| **Administrador** (dono) | tudo | configura serviços, preços, horários, profissionais, regras; vê relatórios |

As permissões ficam no banco (regras por linha do Supabase), não só na tela: um tutor nunca consegue ler dados de outro, mesmo mexendo no navegador.

## Telas

**Área do tutor**
1. Entrar: número do WhatsApp → código de 6 dígitos (sem senha). Primeira vez: nome, e-mail opcional, aceite dos termos e da política de privacidade.
2. Meus pets: lista com foto; adicionar/editar pet (nome, espécie, raça, porte, nascimento, sexo, castrado, pelagem, observações como "tem medo de secador").
3. Agendar, em 4 passos: serviço → pet → dia e horário livres (com profissional, se o serviço permitir escolher) → revisão com preço estimado e confirmação.
4. Meus agendamentos: próximos e passados; remarcar ou cancelar até o limite da regra; "adicionar à agenda do celular".
5. Perfil: dados, telefone, endereço (para o táxi dog depois), sair, excluir conta.

**Painel da equipe**
1. Agenda: visão do dia (colunas por profissional) e da semana; arrastar para remarcar; cores por status; botão de encaixe.
2. Novo agendamento (recepção): busca cliente por nome/telefone ou cadastra na hora, escolhe pet, serviço e horário.
3. Detalhe do atendimento: dados do pet e do tutor, observações, histórico de visitas, botões de status, botão "chamar no WhatsApp".
4. Clientes e pets: busca, ficha, histórico.
5. Configurações (admin): serviços, duração e preço por porte, profissionais e o que cada um faz, horário de funcionamento, feriados e bloqueios, regras de antecedência e cancelamento, textos das mensagens.
6. Resumo do dia (admin): atendimentos, faltas, cancelamentos, faturamento previsto.

## Regras de agendamento

- **Duração e preço por porte** (mini, pequeno, médio, grande, gigante) e, no banho/tosa, por pelagem (curta, longa). Ex.: banho em porte grande de pelo longo = 90 min.
- **Horários livres** = horário de funcionamento − bloqueios − atendimentos já marcados, para cada profissional habilitado no serviço. Intervalo de 15 min entre atendimentos (configurável).
- **Antecedência mínima** para agendar online (ex.: 2 h) e **limite para cancelar/remarcar** pelo app (ex.: até 12 h antes). Depois disso, só falando com a recepção.
- **Consulta de urgência não é agendada online:** o app mostra o botão "é urgente? fale agora" com o WhatsApp da clínica.
- **Dois agendamentos nunca ocupam o mesmo horário do mesmo profissional:** a regra é garantida no banco, não só na tela, para dois tutores não pegarem o mesmo horário ao mesmo tempo.
- **Status:** agendado → confirmado → chegou → em atendimento → pronto → finalizado; ou cancelado / faltou. Cada mudança fica registrada com quem fez e quando.

## Mensagens no WhatsApp

| Quando | Mensagem |
|---|---|
| ao agendar | confirmação com dia, hora, serviço, pet e link para remarcar |
| 24 h antes | lembrete com botões "Confirmo" / "Preciso remarcar" (o "Confirmo" muda o status sozinho) |
| status "pronto" | "O Thor está pronto e cheiroso, pode vir buscar!" |
| cancelamento pela clínica | aviso com link para escolher outro horário |
| login | código de acesso |

Usa a API oficial do WhatsApp (Meta). As mensagens que a clínica envia primeiro precisam de modelos aprovados pela Meta.

## Tecnologia

| Parte | Escolha | Por quê |
|---|---|---|
| App | React + TypeScript + Vite, PWA | mesma base de build da landing; instala no celular |
| Banco, login, arquivos, tempo real | Supabase (Postgres) | regras de acesso por linha, login por telefone, fotos (etapa 2) e status ao vivo sem manter servidor |
| Tarefas agendadas e integrações | Edge Functions do Supabase | lembretes de 24 h, envio pelo WhatsApp, respostas dos botões |
| WhatsApp | WhatsApp Cloud API (Meta) | oficial, sem risco de bloqueio do número |
| Hospedagem | Vercel ou Netlify | deploy automático; landing e app no mesmo domínio |
| Código | pasta `app/`, ao lado da landing (`site/`), no mesmo repositório | a landing continua independente |

## Modelo de dados

```
clinica            configurações gerais, horário de funcionamento, regras
membros_equipe     usuário + perfil (recepção, profissional, admin) + especialidades
tutores            usuário + nome, telefone, e-mail, endereço, aceite LGPD (data/versão)
pets               tutor, nome, espécie, raça, porte, pelagem, nascimento, sexo, castrado, observações, foto
servicos           nome, categoria (clínica / estética / hotel), agendável online?, escolhe profissional?
servico_variacoes  serviço × porte × pelagem → duração e preço
profissional_servicos  quem faz o quê
bloqueios          profissional (ou clínica toda), início, fim, motivo (folga, feriado, reunião)
agendamentos       pet, serviço/variação, profissional, início, fim, status, origem (app / recepção), preço previsto, observações
agendamento_eventos  histórico de status: quem, quando, de → para
mensagens          fila e registro do WhatsApp: modelo, destino, status de entrega, resposta
-- etapa 2: fotos_atendimento, vacinas, pesquisas
-- etapa 3: prontuarios, prescricoes, termos, hospedagens, produtos, pedidos, pagamentos, assinaturas
```

## LGPD e segurança

- Termos de uso e política de privacidade aceitos no cadastro (guarda a data e a versão).
- Tutor pode baixar os próprios dados e excluir a conta.
- Equipe só acessa o que o perfil permite; ações registradas.
- Dados de saúde (etapa 3) com acesso só para veterinários.
- Backup diário do banco (o plano pago do Supabase faz).

## Fases da etapa 1

| Fase | Entrega | Pronto quando |
|---|---|---|
| **S0 — Fundação** | projeto `app/`, identidade visual da landing, PWA, Supabase, perfis e regras de acesso, deploy de teste | abre no celular, instala, e um tutor de teste não vê dados de outro |
| **S1 — Cadastros** | login por código, tutores e pets, configurações da clínica (serviços, preços, profissionais, horários) | admin cadastra a clínica inteira; tutor cadastra os pets |
| **S2 — Agenda da equipe** | agenda dia/semana, novo agendamento pela recepção, status, bloqueios | a recepção consegue trabalhar um dia inteiro só pelo painel |
| **S3 — Agendamento do tutor** | horários livres, agendar, remarcar, cancelar, regras | tutor agenda sozinho e aparece na hora na agenda da equipe |
| **S4 — WhatsApp** | confirmação, lembrete com botões, "pronto para buscar", código de login | mensagens chegam e o "Confirmo" atualiza a agenda |
| **S5 — Lançamento** | testes com a equipe, ajustes, ligar os botões da landing, domínio, treinamento | clínica usando de verdade |

Cada fase termina com testes automatizados das regras (principalmente horários livres e permissões) e uma demonstração no navegador.

## Status

- **S0 concluída** (2026-12-01), em `../app`:
  - React 19 + TypeScript + Vite 8 + PWA (manifesto, ícones, funciona sem internet). Roda em http://localhost:5228.
  - **Identidade:** as mesmas cores da landing. Fontes livres com acentos: Anton nos títulos e Inter no texto (a fonte de teste da landing não tem acentos).
  - **Banco** (`supabase/migrations/20261201000000_base.sql`): clínica, equipe (recepção/profissional/admin), tutores (podem existir sem conta) e pets, com as regras de acesso (RLS) e as travas: o tutor não troca o próprio telefone nem a conta vinculada.
  - **Testes:** 18 de permissões rodando num Postgres embutido (PGlite), mais 14 de telefone. Prova contrária feita: desligando o RLS de pets, 5 testes falham.
  - **Telas:** entrar por WhatsApp + código, início do tutor (pets) e painel da equipe (agenda vazia + contadores), testadas no celular e no computador.
  - **Reestruturação para dados simulados** (mesmo dia, a pedido):
    - **Camada de dados:** banco simulado em `src/lib/demo/banco.ts`, com a clínica e os tutores dos depoimentos da landing. O login é simulado, com código 123456 e atalhos por perfil. As regras de acesso ficam em `src/lib/dados.ts`.
    - **Supabase:** o cliente foi tirado do app. O SQL e os testes do banco foram mantidos para depois.
    - **Testes:** 42 passando (10 da camada simulada, com prova contrária feita, 18 do SQL e 14 de telefone).
    - **Conferido no navegador:** código errado, entrada da Paula vendo só os 3 gatos, sessão mantida depois de recarregar e a Bia no painel sem o item de configurações.

- **S1 concluída** (2026-12-01), com dados simulados:
  - **Tutor:**
    - primeiro acesso com nome e aceite dos termos, inclusive para quem a recepção já tinha cadastrado;
    - cadastrar, editar e remover pets: espécie, raça, porte e pelagem (só para cães e gatos), sexo, nascimento com idade calculada, castrado e observações como "tem medo de secador";
    - perfil com **baixar meus dados** e **excluir minha conta** (LGPD);
    - rascunho dos termos em `/termos`.
  - **Recepção:**
    - clientes com busca por nome (com ou sem acento), telefone ou nome do pet;
    - novo cliente, que leva direto ao cadastro do pet;
    - ficha com botão "Chamar" no WhatsApp e o aviso "ainda não entrou no app";
    - telefone repetido é recusado, dizendo de quem é o número.
  - **Dona (admin):**
    - **serviços** com duração e preço igual para todos, por porte, ou por porte e pelagem (tabela editável);
    - define se o cliente agenda pelo app, se escolhe o profissional e quem faz cada serviço;
    - **equipe** com função e acesso liberado ou cortado; ela não consegue tirar o próprio acesso;
    - **horários** por dia da semana, com validação;
    - **dados da clínica**.
  - **Dados de exemplo:** 7 serviços com preços reais de mercado. O topo do app mostra o horário calculado ("Seg a sáb · 8h–20h"), ou o horário de hoje quando os dias variam.
  - **Banco futuro em dia:**
    - migração `20261201000100_cadastros.sql`: horários, serviços, variações de preço, quem faz o quê, `vincular_minha_conta()` (liga a conta ao cadastro pelo telefone) e `excluir_minha_conta()`;
    - a equipe passou a ter telefone próprio na migração da S0.
  - **Testes:** 70 passando (44 do app e 26 do SQL).
  - **Conferido no navegador:**
    - tutor novo: termos obrigatórios, cadastro de pet e aviso no feminino quando o pet é fêmea;
    - recepção: busca, telefone duplicado, cliente novo com pet, e é barrada nas configurações;
    - dona: preço alterado, que aparece na hora na lista, mais as abas de equipe e horários;
    - perfil do tutor no celular;
    - console sem erros numa aba limpa.

- **S2 concluída** (2026-12-01), com dados simulados:
  - **Agenda do dia:**
    - colunas por profissional, com cada atendimento no horário e colorido por status;
    - linha do "agora", horário fora do funcionamento acinzentado, bloqueios listrados;
    - atendimentos curtos numa linha só;
    - clicar num espaço vazio abre o agendamento já com profissional e horário.
  - **Visão da semana:** atendimentos e bloqueios por dia; clicar no dia abre o dia.
  - **Resumo do dia** para recepção e admin: a chegar, na clínica, finalizados, faltas e faturamento previsto.
  - **Novo agendamento:**
    - cliente (busca), pet, serviço com preço e duração já calculados para o pet, profissional (ou "qualquer um") e só horários realmente livres, separados por manhã, tarde e noite;
    - **encaixe** (fora da grade, sem intervalo, mas nunca sobreposto);
    - confirmação e observações.
  - **Detalhe do atendimento:**
    - botão do próximo passo em destaque (confirmar, chegou, iniciar, pronto, finalizar), mais cancelar e marcar falta;
    - **remarcar** só para quem faz o serviço, ignorando o próprio horário;
    - histórico com quem fez e quando; atalho "Chamar" no WhatsApp.
  - **Bloqueios:** folga, feriado, almoço, da clínica toda ou de um profissional, com aviso de quantos atendimentos já marcados caem nele. Clicar no bloqueio permite remover.
  - **Profissional:** vê só a própria coluna e só avança o próprio atendimento (iniciar, pronto, finalizar). Confirmar, cancelar, falta, remarcar e bloquear ficam com a recepção.
  - **Regras** (em `src/lib/agenda.ts`):
    - nunca dois atendimentos sobrepostos do mesmo profissional, nem sobre um bloqueio;
    - horário de funcionamento e intervalo de 15 min (o encaixe dispensa);
    - preço e duração pela tabela;
    - status só pelos caminhos permitidos;
    - cancelar libera o horário; reabrir só se continuar livre.
  - **Banco futuro** (`20261201000200_agenda.sql`):
    - **restrição de exclusão** do Postgres impede sobreposição mesmo se o app errar;
    - gatilho valida os status e o que o profissional pode mudar;
    - o histórico é gravado pelo próprio banco;
    - regras de acesso para tutor (só os pets dele), profissional (os dele) e recepção (tudo).
  - **Testes:** 96 passando (64 do app e 32 do SQL), com prova contrária no intervalo e na visibilidade do profissional.
  - **Conferido no navegador:**
    - agendamento pelo clique na agenda;
    - status até "pronto", com aviso no feminino quando o pet é fêmea;
    - remarcar, visão da semana, visão do Carlos no celular, bloqueio com aviso;
    - console limpo.
  - **Corrigido nos testes:**
    - o remarcar oferecia o tosador para uma vacina;
    - o Enter nos formulários voltava de tela em vez de salvar (afetava também serviço e equipe);
    - o menu Agenda não ficava marcado nas telas de atendimento.
  - **Ficou de fora:** arrastar o atendimento na grade para remarcar. Por enquanto, remarcar é pelo detalhe.

- **S3 concluída** (2026-12-01), com dados simulados:
  - **Agendar pelo app, em passos:**
    - pet, já escolhido se o tutor tem só um;
    - serviço, com preço e duração para aquele pet;
    - profissional, só quando o serviço permite escolher, ou "sem preferência";
    - dia, numa faixa dos próximos 21 dias que já abre no primeiro dia com vaga e desabilita os dias fechados;
    - horário, separado em manhã, tarde e noite;
    - revisão (valor pago na clínica, regra de cancelamento, recado) e tela de "Tudo certo!".
  - **Atalho de urgência:** "É urgente?" leva ao WhatsApp da clínica com a mensagem pronta.
  - **Adicionar à agenda do celular:** arquivo .ics com lembrete 2h antes; abre no Google Agenda, iPhone e Outlook.
  - **Agenda do tutor:**
    - nova aba "Agenda" com próximos e anteriores;
    - o início mostra os próximos atendimentos;
    - o detalhe tem status (com aviso "pronto para buscar"), **remarcar** e **cancelar** dentro do prazo;
    - fora do prazo, aparece o link para o WhatsApp da clínica com a mensagem pronta.
  - **Regras:**
    - antecedência mínima e prazo para remarcar ou cancelar, editáveis pela dona na nova aba **Configurações → Regras**, junto com o intervalo;
    - serviços "só pela recepção" não aparecem no app;
    - o profissional escolhido só vale se o serviço permite;
    - **o mesmo pet nunca fica em dois atendimentos ao mesmo tempo**; regra nova, que vale também para a recepção;
    - se outra pessoa pegar o horário antes, o app avisa e oferece escolher outro.
  - **Para a equipe:** o que o tutor marca aparece na hora como "Marcado pelo app", com o histórico de quem agendou e remarcou.
  - **Banco futuro** (`20261201000300_app_tutor.sql`):
    - o tutor não escreve direto na tabela; usa `agendar_pelo_app`, `cancelar_pelo_app` e `remarcar_pelo_app`, que aplicam todas as regras no próprio banco;
    - restrição nova `pet_sem_sobreposicao`.
    - Os testes pegaram um conflito de nomes no SQL: o parâmetro `nome` virava a coluna `nome` da clínica, e as regras eram ignoradas. Já corrigido.
  - **Testes:** 116 passando (78 do app e 38 do SQL), com prova contrária nas regras do mesmo pet e da antecedência.
  - **Conferido no navegador:**
    - agendamento completo da Mariana (consulta com o Dr. Rafael);
    - horários escondidos por conflito com outro atendimento do Thor;
    - remarcar, que caiu dentro do prazo e passou a pedir WhatsApp, como manda a regra;
    - a recepção vendo "Marcado pelo app";
    - a aba de regras; console limpo.

- **S4 concluída** (2026-12-01), com envio simulado:
  - **Mensagens geradas na hora certa:**
    - confirmação ao agendar (pelo app ou pela recepção);
    - **lembrete 24h antes** com botões "Confirmo" / "Preciso remarcar";
    - remarcação;
    - "pronto para buscar", no feminino quando é fêmea;
    - cancelamento pela clínica (quando o próprio tutor cancela, não manda);
    - código de login.
  - **WhatsApp simulado no app do tutor:**
    - botão verde flutuante com contador de não lidas;
    - conversa no visual do WhatsApp, com aviso de que é simulação;
    - os links abrem o atendimento no app;
    - **"Confirmo" confirma o atendimento na agenda**, com o histórico "(WhatsApp)";
    - "Preciso remarcar" manda o link para remarcar ou, se estiver em cima da hora, avisa que a equipe vai chamar.
  - **Tela de entrar:** o código aparece como notificação de WhatsApp.
  - **Recepção:**
    - nova página **Mensagens**, com o registro de tudo que saiu (entregue / lida / respondeu), filtro por tipo e link para o atendimento;
    - o detalhe do atendimento mostra as mensagens daquele atendimento.
  - **Dona:** nova aba **Configurações → Mensagens** para editar os textos, com prévia ao vivo, lista de variáveis e "voltar ao padrão". Variável errada e código sem `{codigo}` são recusados.
  - **Lembretes:** rodam quando o app abre e a cada minuto, sem repetir. No sistema real, rodam pelo agendador do banco.
  - **Banco futuro** (`20261201000400_mensagens.sql`):
    - o **próprio banco gera as mensagens** por gatilho numa fila "pendente", que a Edge Function vai enviar pela API da Meta;
    - `enfileirar_lembretes()` para o agendador, com índice que garante um lembrete por atendimento;
    - `responder_mensagem()` para os botões;
    - textos editáveis só pela admin.
  - **Troca para o envio real:** isolada na função `entregar` (app) e na fila (banco).
  - **Testes:** 134 passando (91 do app e 43 do SQL), com prova contrária no lembrete repetido e no "Confirmo".
  - **Conferido no navegador:**
    - lembrete da Nina chegando para a Paula e o "Confirmo" confirmando;
    - registro da recepção com "Respondeu: Confirmo";
    - "pronto" do Paçoca saindo na hora;
    - aba de textos;
    - código na tela de entrar e na conversa;
    - "Preciso remarcar" com link;
    - console limpo.
  - **Corrigido durante os testes:**
    - a resposta da clínica não ficava salva na conversa;
    - o "Preciso remarcar" mandava remarcar pelo app mesmo quando o prazo já tinha passado.
  - **Para o envio real (quando o projeto for para frente):** conta Meta Business verificada, número dedicado e aprovação de cada texto pela Meta. Os textos atuais já seguem o formato de modelo com variáveis.

- **S5 concluída** (2026-12-01): **etapa 1 fechada como protótipo navegável**.
  - **Landing ligada ao app:** o painel "Bora cuidar do seu pet?", aberto pelos três botões "Agendar", agora tem **Agende pelo app**, que leva a `localhost:5228` no computador e a `app.tiu26.com.br` publicado (`src/core/app-link.js`). O botão de WhatsApp do painel abre a conversa com o número da clínica.
  - **Revisão automática:** um robô passou por **66 telas** (todas as rotas, os 6 perfis, celular e computador), procurando erros no console, conteúdo estourando para o lado, botões e campos sem nome, imagens sem descrição, título principal e área de toque.
    - Não encontrou erros de console, campos sem rótulo nem imagens sem descrição.
    - **Corrigido:**
      - no celular, o painel da equipe estourava para o lado na recepção e na dona;
      - o item ativo do menu ficava escondido;
      - o logo do topo do app tinha área de toque pequena;
      - a tela do WhatsApp não tinha título principal;
      - o link do nome do tutor no atendimento era pequeno para o dedo.
    - **Ficou como está, de propósito:** atendimentos de 20 a 30 min ficam baixos na grade do celular, para não distorcer a escala do tempo.
  - **Pronto para publicar:** `vercel.json` e `public/_redirects` (Netlify) fazem os links diretos funcionarem. A versão de produção foi testada localmente (link direto: 200; manifesto ok). Publicar só depende de uma conta e do domínio.
  - **Roteiro de demonstração** de ~12 min em `../app/ROTEIRO-DEMO.md`: landing, cliente agendando sozinho, recepção vendo na hora, lembrete com "Confirmo", dona configurando, profissional, e respostas para as perguntas comuns.
  - **Testes:** 134 passando; build do app e da landing sem avisos.

## Etapa 1 — resumo

| Fase | Entrega |
|---|---|
| S0 | app instalável com a identidade da landing; perfis e regras de acesso |
| S1 | cadastros: tutor e pets (com LGPD), clientes da recepção, serviços e preços por porte e pelagem, equipe, horários |
| S2 | agenda da equipe: dia e semana, horários livres, encaixe, status com histórico, remarcar, bloqueios |
| S3 | o tutor agenda, remarca e cancela pelo app, com antecedência, prazo e regras editáveis |
| S4 | WhatsApp (simulado): confirmação, lembrete com "Confirmo", pronto para buscar, avisos, código; textos editáveis |
| S5 | landing ligada ao app, revisão geral, pronto para publicar, roteiro de demonstração |

Tudo funciona com **dados simulados** (decisão de 2026-12-01). O banco de verdade já está escrito e testado em `supabase/migrations/` (5 migrações, 43 testes). Quando o projeto for para frente:

1. **Ligar o banco:** criar o projeto no Supabase, aplicar as migrações e trocar `src/lib/dados.ts`, `agenda.ts`, `mensagens.ts` e `autenticacao.ts` para chamarem o Supabase. As telas não mudam.
2. **WhatsApp real:** conta Meta Business verificada, número dedicado, aprovação dos textos e a Edge Function que envia a fila.
3. **Publicar:** Vercel ou Netlify, com os domínios `tiu26.com.br` (landing) e `app.tiu26.com.br` (app).
4. **Trocar o que ainda é da Two26 na landing:** fontes, vídeo dos personagens, gato e mão do contato (ver PLANO.md).
5. **Etapa 2:** acompanhamento do banho com fotos, carteirinha de vacinas, pesquisa de satisfação.

## O que precisamos do cliente

Dá para começar S0–S3 com dados de exemplo enquanto isso chega:

- [ ] Lista de serviços com duração e preço por porte/pelagem
- [ ] Horário de funcionamento, feriados, quantos profissionais e o que cada um faz
- [ ] Regras: antecedência mínima, limite de cancelamento, o que fazer com faltas
- [ ] **Conta Meta Business verificada + número de WhatsApp dedicado** (começar já: a verificação e a aprovação dos modelos de mensagem podem levar dias)
- [ ] Domínio (`tiu26.com.br` ou o real) e quem vai pagar as contas (Supabase, hospedagem, WhatsApp)
- [ ] Nome real da marca, se não for TIU 26, e dados de contato reais

## Custos mensais estimados (para conversar com o cliente)

- Supabase: grátis para testar; plano pago (backup diário, sem pausa) quando entrar em produção.
- Hospedagem: plano grátis costuma bastar no começo.
- WhatsApp: a Meta cobra por conversa iniciada pela empresa (lembretes, avisos); respostas dentro de 24 h a uma mensagem do cliente custam menos ou nada.
- Valores exatos mudam; conferir as tabelas de preço oficiais antes de fechar a proposta.
