# Runbook de go-live — disparo de e-mails

## A. Pré-requisitos

- [ ] Configurar a Secret `RESEND_API_KEY` no projeto Supabase para as Edge Functions.
- [ ] Verificar no Resend o domínio do remetente e publicar/confirmar os registros SPF e DKIM solicitados.
- [ ] No app, abrir **Administração → Gestão de Informações**, seção **Disparo de E-mails**, preencher **Endereço do remetente** (`email_from_email`) com um endereço desse domínio e clicar **Salvar**. O nome do remetente também pode ser configurado nessa seção.
- [ ] Preencher **Endereço para resposta** (`email_reply_to`) se desejado; é opcional.
- [ ] Confirmar que o segredo de descadastro está configurado no servidor. O motor se recusa a enviar se não puder assinar links de descadastro.
- [ ] Confirmar que o cron da função `email-campaign-send` está ativo e executa a cada minuto.

## B. Limites e impacto no calendário

- A cota global atual é de **90 e-mails por dia**, somando todas as campanhas e considerando o dia de Brasília.
- O motor processa até **200 e-mails por execução**, limitado também a **8 envios por segundo**, e é acionado a cada minuto.
- Na prática, uma base de aproximadamente **2.781 destinatários** requer cerca de **31 dias** para ser enviada, sem contar falhas ou outros envios que consumam a cota.
- A cota é compartilhada: se duas campanhas estiverem agendadas no mesmo dia, a primeira pode consumir os 90 envios; a segunda só avançará quando houver cota no dia seguinte.
- Planeje e acompanhe cada degrau da homologação considerando a cota: os envios de campanhas de homologação também a consomem. Não dispare os degraus em sequência no mesmo dia esperando que todos sejam processados integralmente.

## C. Homologação em escala crescente

Faça cada degrau em uma campanha separada e avance somente depois de observar a campanha e os eventos no Resend. Antes de cada disparo, verifique o público estimado no modal **Novo disparo em massa**. Para montar públicos pequenos, use os filtros existentes em **Perfil dos destinatários**, **Faixas** e **Filtros avançados** (academias, situação do vínculo/anuidade, federado, cadastro completo, idade e data de cadastro); refine-os até obter o tamanho desejado. Não prossiga se a estimativa não corresponder ao público planejado.

Para cada degrau, antes do disparo em massa:

1. Em **Disparo de E-mails → Templates**, abra o template em edição e use **Enviar teste**. Informe remetente e destinatário no modal e confira a mensagem recebida. O teste avulso envia um e-mail real.
2. Volte a **Disparos** e use **Novo disparo** (ou **Disparar** junto ao template) para escolher o template e configurar os filtros da etapa. Selecione **Enviar agora** e confirme que o público estimado é o esperado.
3. Após criar a campanha, abra seus detalhes pela ação de visualização. Confira **Enviados**, **Falhas**, **Excluídos por descadastro**, o **Status** e a seção **Falhas**. No painel do Resend, confira entregas, bounces e marcações de spam.
4. Espere **pelo menos um dia de Brasília** entre etapas, para observar resultados e respeitar a cota. Avance somente se não houver falhas nem bounce duro. Se houver qualquer bounce duro ou falha, interrompa a progressão e investigue antes de continuar.

| Etapa | Público da campanha | Critério antes de avançar |
| --- | ---: | --- |
| 1 | Um destinatário controlado e autorizado | Sem falhas nem bounce duro; conferir entrega e conteúdo. |
| 2 | Dez destinatários controlados e autorizados | Sem falhas nem bounce duro; revisar também os eventos individuais no Resend. |
| 3 | Cem destinatários selecionados com filtros apropriados | Sem falhas nem bounce duro; confirmar a qualidade de entrega e ausência de spam. |
| 4 | Lote real, com o público e filtros aprovados para produção | Acompanhar a campanha e o Resend ao longo do envio, respeitando a cota diária. |

**Importante:** cada teste avulso é um envio real ao destinatário informado; faça-o apenas com uma caixa autorizada para homologação. A cota diária de 90 do motor é compartilhada pelas campanhas. Considere também os limites e a política de envio da conta Resend.

## D. Conferência de entregabilidade e descadastro

- No painel do Resend, examine eventos de entrega, bounces e reclamações de spam para os envios de cada etapa. Não avance diante de bounce duro; investigue e corrija endereço, domínio ou reputação.
- Abra uma mensagem recebida e confirme que o rodapé de descadastro está visível e utilizável.
- Examine os cabeçalhos da mensagem recebida e confirme a presença de `List-Unsubscribe`.
- Use o link assinado de descadastro e conclua a confirmação na página pública. Confirme que o endereço aparece em **Disparo de E-mails → Descadastros** com o motivo de descadastro.
- Em um envio posterior planejado, confirme que o endereço descadastrado é excluído do público e não recebe a campanha. A exclusão também deve ser refletida em **Excluídos por descadastro** nos detalhes da campanha.

## E. Verificação final de segurança — resultados já apurados

- As funções de e-mail exigem ADMIN: JWT validado e `profiles.role = 'ADMIN'`. A única exceção é a função pública de descadastro, que exige um token HMAC assinado.
- A chave do Resend nunca chega ao navegador: não há referência a ela nos arquivos do cliente, e a função de teste passou a obtê-la exclusivamente da Secret do servidor.
- O HTML dos e-mails é sanitizado no servidor antes do envio.
- RLS está habilitada em todas as tabelas do módulo. `app_secrets` tem RLS habilitada e nenhuma policy, ficando inacessível ao cliente.
- Privilégios excessivos foram revogados: `anon` não tem acesso às tabelas do módulo; `authenticated` só lê campanhas e destinatários (escrita exclusivamente pelo servidor) e mantém leitura/escrita de templates e descadastros, como usado pela tela de administração. `TRUNCATE`, `TRIGGER` e `REFERENCES` foram removidos de `authenticated`.
- No bucket `email-assets`, upload, atualização e exclusão são restritos a ADMIN; a leitura é pública.
- A idempotência por `request_id`, protegida por índice único, garante no máximo uma campanha por submissão. O motor usa lease para impedir o processamento concorrente da mesma campanha.
- Única janela residual conhecida: se o processo cair depois que o Resend aceitar um lote e antes de o status ser gravado, uma nova tentativa pode reenviar aquele lote.

## F. Operação

- Na tela **Disparo de E-mails → Disparos**, abra os detalhes da campanha para acompanhar progresso, status, enviados, falhas e destinatários excluídos por descadastro.
- Use **Pausar** para interromper temporariamente, **Retomar** para continuar e **Cancelar** para encerrar o disparo; o cancelamento pede confirmação e não pode ser desfeito. Essas ações estão disponíveis conforme o status da campanha.
- Se a seção **Falhas** listar destinatários, use **Reenviar falhas** para devolver esses endereços à fila e analise a mensagem de erro exibida antes de insistir em um endereço inválido.
- Se a cota diária for atingida, aguarde a próxima virada do dia de Brasília para o envio continuar. A cota é compartilhada entre campanhas: priorize a campanha necessária e evite programar várias contando com o mesmo saldo diário.
- Se o status permanecer **Agendado**, confirme que o cron `email-campaign-send` está ativo a cada minuto, que **Endereço do remetente** (`email_from_email`) está preenchido em **Administração → Gestão de Informações → Disparo de E-mails** e que a Secret `RESEND_API_KEY` está presente no projeto Supabase. Confira também os detalhes da campanha e o painel do Resend antes de retomar ou cancelar.
