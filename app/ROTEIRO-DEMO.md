# Roteiro de demonstração — TIU 26 (≈ 12 minutos)

Para apresentar o site e o sistema ao cliente. Tudo funciona com dados de exemplo, sem internet nem
contas: os dados ficam no navegador, o login usa o código **123456** e o WhatsApp é simulado.

## Antes de começar (2 min)

1. Rode a landing (`npm run dev` em `site/`, porta 5227) e o app (`npm run dev` em `app/`, porta 5228).
2. Abra o app em http://localhost:5228/entrar e clique em **Restaurar dados de exemplo**. Isso gera a agenda
   de hoje e dos próximos dias a partir da data atual (os exemplos "andam" com o calendário).
3. Deixe duas janelas lado a lado, se der:
   - **celular** (DevTools → modo dispositivo, ou o próprio celular na mesma rede): o app do cliente;
   - **computador**: o painel da equipe.

## 1. A landing (2 min)

- Abra http://localhost:5227. Mostre o preloader com o logo, o hero e a rolagem até os serviços e produtos.
- Clique em **Agendar**: o painel "Bora cuidar do seu pet?" agora tem **Agende pelo app** → leva ao app.
- Mensagem: *"o site vende; o app resolve. Do Instagram ao agendamento em dois toques."*

## 2. O cliente agenda sozinho (3 min) — no celular

1. Em **Entrar**, digite um celular qualquer e toque em **Receber código**: o código chega como
   notificação de WhatsApp. Digite **123456**.
2. Primeiro acesso: nome + aceite dos termos (LGPD). Cadastre um pet (ex.: "Bolota", cão, pequeno, pelo longo,
   observação "tem medo de secador").
3. Toque em **Agendar banho, tosa ou consulta**:
   - os serviços já mostram **preço e duração para o porte e pelagem desse pet**;
   - escolha **Banho** → a faixa de dias abre no primeiro dia com vaga → escolha um horário → confirme.
4. Tela "Tudo certo!": mostre **Adicionar à agenda do celular**.
5. Toque no **botão verde do WhatsApp**: a confirmação já chegou, com o link para remarcar.

Pontos para falar: *sem senha*, *sem ligar para a clínica*, *o cliente nunca vê horário que não existe*.

## 3. A recepção vê na hora (3 min) — no computador

1. Entre como **Bia** (atalho na tela de entrar).
2. **Agenda de hoje**: colunas por profissional, cores por status, almoço bloqueado, linha do "agora",
   faturamento previsto no topo. O agendamento que você acabou de fazer está lá, **"Marcado pelo app"**.
3. Clique num espaço vazio da coluna do Carlos → o agendamento abre com profissional e hora preenchidos.
   Mostre que os horários livres respeitam o intervalo e o almoço, e o **encaixe** para emergências.
4. Abra um atendimento "Chegou" ou "Em atendimento" → **Iniciar** → **Pronto para buscar**:
   o tutor recebe a mensagem "está pronto para ir para casa" (mostre no WhatsApp simulado do celular,
   entrando como o tutor daquele pet se quiser).
5. **Mensagens**: o registro de tudo que saiu e o que os clientes responderam.

## 4. O lembrete que reduz faltas (1 min)

- Entre como **Paula** no celular: o WhatsApp tem o **lembrete** da consulta da Nina com os botões.
- Toque **Confirmo** → na agenda da Bia, a consulta vira **Confirmado** sozinha.
- Mensagem: *"cada falta é um horário perdido; o lembrete com botão resolve a maior parte delas."*

## 5. A dona no controle (1 min)

Entre como **Lúcia** → **Configurações**:
- **Serviços**: preço e duração por porte e pelagem (edite um preço e mostre que muda na hora no app);
- **Equipe**: quem faz o quê, e cortar acesso de quem saiu;
- **Horários**, **Regras** (antecedência, prazo de cancelamento) e **Mensagens** (textos do WhatsApp, com prévia).

## 6. O profissional (30 s)

Entre como **Carlos** no celular: ele vê só a própria agenda e só avança o atendimento (iniciar, pronto,
finalizar). Confirmar, cancelar e remarcar ficam com a recepção.

## Perguntas que costumam aparecer

| Pergunta | Resposta |
|---|---|
| "Funciona no celular de todo mundo?" | Sim, é um site que se instala como app (Android e iPhone), sem loja. |
| "E se o cliente não quiser usar app?" | A recepção agenda por ele; quando ele entrar com o mesmo WhatsApp, cai no cadastro que já existe. |
| "O WhatsApp é de verdade?" | Na demonstração é simulado. Na versão real usa a API oficial do WhatsApp: precisa da conta Meta Business da clínica e aprovação dos textos (dias). |
| "Onde ficam os dados?" | Na versão real, num banco de dados em São Paulo (Supabase), com regras de acesso já escritas e testadas. LGPD: o cliente baixa ou apaga os próprios dados pelo app. |
| "Quanto custa manter?" | Hospedagem e banco têm plano gratuito para começar; o WhatsApp oficial cobra por conversa iniciada pela clínica (lembretes e avisos). Conferir valores atuais antes de fechar a proposta. |
| "E prontuário, vacinas, fotos do banho?" | São as etapas 2 e 3 (ver SISTEMA.md): acompanhamento do banho com fotos, carteirinha de vacinas, prontuário, loja e pagamentos. |

## Depois da apresentação

- **Restaurar dados de exemplo** antes da próxima demonstração.
- Anote o que o cliente pedir: entra como ajuste antes do banco de verdade ou como etapa 2.
