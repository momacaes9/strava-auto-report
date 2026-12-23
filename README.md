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

## Site: Training Agora / Ágora dos treinos

`site/` é um painel em azul Carolina e branco, com tema grego, em **inglês e português** (botão EN/PT) e em km ou milhas. Seções: próxima prova e meta do 70.3, **agenda de treinos**, constância, volume, esportes, rotina, coração, recordes, **geografia com os percursos** e treinos recentes.

O site é público. **A senha só serve pra editar a agenda.**

Nome, provas, meta, zonas de FC, lugares e links do Strava/Garmin (`strava`, `garmin`) ficam em `site.config.json`.

### Agenda (senha + armazenamento)

1. Na Vercel, abra o projeto → **Settings → Environments → Production** → adicione `SITE_PASSWORD` (Sensitive).
2. Aba **Storage → Create → Blob**, crie e conecte ao projeto. Isso cria `BLOB_READ_WRITE_TOKEN` sozinho.
3. **Redeploy.** No site: Agenda → **Editar** → senha → **+ Adicionar** em qualquer dia. Os treinos feitos aparecem marcados com ✓ sozinhos.

### Dados e mapa

- **Garmin:** Garmin Connect → Atividades → role até o fim → Exportar CSV. Salve como `data/garmin-activities.csv`. Para os percursos, exporte cada atividade como GPX (⚙ → Exportar para GPX) em `data/gpx/`. Depois rode `node scripts/garmin-import.mjs`, faça commit e push.
- **Strava:** com `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET` e `STRAVA_REFRESH_TOKEN` na Vercel, cada build busca as atividades e os percursos do Strava sozinho.
- Mapa: tiles da Esri (sem chave).

Pra atualizar sozinho: em **Settings → Git → Deploy Hooks**, crie um hook pra `main` e salve a URL como segredo `VERCEL_DEPLOY_HOOK` no GitHub.

### Ao vivo, fotos e coach

- `/api/live` busca os últimos treinos do Strava a cada visita (cache de 5 min). Treino novo aparece sem redeploy.
- `/photos` mostra as fotos dos seus treinos no Strava.
- Na Agenda, depois da senha, o **Coach** compara o último treino com seu histórico e sugere ajustes para as próximas 2 semanas. Precisa de `ANTHROPIC_API_KEY` na Vercel.
- Tudo isso precisa de `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET` e `STRAVA_REFRESH_TOKEN` na Vercel (o token sai de `npm run auth`).

### Sincronizar com o Strava (grátis)

A API do Strava é paga, então a sincronização é por copiar e colar:

1. No site, clique em **Edit** na agenda e digite a senha. Aparece **Sync now** no topo, ao lado de "Synced with Strava".
2. Abra https://www.strava.com/athlete/training no computador, selecione a lista e copie.
3. Cole no Sync e clique em **Sync**. Os treinos novos entram na hora e ficam salvos no Blob.

`data/strava-training.tsv` guarda a lista completa (103 treinos em 23/12/2026) usada no build.

### Agente no seu Mac (sync automático às 12h + scikit-learn)

O agente abre o Strava no seu computador, já logado, lê todos os treinos e manda pro site. Ele também usa scikit-learn: IsolationForest acha os outliers, como esteira e GPS errado, e HuberRegressor prevê seus tempos de 5k, 10k e meia, que aparecem no card da prova.

```bash
cd agent
pip3 install -r requirements.txt && python3 -m playwright install chromium
python3 strava_sync.py --setup   # abre o Strava: faça login uma vez e digite a senha do site
python3 strava_sync.py --dry     # testa: mostra os treinos e as previsões sem enviar
python3 strava_sync.py           # envia pro site
./install_daily.sh               # roda sozinho todo dia às 12:00
```

### Agente pelo seu Chrome (recomendado, sem login novo)

Usa o Safari (padrão) ou o Chrome (`BROWSER=chrome`) do seu Mac, que já está logado no Strava, via automação do Mac (AppleScript). Faz a análise com scikit-learn e manda pro site.

1. No Chrome: menu **View → Developer → Allow JavaScript from Apple Events**.
2. `cd agent && pip3 install scikit-learn numpy requests`
3. `python3 mac_sync.py --setup`, depois `python3 mac_sync.py --dry` (o Mac pede pra deixar o Terminal controlar o Chrome: clique OK)
4. `./install_daily.sh mac` agenda pra todo dia às 12:00 (o Chrome abre a página sozinho).
