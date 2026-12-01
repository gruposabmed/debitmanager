# SGG Debt Manager

PROMPT (Lovable)

Crie um aplicativo web responsivo (desktop e mobile) chamado “CRM de Cobrança – SGG v3” para gestão de cobrança ativa (ligações/WhatsApp/e-mail) baseada nos títulos do endpoint SGG v3 GET /contasReceber/.

1) Stack e princípios

Use Supabase (Auth + Database + Row Level Security).

A integração com o SGG deve ser 100% server-side. Nunca chamar a API do SGG direto do navegador.

Base URL do SGG: https://app.sgg.net.br/api/v3/ (com / no final).

Autenticação: HTTP Basic Auth

username = API_KEY (32 caracteres)

password = vazio

Header: Authorization: Basic base64(API_KEY:)

Respeitar rate limit do SGG e tratar HTTP 429 com backoff.

2) Papéis e permissões (RLS)

Perfis:

admin: gerencia usuários, integrações, regras, vê tudo.

supervisor: vê tudo, reatribui, acompanha relatórios.

agent (cobrador): vê somente títulos atribuídos a ele, registra interações e agenda próximos passos.

Aplicar RLS:

agent só lê/edita receivables com assigned_to_user_id = auth.uid().

supervisor/admin leem tudo.

interactions: agent só cria e vê interações dos seus títulos.

3) Modelo de dados (Supabase)

3.1 Tabela clients

id uuid pk

name text

document text (opcional)

phone text (opcional)

email text (opcional)

notes text (opcional)

created_at, updated_at

3.2 Tabela receivables

Armazena títulos importados do SGG + status operacional de cobrança. Campos:

id uuid pk

sgg_id_conta text unique required // mapear do campo id_conta

sgg_id_empresa text (opcional)

sgg_raw jsonb required // armazenar o payload bruto do SGG

client_id uuid fk clients (opcional)

amount numeric (opcional se o payload não trouxer; sempre que possível mapear)

issue_date date (opcional)

due_date date (opcional)

payment_date date (opcional)

installment text (opcional) // parcela

total_installments text (opcional) // total_de_parcelas

financial_situacao text (opcional) // situacao do SGG (string “3”, etc.)

financial_status text required // open/paid/canceled (derivar de situacao e/ou data_pagamento)

collection_status text required // new, calling, promise_to_pay, negotiating, unreachable, disputed, escalated, paid

priority text required // low, medium, high

days_overdue int (calculado no app)

assigned_to_user_id uuid fk auth.users (opcional)

last_contact_at timestamptz (opcional)

next_action_type text // call, whatsapp, email, escalate, none

next_action_at timestamptz (opcional)

promise_date date (opcional)

promise_amount numeric (opcional)

notes text (opcional)

created_at, updated_at

Regras:

Se tiver payment_date preenchida ou financial_status = paid => collection_status deve virar paid.

days_overdue = max(0, hoje - due_date) quando não pago.

3.3 Tabela interactions

id uuid pk

receivable_id uuid fk receivables required

channel text required // phone, whatsapp, email

outcome text required // answered, no_answer, busy, promise, negotiating, paid_confirmed, disputed, reschedule

notes text

promise_date date (opcional)

promise_amount numeric (opcional)

next_action_type text (opcional)

next_action_at timestamptz (opcional)

created_by_user_id uuid fk auth.users required

created_at timestamptz required

Ao criar interaction:

atualizar receivables.last_contact_at = now()

atualizar receivables.collection_status, promise_* e next_action_* conforme outcome

3.4 Tabela sgg_settings (somente admin)

id uuid pk

base_url text default "https://app.sgg.net.br/api/v3/"

api_key text required (mascarar na UI)

id_empresa_padrao text (opcional, para filtrar)

sync_frequency_minutes int default 60

enabled boolean default true

last_sync_at timestamptz

created_at, updated_at

3.5 Tabela sgg_sync_runs

id uuid pk

started_at, finished_at

status text (success/failed)

records_upserted int

