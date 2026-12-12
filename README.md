# TIU 26 — Petshop & Clínica Veterinária

Site e sistema de uma clínica veterinária com petshop: a landing que apresenta a marca e o app (PWA) onde o
cliente agenda e a equipe gerencia a agenda.

```
site/   landing page — Vite + GSAP + Lenis (porta 5227)
app/    sistema — React + TypeScript + Vite, instalável no celular (porta 5228)
```

## Rodar

```bash
cd site && npm install && npm run dev    # http://localhost:5227
cd app  && npm install && npm run dev    # http://localhost:5228
cd app  && npm test                      # 134 testes (regras do app e do banco futuro)
```

## Publicação (GitHub Pages)

A cada push no `main`, o fluxo [`.github/workflows/pages.yml`](.github/workflows/pages.yml) roda os testes do app,
monta os dois projetos e publica:

- landing: https://celiopedro.github.io/TiuTiu/
- app: https://celiopedro.github.io/TiuTiu/app/

Na primeira vez é preciso ativar em **Settings → Pages → Source: GitHub Actions**.

Na landing, os botões **Agendar** abrem o painel de contato com o link **Agende pelo app**
(no computador leva ao app local; publicado, a `app.tiu26.com.br`).

## Estado atual

**Etapa 1 concluída como protótipo navegável, com dados simulados** (sem banco nem contas de serviços):

- **Cliente:** entra com WhatsApp + código (na demonstração, `123456`), cadastra os pets e agenda banho, tosa,
  consulta ou vacina com preço por porte e pelagem e só horários realmente livres. Também remarca, cancela e
  recebe as mensagens num WhatsApp simulado.
- **Recepção:** agenda do dia e da semana por profissional, encaixe, status com histórico, bloqueios, clientes,
  registro de mensagens.
- **Profissional:** a própria agenda; avança o atendimento até "pronto para buscar".
- **Administração:** serviços e preços, equipe, horários, regras de agendamento e textos das mensagens.

Os dados ficam no navegador (`app/src/lib/demo/banco.ts`). O banco de verdade (Supabase/Postgres) já está escrito e
testado em `app/supabase/migrations/`; ligar o banco troca só a camada de dados (`app/src/lib/`).

Documentos:
- [site/SISTEMA.md](site/SISTEMA.md) — plano do sistema, fases e decisões;
- [site/PLANO.md](site/PLANO.md) — como a landing foi construída;
- [app/ROTEIRO-DEMO.md](app/ROTEIRO-DEMO.md) — roteiro para apresentar ao cliente.

## Pendências antes de publicar

A landing nasceu como estudo a partir do site da Two26 Studio e **ainda usa material de terceiros** que precisa
ser trocado antes de ir ao ar:

- **Fontes** comerciais/de teste (Neue Montreal, MD Nichrome);
- **Ilustrações e vídeo** da Two26 (personagens do hero, gato dormindo, mão do contato);
- **Estrutura HTML/CSS** de origem Webflow do site original;
- **Fotos dos depoimentos:** pessoas reais baixadas da internet, como exemplo.

O app não usa nada disso (fontes livres Anton e Inter).
