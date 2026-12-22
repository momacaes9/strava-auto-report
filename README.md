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

## Site: Ágora dos treinos

`site/` é um painel em azul Carolina e branco, com tema grego. Mostra totais, a contagem regressiva pra próxima prova e a meta do 70.3, constância (mapa de dias), volume semanal/mensal, cada esporte, rotina (horário, dia da semana, meses), coração (zonas, ritmo × FC, FC por mês, eficiência aeróbica), recordes, geografia (mapa) e treinos recentes. Unidade km/mi no topo.

Nome, provas, meta, zonas de FC e lugares (com coordenadas) ficam em `site.config.json`.

### Dados

- **Garmin (hoje):** exporte em Garmin Connect → Atividades → Exportar CSV, salve como `data/garmin-activities.csv` e rode `node scripts/garmin-import.mjs`. Isso gera `site/data.json`. Faça commit e push.
- **Strava (depois):** com as chaves do Strava na Vercel, cada build gera `site/data.json` direto do Strava.

### Login

O site inteiro fica atrás de uma página de senha (`/login`). A senha **não fica no código**: cadastre a variável `SITE_PASSWORD` na Vercel. O login vale 30 dias por aparelho; trocar a senha desconecta todo mundo.

### Publicar na Vercel (o repositório continua privado)

1. Em https://vercel.com/new, importe `strava-auto-report`. O `vercel.json` já configura tudo; não mude nada.
2. Em **Settings → Environment Variables**, cadastre `SITE_PASSWORD` (obrigatória) e, quando tiver, `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET` e `STRAVA_REFRESH_TOKEN`. Marque como Sensitive e faça **Redeploy**.
3. Pra atualizar sozinho: em **Settings → Git → Deploy Hooks**, crie um hook pra `main` e salve a URL como segredo `VERCEL_DEPLOY_HOOK` no GitHub. O workflow **Refresh site** chama o hook a cada 3 horas.

Pra ver localmente (sem login): `npx serve site`.
