# Estrutura Oficial do Banco de Dados (Espelho)

Este arquivo reflete a estrutura exata que o código espera encontrar no Supabase. Qualquer alteração no código que exija novos campos deve ser precedida pela atualização deste arquivo e envio do SQL correspondente ao usuário.

## 1. Tipos Enumerados (Enums)
- `registration_status`: `PENDING`, `APPROVED`, `REJECTED`
- `document_status`: `MISSING`, `PENDING`, `APPROVED`, `REJECTED`
- `payment_status`: `PENDING`, `PAID`, `OVERDUE`
- `user_role`: `STUDENT`, `PROFESSOR`, `ADMIN`
- `email_campaign_status`: `SCHEDULED`, `RUNNING`, `PAUSED`, `COMPLETED`, `FAILED`, `CANCELLED`
- `email_recipient_status`: `PENDING`, `SENDING`, `SENT`, `FAILED`, `SKIPPED`, `SUPPRESSED`, `CANCELLED`
- `email_suppression_reason`: `UNSUBSCRIBE`, `BOUNCE`, `COMPLAINT`, `MANUAL`

## 2. Perfis de Usuários (`public.profiles`)
| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `id` | uuid (PK) | Referência a auth.users |
| `federation_id` | serial | ID sequencial de federado (ex: 00001) |
| `full_name` | text | Nome completo |
| `email` | text | Email de contato |
| `dob` | date | Data de nascimento |
| `role` | user_role | Papel no sistema |
| `is_boarding_complete`| boolean | Status do onboarding |
| `profile_image_url` | text | URL da foto no storage |
| `nationality` | text | Nacionalidade |
| `cpf` | text | CPF formatado |
| `gender` | text | Gênero |
| `payment_status` | payment_status | Status da anuidade |
| `theme` | text | Preferência de tema (light/dark) |
| `address` | jsonb | {zip, street, city, state, number, complement} |
| `belt` | text | Faixa atual |
| `belt_history` | jsonb | Datas de cada graduação |
| `doc_identity_status` | document_status | Status do RG/CNH |
| `doc_identity_url` | text | Link do arquivo |
| `doc_medical_status` | document_status | Status do Atestado |
| `doc_medical_url` | text | Link do arquivo |
| `academy_id` | uuid | Vínculo com a academia (FK) |
| `academy_status` | registration_status| Status da aprovação pelo professor |

## 3. Academias (`public.academies`)
| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `id` | uuid (PK) | ID único |
| `owner_id` | uuid | Referência ao professor (auth.users) |
| `name` | text | Nome da unidade |
| `team_name` | text | Nome da equipe/bandeira |
| `cnpj` | text | CNPJ (opcional) |
| `responsible_cpf` | text | CPF do professor |
| `phone` | text | Telefone de contato |
| `address` | jsonb | Endereço completo |
| `certificate_url` | text | Diploma de Faixa Preta |
| `identity_url` | text | Documento do professor |
| `status` | registration_status| Status de aprovação pela CBJJS |

## 4. Eventos (`public.events`)
| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `id` | uuid (PK) | ID único |
| `name` | text | Título do campeonato |
| `date_display` | text | Ex: "24 e 25" |
| `month_display` | text | Ex: "JANEIRO" |
| `location` | text | Local do evento |
| `registration_link` | text | Link externo (SouCompetidor) |
| `image_url` | text | Banner do evento |
| `category` | text | Modalidade (Gi, NoGi ou Gi & NoGi) |

## 5. Solicitações (`public.profile_change_requests`)
Gerencia pedidos de troca de faixa que dependem de aprovação do professor ou admin.

## 6. Configurações (`public.system_settings`)
| Chave | Valor | Uso |
| :--- | :--- | :--- |
| `registration_fee` | 120,00 | Valor cobrado no onboarding |
| `login_banner_text` | ... | Frase de impacto na tela inicial |
| `email_from_name` | CBJJS | Nome do remetente dos disparos |
| `email_from_email` | (vazio) | E-mail remetente — domínio verificado no Resend |
| `email_reply_to` | (vazio) | E-mail de resposta dos disparos |
| `email_batch_size` | 200 | E-mails enviados por lote |
| `email_daily_limit` | 90 | Limite de e-mails por dia (teto do plano contratado no Resend) |
| `email_rate_per_second` | 8 | Requisições por segundo no provedor |
| `email_unsubscribe_footer` | ... | Texto do rodapé de descadastro |

## 7. Templates de E-mail (`public.email_templates`)
Modelos reutilizáveis de mensagem. Acesso restrito a `ADMIN`.

| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `id` | uuid (PK) | ID único |
| `name` | text | Nome do template |
| `subject` | text | Assunto (aceita variáveis `{{...}}`) |
| `body_html` | text | Conteúdo do e-mail (HTML limpo no servidor) |
| `created_by` | uuid | Autor da criação (auth.users) |
| `updated_by` | uuid | Autor da última edição |
| `created_at` | timestamptz | Criação |
| `updated_at` | timestamptz | Última edição (trigger `handle_updated_at`) |

## 8. Disparos (`public.email_campaigns`)
Cada linha é um disparo em massa. O assunto e o conteúdo são **copiados** do template no momento da criação, para que editar o template depois não altere um disparo já agendado ou concluído. Acesso de leitura restrito a `ADMIN`; a escrita acontece apenas via Edge Function com `service_role`.

| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `id` | uuid (PK) | ID único |
| `request_id` | text (único, nulo) | Chave de idempotência enviada pelo cliente; garante no máximo um disparo por submissão |
| `template_id` | uuid (FK) | Template de origem (nulo se o template for excluído) |
| `template_name` | text | Nome do template no momento do disparo |
| `subject` | text | Assunto copiado |
| `body_html` | text | Conteúdo copiado |
| `from_name` / `from_email` / `reply_to` | text | Remetente usado naquele disparo |
| `audience_filter` | jsonb | Filtros escolhidos (auditoria e reprodução) |
| `audience_summary` | text | Texto legível do público (ex: "Alunos · Branca, Azul") |
| `total_recipients` | integer | Total de destinatários únicos na fila |
| `sent_count` / `failed_count` / `suppressed_count` | integer | Contadores atualizados a cada lote |
| `status` | email_campaign_status | Status do disparo |
| `scheduled_at` | timestamptz | Data/hora agendada |
| `started_at` / `finished_at` / `paused_at` / `cancelled_at` | timestamptz | Linha do tempo do disparo |
| `locked_until` | timestamptz (nulo) | Lease do motor de envio; um disparo `RUNNING` só pode ser retomado após o vencimento |
| `batch_size` | integer | E-mails por lote (nulo = usa o global) |
| `daily_limit` | integer | Limite diário próprio (nulo = usa o global) |
| `last_error` | text | Último erro relevante |
| `created_by` / `created_at` / `updated_at` | — | Autoria |

## 9. Fila de Destinatários (`public.email_campaign_recipients`)
Um registro por destinatário de cada disparo. É a fonte da verdade do progresso ("X de Y enviados"). Escrita exclusiva do motor de envio (`service_role`).

| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `id` | bigint (PK, identity) | Ordem de envio |
| `campaign_id` | uuid (FK) | Disparo |
| `profile_id` | uuid (FK) | Usuário destinatário |
| `email` | text | E-mail usado no envio |
| `recipient_name` / `recipient_belt` / `recipient_academy` | text | Dados copiados para as variáveis `{{nome}}`, `{{faixa}}`, `{{academia}}` |
| `status` | email_recipient_status | Situação individual do envio |
| `attempts` | integer | Tentativas realizadas; o motor incrementa ao registrar o resultado final de um lote |
| `provider_message_id` | text | ID da mensagem no Resend |
| `last_error` | text | Motivo da falha |
| `sent_at` | timestamptz | Momento do envio |
| `created_at` | timestamptz | Criação |

Restrição única `(campaign_id, profile_id)` — impede envio duplicado para a mesma pessoa no mesmo disparo.

## 10. Lista de Supressão (`public.email_suppressions`)
Quem entra aqui não recebe mais nenhum disparo. O campo `email` é sempre gravado normalizado (minúsculo e sem espaços nas pontas).

| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `id` | uuid (PK) | ID único |
| `email` | text (único) | E-mail suprimido |
| `profile_id` | uuid (FK) | Perfil relacionado (nulo se não identificado) |
| `reason` | email_suppression_reason | Motivo da supressão |
| `source_campaign_id` | uuid (FK) | Disparo que originou a supressão |
| `notes` | text | Observações |
| `created_by` | uuid | Quem suprimiu (nulo = descadastro pelo próprio usuário) |
| `created_at` | timestamptz | Criação |

## 11. Armazenamento (`storage.buckets`)
| Bucket | Público | Uso |
| :--- | :--- | :--- |
| `email-assets` | Sim | Imagens inseridas nos templates de e-mail (escrita restrita a `ADMIN`) |

## 12. Segredos internos (`public.app_secrets`)
Tabela de segredos internos usada exclusivamente por código confiável no servidor. RLS habilitado; leitura concedida somente a `service_role`. Nenhum destes valores deve ser exposto ao navegador.

| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `key` | text (PK) | Identificador do segredo |
| `value` | text | Valor secreto; nunca retornado ao cliente ou registrado em logs |
| `description` | text | Descrição opcional |
| `created_at` | timestamptz | Criação |

| Chave | Uso |
| :--- | :--- |
| `email_worker_token` | Autentica a execução agendada do motor de envio, disparada pelo `pg_cron`. |
| `email_unsubscribe_secret` | Assina os links de descadastro enviados nos e-mails, impedindo que alguém descadastre outra pessoa. |

## 13. Agendamento do motor de envio (`pg_cron`)
O job `email-campaign-send` executa a cada minuto e chama a Edge Function `email-campaign-send` para processar uma campanha agendada ou retomar um lease vencido.

## 14. Descadastro
- Todo e-mail de campanha recebe, no rodapé, um link de descadastro com **token assinado** (HMAC-SHA256 com `email_unsubscribe_secret`), além do cabeçalho nativo `List-Unsubscribe` com descadastro em um clique.
- A Edge Function pública `email-unsubscribe` responde ao link: `GET` mostra a página de confirmação (nunca altera nada, porque leitores de e-mail pré-carregam links) e `POST` registra o descadastro.
- O registro entra em `email_suppressions` com `reason = 'UNSUBSCRIBE'` e `created_by` nulo, identificando um descadastro feito pelo próprio destinatário.
- Quem se descadastra sai imediatamente da fila dos disparos ainda não processados: seus destinatários `PENDING` passam para `SKIPPED`. O motor também ignora a lista de supressão no momento do envio.