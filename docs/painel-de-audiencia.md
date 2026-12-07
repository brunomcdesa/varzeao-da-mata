# Painel de audiência: como ligar

O painel é o Worker `varzeao-admin` (ADR-0120). Até o Cloudflare Access estar configurado, ele **não mostra nada**
(responde 503 ou 403). Faça uma vez:

## 1. Publicar o Worker
1. Ambiente PROD do GitHub: crie o segredo `DATABASE_URL_LEITURA` (de preferência a conexão de um papel só de
   leitura do Neon; sem ele o workflow `painel` usa `DATABASE_URL`).
2. Rode o workflow **painel** (Actions → painel → Run workflow). O endereço será
   `https://varzeao-admin.<sua-conta>.workers.dev`.

## 2. Proteger com o Cloudflare Access
1. Cloudflare → Workers & Pages → `varzeao-admin` → Settings → Domains & Routes. Na linha do `workers.dev`,
   ligue o **Cloudflare Access** (vale para o endereço e para as prévias). Isso cria o aplicativo no Zero Trust.
2. Em Zero Trust → Access controls → Applications, abra o aplicativo criado e confira a **política**: deixe
   só os e-mails de quem pode ver (você e o Bruno). Ninguém mais.
3. No mesmo aplicativo, copie o **Application Audience (AUD) Tag** (em *Additional settings*).
4. Anote o **nome da equipe** do Zero Trust (o `<nome>` de `https://<nome>.cloudflareaccess.com`).

## 3. Entregar ao Worker
No GitHub, ambiente PROD, em *Variables* (não são segredo):
- `CF_ACCESS_EQUIPE` = o nome da equipe (ou `<nome>.cloudflareaccess.com`)
- `CF_ACCESS_AUD` = o AUD copiado

Rode o workflow **painel** de novo. Abra o endereço: o Access pede o login e o painel aparece.

## Se algo der errado
- **503 "Painel desligado"**: faltam `CF_ACCESS_EQUIPE`/`CF_ACCESS_AUD` (passo 3).
- **403 "Acesso negado"**: o AUD ou a equipe estão errados, ou o Access não está na frente do endereço.
- **502**: o Worker não leu o banco (confira `DATABASE_URL_LEITURA`).

## Alternativa: variáveis direto na Cloudflare
Quem não tem acesso para criar variáveis no GitHub pode criá-las no próprio Worker: Workers e Pages →
`varzeao-admin` → Configurações → Variáveis e segredos → Adicionar variável, com os nomes `ACCESS_EQUIPE` e
`ACCESS_AUD` (sem o `CF_`). O workflow `painel` usa `--keep-vars`, então o deploy não as apaga.
