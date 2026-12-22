# Strava auto report

Cada atividade nova no Strava ganha um **título criativo** e uma **descrição com relatório inteligente**, escritos pelo Claude **no seu estilo**. Roda sozinho no GitHub Actions a cada 30 minutos, sem servidor.

Inspirado na parte de "nomes e descrições automáticos" do [Strava-Dashboard](https://github.com/febronstein-cell/Strava-Dashboard), mas é um projeto independente, bem menor e escrito do zero.

## O que ele faz

1. Busca suas atividades das últimas 10 semanas (1 chamada ao Strava).
2. Pega as dos últimos 3 dias que ainda têm título inventado pelo Strava ("Morning Run", "Corrida da tarde") e duram 15 min ou mais.
3. Calcula como o treino se compara ao seu histórico: percentis de distância, duração, ritmo e potência, voltas, parciais por km, FC e carga da semana contra a média do mês.
4. **Aprende o seu padrão**: lê até 6 atividades recentes que você mesmo nomeou e descreveu, e usa como exemplo de tom e formato. O `STYLE.md` complementa isso.
5. O Claude escreve o título e o relatório. A descrição termina com `🤖 auto-report`.

### Regras de segurança

- Nunca troca um título que você escreveu. Só troca os títulos padrão do Strava.
- Se você já escreveu algo na descrição, o relatório entra embaixo, sem apagar o seu texto.
- Cada atividade é processada uma vez só (fica registrada em `state.json`).
- `npm run dry` só mostra o resultado, sem gravar nada.

## Configuração (uma vez)

1. Crie um app em https://www.strava.com/settings/api com **Authorization Callback Domain** = `localhost`.
2. No seu computador:
   ```bash
   cp .env.example .env.local      # preencha STRAVA_CLIENT_ID e STRAVA_CLIENT_SECRET
   npm install
   npm run auth                    # autoriza leitura + escrita e salva o STRAVA_REFRESH_TOKEN
   ```
3. Chave do Claude: `ant auth login` funciona para testar localmente (ou defina `ANTHROPIC_API_KEY`; CLI `ant`: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart). No GitHub Actions é preciso uma `ANTHROPIC_API_KEY`.
4. Teste: `npm run dry`
5. No GitHub: **Settings → Secrets and variables → Actions**, crie os segredos `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`, `STRAVA_REFRESH_TOKEN` e `ANTHROPIC_API_KEY`.
6. **Actions → Strava auto report → Run workflow** (marque *dry run* na primeira vez).

## Ajustes

- `STYLE.md`: idioma, tom e o que evitar.
- Variáveis: `REPORT_MODEL` (padrão `claude-opus-5-6`; esse modelo exige retenção de dados de 30 dias), `LOOKBACK_DAYS` (3), `MIN_MINUTES` (15).
- Custo: uma chamada ao Claude por atividade nova.

Se o Strava invalidar o token ("token refresh failed"), rode `npm run auth` de novo e atualize o segredo `STRAVA_REFRESH_TOKEN`.

## Site (painel de treinos)

`site/` é um painel estático com os seus números do Strava: totais com comparações divertidas, contagem regressiva das provas, cada esporte, volume semanal, mapa de calor dos últimos 365 dias com sequências, zonas de FC, destaques e treinos recentes. Seu nome, suas provas e suas zonas de FC ficam em `site.config.json`.

### Publicar na Vercel (o repositório continua privado)

1. Em https://vercel.com/new, importe `strava-auto-report`. O `vercel.json` já diz tudo (sem framework, saída em `site/`); não mude nada.
2. Em **Settings → Environment Variables**, cadastre `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET` e `STRAVA_REFRESH_TOKEN` (marque como Sensitive) e faça **Redeploy**. Sem elas, o site sai com dados de demonstração.
3. Pra manter os dados frescos: em **Settings → Git → Deploy Hooks**, crie um hook pra `main`, copie a URL e salve como segredo `VERCEL_DEPLOY_HOOK` no GitHub (Settings → Secrets and variables → Actions). O workflow **Refresh site** chama esse hook a cada 3 horas e depois de cada auto-report.

Todo `git push` na `main` também publica de novo. O site gerado fica público pra quem tiver o link; o código e as chaves continuam privados.

Pra ver localmente: `node --env-file=.env.local src/export.mjs` e depois `npx serve site`.