records_updated int

http_429_count int

error_message text

4) Integração com o SGG v3 (sincronização)

4.1 Endpoint e parâmetros confirmados

Implementar sync usando:

GET {base_url}contasReceber/

A consulta pode ser feita de dois modos:

Enviar um JSON completo no corpo da requisição GET (data-raw).

Passar os campos como parâmetros no GET.

O app deve usar preferencialmente parâmetros no GET para facilitar logs e paginação.

Parâmetros do SGG (conforme doc):

paginador[pagina] (string, ex.: "0")

paginador[tamanho] (string, ex.: "50")

id_conta

id_empresa

data_emissao

parcela

total_de_parcelas

situacao

data_vencimento

data_pagamento

dataEmissao_aPartirDe

dataEmissao_ate

dataVencimento_aPartirDe

dataVencimento_ate

dataPagamento_aPartirDe

dataPagamento_ate

retornar_faturamento (ex.: "Simplificado")

Exemplo de chamada: https://app.sgg.net.br/api/v3/contasReceber/?paginador[pagina]=0&paginador[tamanho]=50&id_conta=1000

4.2 Estratégia de sync (incremental e barata)

Criar função backend syncReceivablesFromSGG com:

Ler sgg_settings.

Definir paginação: iniciar pagina = 0, tamanho = 50.

Buscar contas a receber por janela de tempo:

Para inadimplência: usar dataVencimento_aPartirDe e dataVencimento_ate (ex.: últimos 90 dias até hoje).

Usar id_empresa se informado.

Loop de paginação:

chamar GET com paginador[pagina] e paginador[tamanho]

parar quando vier vazio ou quando o total de registros indicar fim.

Para cada item retornado:

mapear campos básicos para receivables:

sgg_id_conta = id_conta

sgg_id_empresa = id_empresa

issue_date = data_emissao (se existir)

due_date = data_vencimento

payment_date = data_pagamento

installment = parcela

total_installments = total_de_parcelas

financial_situacao = situacao

sgg_raw = objeto completo

definir financial_status:

se payment_date não vazio => paid

senão => open

upsert por sgg_id_conta

Para novos títulos:

collection_status = new

priority = medium

next_action_type = call

next_action_at = now() + 2h

Registrar execução em sgg_sync_runs.

Tratar HTTP 429 com backoff e registrar http_429_count.

Criar tela Admin “Integração SGG”:

campos: api_key, id_empresa_padrao, sync_frequency_minutes, janela padrão (ex.: 90 dias)

botão “Sincronizar agora”

tabela com runs recentes

5) Telas do CRM (operacional e gestão à vista)

5.1 Dashboard (gestão à vista)

Cards:

Total em aberto

Total vencido

Próximas ações vencidas

Promessas para hoje/amanhã

Gráficos:

Aging (0–7 / 8–15 / 16–30 / >30)

Distribuição por collection_status

Lista “Prioridade alta” (top 20)

5.2 Fila do dia (agents)

Filtrar: assigned_to_user_id = usuário e financial_status != paid

Ordenar: next_action_at asc, depois days_overdue desc

Ações por item:

Ligar: abrir tel:{phone}

WhatsApp: abrir wa.me

Registrar interação: modal rápido (channel, outcome, notes, promise_date/amount, next_action)

5.3 Lista de títulos (supervisor/admin)

filtros: status cobrança, situacao SGG, período, responsável, atraso

reatribuição em massa

agendamento em massa de próxima ação

5.4 Detalhe do título

dados do título + aba “Dados SGG (JSON)”

histórico de interactions (timeline)

botões de status rápidos

6) Regras operacionais

Se houver 3 interações seguidas no_answer/busy, sugerir collection_status = unreachable e escalonamento.

Se promise_date vencer e não pago, voltar para calling e criar next_action imediata.

Se payment_date preencher no sync, travar como paid.

UI: simples, rápida, mobile-first.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://grace-collections.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/4cb2cabc-1dac-4270-adde-767eb9e924b4).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
