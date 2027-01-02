# Modelo de dados conceitual

A tabela reúne conceitos de produto e estruturas persistidas. As tabelas de planos, direitos e assinaturas representam escopo futuro; hoje o servidor responde o plano sem guardá-lo (ADR-046). Para consultar colunas, restrições e índices efetivos, use as [migrações do backend](../../backend/migrations). O ADR-036 retirou o registro de autorizações por versão.

| Entidade | Campos essenciais |
|---|---|
| users | id, auth_subject, display_name, status, is_moderator, is_admin, created_at |
| platform_role_changes | actor_id, target_id, role, granted, changed_at |
| user_credentials | user_id, email (único), password_hash (Argon2id; nulo até definir) |
| auth_sessions | id, user_id, csrf_hash (web), expires_at, revoked_at, revoked_reason |
| auth_refresh_tokens | token_hash, session_id, used_at |
| password_reset_tokens | token_hash, user_id, expires_at, used_at |
| auth_attempts | bucket (hash), window_started_at, attempts |
| ministries | id, name, created_by, kind (`group` ou `personal`; no máximo um `personal` por criador) |
| ministry_members | ministry_id, user_id, status, role_id, left_at |
| ministry_roles | id, ministry_id, name |
| role_permissions | role_id, capability |
| invitations | id, ministry_id, role_id, token_hash, created_at, status, expires_at (nulo no link de grupo; só os convites antigos têm prazo) |
| songs | id, title, authors, artist, status, youtube_url, spotify_url (ADR-026), main_song_id (a principal; nulo na própria principal) e version_kind (complete, simplified ou riff) (ADR-051), genres (só com a categoria `fellowship`, BR83) |
| artists | id, name, search_key (único) (ADR-030) |
| song_artists | song_id e artist_id (chave primária composta), position (0 a 4, única por música) (ADR-030) |
| song_versions | id, song_id, chordpro, original_key, revision, status, proposed_youtube_url, proposed_spotify_url (ADR-034), proposed_moments, proposed_seasons, proposed_themes (ADR-039), proposed_genres (BR83; nulo nas propostas anteriores), proposed_artists (text[] opcional com os nomes na ordem proposta) |
| song_tags | song_id, moment, season, celebration |
| moderation_cases | id, version_id, status, reviewer_id, reason |
| locations | id, ministry_id, name, search_key (única por ministério) |
| events | id, ministry_id, type, title, starts_at, timezone, location, location_id (opcional), region, status, version, end_date e end_time (só retiro, ADR-025), series_id (a primeira data do mesmo evento; nulo nela e no evento de uma data só, ADR-040), recurrence_id (a repetição de onde a ocorrência veio; nulo no evento avulso e sempre que há series_id), recurrence_date (a data local que a regra deu; única por repetição) e recurrence_detached (editada só nesta data), ADR-043 |
| event_recurrences | id, ministry_id, type (missa, ensaio, louvor e adoração ou resenha/fraternidade), title, timezone, location, location_id, start_time, starts_on, frequency, repeat_interval (1 a 99), weekdays, month_day, month_week e weekday (cada um só na frequência que o usa), until_date ou occurrence_count (1 a 500), generated_until, complete, ended_at, created_by, version (ADR-043) |
| playlists | id, owner_id (conta), name (1 a 80), revision (≥ 1), created_at, updated_at (ADR-037) |
| playlist_songs | playlist_id (apaga em cascata), song_id, position (0 a 199, única por playlist), sound_key e capo (ambos nulos ou tom e casa de 0 a 12). Chave primária (playlist_id, song_id) (ADR-037) |
| setlists | id, event_id (a primeira data do evento, ADR-040), published_revision_id, draft_moments (text[] com os momentos de nome livre do rascunho, na ordem, também os sem música, ADR-059), moments_type (mass, retreat ou wedding; só no ensaio com momentos, BR76) |
| setlist_revisions | id, setlist_id, revision, state, created_by, moments_type (o do ensaio com momentos, como publicado; volta a nulo quando ele vira o evento, BR77) |
| setlist_draft_items e setlist_revision_items | Cada ocorrência guarda a versão da música, posição, momento, event_key (tom de execução) capo (smallint obrigatório de 0 a 12, padrão 0) e notes (jsonb, lista de público e texto, padrão vazia; ADR-058) |
| song_notes | user_id e song_id (chave primária composta), text (1 a 500), updated_at. Particular: só a própria conta lê (BR72, ADR-058) |
| moment_templates | id, owner_id (conta), type (mass, retreat ou wedding), name (1 a 60), description (até 200), moments (text[], 1 a 40; no de missa, os códigos do rito), revision (≥ 1), created_at, updated_at. Particular: só a própria conta lê (BR73, ADR-059); o que é de todos são as cópias aprovadas, na tabela abaixo |
| moment_template_submissions | id, template_id (nulo só na cópia que ficou depois da eliminação da conta), type, name, description e moments (cópia do template no envio), status (pending, approved, rejected, cancelled, withdrawn, replaced ou taken-down), reason (só em rejected e taken-down), submitted_at. No máximo uma pending e uma approved por template (BR78) |
| setlist_shares | id, event_id (apaga em cascata), ministry_id (o do evento ao gerar; apaga em cascata), code_hash (SHA-256 em hexadecimal, único), created_by (fica nulo se a conta for apagada), created_at (ADR-041) |
| roster_entries | event_id (apaga em cascata) e user_id (chave primária composta), functions (códigos do domínio) e custom_functions (nomes criados), ao menos uma das duas; answer (pending, going ou not_going), reason (1 a 200, só com not_going; apagado 30 dias depois do evento), assigned_by (nulo se a conta for apagada), assigned_at, answered_at (nulo só com pending), rescheduled_at (quando a data mudou e a resposta foi pedida de novo), announces_reschedule (se é desta data que sai o aviso) (BR59, ADR-054) |
| event_guest_links | id, event_id (a data que o convite mostra) e series_id (a primeira data do evento), ministry_id (o do evento ao gerar), todos apagados em cascata, code_hash (SHA-256 em hexadecimal, único), created_by (fica nulo se a conta for apagada), created_at (BR62, ADR-055) |
| event_guests | series_id e user_id (chave primária composta), ministry_id (o que convidou), joined_at, removed_at (quando a coordenação tirou a pessoa; só um link posterior a traz de volta) (BR62, ADR-055) |
| liturgical_days | id, date, region, celebration, season, color, source_version |
| user_preferences | user_id, theme, font_size, show_chords |
| personal_item_preferences | user_id, item_id, personal_key |
| plans / entitlements | plan_id, capability, limits |
| subscriptions | id, owner_user_id, plan_id, status, provider_ref (titular provisório) |
| audit_events | id, actor_id, action, song_id e version_id, ou template_submission_id (sem chave estrangeira, para a decisão sobreviver ao template), note, occurred_at. Cada registro é de uma música ou de um template |
| notification_preferences | user_id (chave primária), setlist_enabled, setlist_lead_days (1, 2, 3, 5 ou 7), setlist_repeat_hours (12, 24, 48 ou nulo, uma vez), start_enabled, start_lead_minutes (15, 30, 60, 120, 180 ou 1440), roster_enabled, updated_at; sem linha, valem os padrões (BR44, ADR-044) |
| push_subscriptions | id, user_id, session_id (única; apaga em cascata), platform (android, ios ou web), token (único por plataforma; só no app), endpoint (único), p256dh e auth (só no navegador), created_at, last_used_at, expired_at (o serviço de push recusou o endereço; espera a renovação); a rodada dos avisos apaga as de sessões encerradas (BR45, ADR-044) |
| notification_deliveries | user_id, event_id (apaga em cascata), kind (setlist, start, roster-assigned, roster-rescheduled, roster-reminder ou roster-declined), due_at (o instante previsto), sent_at; chave primária (user_id, event_id, kind, due_at), gravada antes do envio (ADR-044) |
| signup_notice_preferences | user_id (chave primária), push_enabled, email_enabled, updated_at; sem linha, os dois ligados (BR85, ADR-060) |
| signup_notices | recipient_id, user_id (a conta nova), claimed_at; chave primária (recipient_id, user_id), gravada antes do envio e apagada depois de um dia (ADR-060) |
| signup_digests | recipient_id, day, claimed_at; chave primária (recipient_id, day) (ADR-060) |

