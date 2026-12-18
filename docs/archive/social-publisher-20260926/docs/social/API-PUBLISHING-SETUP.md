# VOLYNX — publicação via APIs oficiais

## Estado

O fluxo visual do Chrome fica descontinuado. A fila server-side está em `social_publications` e o worker está em `supabase/functions/social-publish`.

## Secrets do Supabase

Configure no projeto correto, sem commitar valores:

- `SOCIAL_PUBLISH_ADMIN_SECRET`
- `META_ACCESS_TOKEN`
- `META_IG_USER_ID`
- `META_GRAPH_API_VERSION` (opcional; padrão `v24.0`)
- `TIKTOK_ACCESS_TOKEN` (somente após aprovação OAuth/`video.publish`)
- `WHATSAPP_ACCESS_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`
- `WHATSAPP_RECIPIENTS_JSON` (lista explícita de números autorizados)

O token Meta precisa pertencer à conta profissional correta e ter as permissões de publicação. A URL de mídia deve ser pública e estável para que os provedores consigam buscá-la.

## Execução

`social-enqueue` recebe a pauta normalizada e grava jobs idempotentes. O worker recebe `POST /functions/v1/social-publish` com `x-social-publish-secret` e processa a fila pela ordem de `scheduled_at`. O mesmo `slot_key + platform + locale` não pode ser enfileirado duas vezes.

Antes do primeiro disparo real, é necessário configurar os secrets, aplicar a migration, publicar as duas Edge Functions e cadastrar um scheduler server-side para chamar o worker. O repositório não contém nenhum segredo e não executa publicação sem essa configuração.

WhatsApp Cloud API envia mensagens para números autorizados; não existe aqui uma promessa de publicação em Status. TikTok exige app aprovado, OAuth do perfil e escopo `video.publish`; sem isso o job fica `blocked`.
