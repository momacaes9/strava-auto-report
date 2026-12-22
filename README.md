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

`site/` é um painel estático com os seus números do Strava: totais com comparações divertidas, contagem regressiva das provas, cada esporte, volume semanal, mapa de calor dos últimos 365 dias com sequências, zonas de FC, destaques e treinos recentes.

- O workflow **Build site** exporta suas atividades para `site/data.json` e publica no GitHub Pages a cada 3 horas, depois de cada auto-report, e a cada mudança no site.
- Ative uma vez: **Settings → Pages → Source: GitHub Actions**. Em conta gratuita, o Pages só funciona em repositório público. Os dados publicados ficam visíveis pra quem tiver o link.
- Sem os segredos do Strava, o site abre com dados de demonstração.
- Seu nome, suas provas e suas zonas de FC ficam em `site.config.json`.
- Pra ver localmente: `node --env-file=.env.local src/export.mjs` e depois `npx serve site`.
