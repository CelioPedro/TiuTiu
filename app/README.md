# TIU 26 — App (área do tutor + painel da equipe)

Site que funciona como app no celular (PWA). Plano completo em [`../site/SISTEMA.md`](../site/SISTEMA.md).

**Fase atual: protótipo com dados simulados.** Não há banco nem servidor: tudo fica guardado no próprio
navegador (localStorage). O banco de verdade (Supabase) entra se o projeto for para frente.

## Rodar

```bash
npm install
npm run dev        # http://localhost:5228
npm test           # testes: regras de acesso (camada simulada e SQL do banco futuro) e telefones
npm run build      # gera dist/ com o app instalável (manifesto + service worker)
```

## Demonstração

- Entrar: qualquer celular + código **123456**. Número desconhecido vira um tutor novo.
- Atalhos na tela de entrar: Mariana (tutora do Thor), Bia (recepção), Carlos (tosador), Lúcia (dona/admin).
- Os dados de exemplo são a mesma clínica e os mesmos tutores dos depoimentos da landing.
- "Restaurar dados de exemplo" (tela de entrar) apaga o que foi cadastrado neste aparelho.

## Publicar

`vercel.json` (Vercel) e `public/_redirects` (Netlify) já estão prontos: basta apontar o serviço para esta pasta
(`npm run build`, saída `dist/`). A landing (`../site`) leva para `https://app.tiu26.com.br` quando
publicada e para `http://localhost:5228` no computador de desenvolvimento.

Para apresentar ao cliente: [ROTEIRO-DEMO.md](ROTEIRO-DEMO.md).

## Como está organizado

```
src/lib/demo/banco.ts    banco simulado: dados de exemplo + gravação no localStorage
src/lib/autenticacao.ts  login simulado (telefone + código)
src/lib/dados.ts         acesso aos dados (cadastros), com as regras de permissão (tutor só vê o que é dele…)
src/lib/agenda.ts        agenda: horários livres, conflitos, status, remarcar, bloqueios, app do tutor
src/lib/mensagens.ts     WhatsApp (simulado): mensagens, lembretes, respostas, textos
src/lib/sessao.tsx       quem está logado (React)
src/pages/               Entrar, tutor/, equipe/
src/styles.css           identidade da landing (cores iguais; Anton + Inter no lugar das fontes de teste)

supabase/migrations/     o banco de verdade, para depois: mesmas tabelas e as regras de acesso (RLS)
tests/db/                testes dessas regras num Postgres embutido (PGlite) — já passam
```

## Quando for para o banco de verdade

Só `src/lib/dados.ts` e `src/lib/autenticacao.ts` mudam (passam a chamar o Supabase); as telas continuam iguais.
As tabelas e as regras de acesso já estão escritas e testadas em `supabase/migrations/`.
