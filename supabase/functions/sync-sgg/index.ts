import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  const { data: settings } = await supabase.from("sgg_settings").select("*").limit(1).maybeSingle();
  if (!settings || !settings.enabled) {
    return new Response(JSON.stringify({ error: "SGG integration not configured or disabled." }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const { data: run } = await supabase.from("sgg_sync_runs").insert({ status: "running" }).select().single();
  const runId = run?.id;

  const baseUrl = settings.base_url.endsWith("/") ? settings.base_url : settings.base_url + "/";
  const apiKey = settings.api_key;
  const daysWindow = settings.days_window ?? 90;
  const idEmpresa = settings.id_empresa_padrao;

  const from = new Date();
  from.setDate(from.getDate() - daysWindow);
  const dateFrom = from.toISOString().split("T")[0];
  const dateTo = new Date().toISOString().split("T")[0];

  // SGG uses Basic Auth: username = API_KEY, password = empty
  const credentials = btoa(`${apiKey}:`);
  const headers = { "Authorization": `Basic ${credentials}`, "Content-Type": "application/json" };

  let page = 0;
  const pageSize = 50;
  let totalUpserted = 0;
  let count429 = 0;
  let hasMore = true;

  try {
    while (hasMore) {
      const params = new URLSearchParams({
        "paginador[pagina]": String(page),
        "paginador[tamanho]": String(pageSize),
        "dataVencimento_aPartirDe": dateFrom,
        "dataVencimento_ate": dateTo,
      });
      if (idEmpresa) params.set("id_empresa", idEmpresa);

      let response: Response | null = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        response = await fetch(`${baseUrl}contasReceber/?${params}`, { method: "GET", headers });
        if (response.status === 429) {
          count429++;
          const wait = Math.pow(2, attempt) * 1000;
          await new Promise((r) => setTimeout(r, wait));
          continue;
        }
        break;
      }

      if (!response || !response.ok) {
        const errText = await response?.text();
        throw new Error(`SGG API error: ${response?.status} – ${errText}`);
      }

      const json = await response.json();

      // SGG response format: { resultado: {...} | [{...}], temProximaPagina: bool }
      // resultado can be a single object or an array
      let items: any[];
      if (json.resultado) {
        items = Array.isArray(json.resultado) ? json.resultado : [json.resultado];
      } else if (Array.isArray(json)) {
        items = json;
      } else {
        items = json.data ?? json.itens ?? [];
      }

      if (!items || items.length === 0) { hasMore = false; break; }

      // Deduplicate items by id_conta to avoid "cannot affect row a second time"
      const seen = new Set<string>();
      const uniqueItems = items.filter((item: any) => {
        const key = String(item.id_conta ?? item.id ?? "");
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      // ── 1. Upsert clients ──────────────────────────────────────
      // Extract unique clients (by document OR name) from this batch
      const clientMap = new Map<string, { name: string; document: string | null; phone: string | null; email: string | null }>();
      for (const item of uniqueItems) {
        const name: string = item.nome_cliente ?? item.nome ?? item.razao_social ?? "";
        const document: string | null = item.cnpj ?? item.cpf ?? item.documento ?? null;
        const phone: string | null = item.telefone ?? item.celular ?? null;
        const email: string | null = item.email ?? null;
        const key = document ? document.replace(/\D/g, "") : name.toLowerCase().trim();
        if (key && !clientMap.has(key)) {
          clientMap.set(key, { name: name || "–", document: document ? document.replace(/\D/g, "") : null, phone, email });
        }
      }

      // Upsert clients: split into those with and without document
      const clientUpserts = Array.from(clientMap.values());
      let dbClients: { id: string; document: string | null; name: string }[] = [];

      if (clientUpserts.length > 0) {
        const withDoc = clientUpserts.filter((c) => c.document);
        const withoutDoc = clientUpserts.filter((c) => !c.document);

        // 1. Upsert clients that have a document (CNPJ/CPF) - conflict on document
        if (withDoc.length > 0) {
          const { data } = await supabase
            .from("clients")
            .upsert(
              withDoc.map((c) => ({ name: c.name, document: c.document, phone: c.phone, email: c.email })),
              { onConflict: "document", ignoreDuplicates: false }
            )
            .select("id, document, name");
          dbClients = [...dbClients, ...(data ?? [])];
        }

        // 2. For clients without document: try to find by name first, then insert if not found
        if (withoutDoc.length > 0) {
          const names = withoutDoc.map((c) => c.name);
          const { data: existing } = await supabase
            .from("clients")
            .select("id, document, name")
            .in("name", names)
            .is("document", null);
          const existingNames = new Set((existing ?? []).map((c) => c.name));
          dbClients = [...dbClients, ...(existing ?? [])];

          // Insert only those not already in DB
          const toInsert = withoutDoc.filter((c) => !existingNames.has(c.name));
          if (toInsert.length > 0) {
            const { data: inserted } = await supabase
              .from("clients")
              .insert(toInsert.map((c) => ({ name: c.name, document: null, phone: c.phone, email: c.email })))
              .select("id, document, name");
            dbClients = [...dbClients, ...(inserted ?? [])];
          }
        }
      }

      // Build lookup: key → client_id
      const clientIdLookup = new Map<string, string>();
      for (const c of dbClients) {
        const key = c.document ? c.document.replace(/\D/g, "") : c.name.toLowerCase().trim();
        clientIdLookup.set(key, c.id);
      }

      // ── 2. Upsert receivables ──────────────────────────────────
      const upserts = uniqueItems.map((item: any) => {
        const paymentDate = item.data_pagamento && item.data_pagamento.trim() !== "" ? item.data_pagamento : null;
        const situacao = item.situacao ? String(item.situacao).trim() : null;
        const cancelada = item.cancelada === "1" || item.cancelada === 1;

        let financialStatus = "open";
        if (paymentDate || (situacao && situacao.toLowerCase().includes("paga"))) {
          financialStatus = "paid";
        } else if (cancelada || (situacao && situacao.toLowerCase().includes("cancelada"))) {
          financialStatus = "canceled";
        }

        const name: string = item.nome_cliente ?? item.nome ?? item.razao_social ?? "";
        const document: string | null = item.cnpj ?? item.cpf ?? item.documento ?? null;
        const clientKey = document ? document.replace(/\D/g, "") : name.toLowerCase().trim();
        const clientId = clientIdLookup.get(clientKey) ?? null;

        return {
          sgg_id_conta: String(item.id_conta ?? item.id ?? `${page}-${Math.random()}`),
          sgg_id_empresa: item.id_empresa ? String(item.id_empresa) : null,
          sgg_raw: item,
          amount: parseFloat(item.valor ?? item.valor_cobrado ?? "0") || null,
          issue_date: item.data_emissao || null,
          due_date: item.data_vencimento || null,
          payment_date: paymentDate,
          installment: item.parcela ? String(item.parcela) : null,
          total_installments: item.total_de_parcelas ? String(item.total_de_parcelas) : null,
          financial_situacao: situacao,
          financial_status: financialStatus,
          collection_status: financialStatus === "paid" ? "paid" : (financialStatus === "canceled" ? "paid" : "new"),
          priority: "medium",
          next_action_type: financialStatus === "paid" || financialStatus === "canceled" ? "none" : "call",
          next_action_at: financialStatus === "paid" || financialStatus === "canceled" ? null : new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
          client_id: clientId,
        };
      });

      const { error: upsertError } = await supabase
        .from("receivables")
        .upsert(upserts, { onConflict: "sgg_id_conta", ignoreDuplicates: false });

      if (upsertError) throw new Error(`Upsert error: ${upsertError.message}`);
      totalUpserted += upserts.length;

      // Use temProximaPagina from SGG response for pagination
      if (json.temProximaPagina === true) {
        page++;
      } else if (items.length < pageSize) {
        hasMore = false;
      } else {
        page++;
      }
    }

    await supabase.from("sgg_settings").update({ last_sync_at: new Date().toISOString() }).eq("id", settings.id);

    if (runId) {
      await supabase.from("sgg_sync_runs").update({
        status: "success", finished_at: new Date().toISOString(),
        records_upserted: totalUpserted, http_429_count: count429,
      }).eq("id", runId);
    }

    return new Response(JSON.stringify({ success: true, records_upserted: totalUpserted, http_429_count: count429 }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    if (runId) {
      await supabase.from("sgg_sync_runs").update({
        status: "failed", finished_at: new Date().toISOString(),
        http_429_count: count429, error_message: err.message,
      }).eq("id", runId);
    }
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