Relações: users N:N ministries via members; ministry 1:N events; ministry 1:N event_recurrences; event_recurrence 1:N events (as ocorrências, cada uma com repertório próprio); ministry 1:N locations; location 1:N events; event N:1 setlist (as datas do mesmo evento dividem um, ADR-040); event 1:N setlist_shares; setlist 1:N revisions; revision 1:N items; song N:N artists via song_artists; song 1:N versions. IDs UUID; timestamps UTC; unicidade de associação e posição por revisão; validação de escopo de ministério. Modelo conceitual, não migration executável. Revisar titular da assinatura antes de implementar cobrança.

## Artistas do catálogo

```mermaid
erDiagram
    SONGS ||--o{ SONG_ARTISTS : "tem vínculos ordenados"
    ARTISTS ||--o{ SONG_ARTISTS : "é associado a músicas"
    SONGS {
        uuid id PK
        text artist "crédito exibido"
    }
    ARTISTS {
        uuid id PK
        text name
        text search_key UK
    }
    SONG_ARTISTS {
        uuid song_id PK, FK
        uuid artist_id PK, FK
        smallint position "única por música"
    }
```

A aprovação de uma versão com novos créditos substitui os vínculos em `song_artists` e atualiza `songs.artist` e `songs.search_text` na transação de revisão. A identidade de cada artista continua compartilhada por nome normalizado. O banco admite registros sem vínculos. Para um novo envio, a aplicação exige de um a cinco artistas distintos e grava os vínculos com a música e a primeira versão na mesma transação. [ADR-030](ARCHITECTURE.md#adr-030--tabela-de-artistas) · [Migração](../../backend/migrations/1796511600000_artists.sql)
