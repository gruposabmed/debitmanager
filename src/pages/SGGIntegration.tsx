import { useAuth } from "@/contexts/AuthContext";
import { Navigate } from "react-router-dom";

export default function SGGIntegration() {
  const { isAdmin } = useAuth();
  if (!isAdmin) return <Navigate to="/" replace />;
  return <SGGIntegrationContent />;
}

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { formatDateTime } from "@/lib/formatters";
import { Zap, Save, RefreshCw, CheckCircle2, XCircle, Clock, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";

function SGGIntegrationContent() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [syncing, setSyncing] = useState(false);

  const { data: settings } = useQuery({
    queryKey: ["sgg-settings"],
    queryFn: async () => {
      const { data } = await supabase.from("sgg_settings").select("*").limit(1).maybeSingle();
      return data;
    },
  });

  const { data: runs = [] } = useQuery({
    queryKey: ["sgg-runs"],
    queryFn: async () => {
      const { data } = await supabase.from("sgg_sync_runs").select("*").order("started_at", { ascending: false }).limit(10);
      return data ?? [];
    },
  });

  const [form, setForm] = useState({
    api_key: "",
    id_empresa_padrao: "",
    sync_frequency_minutes: 60,
    days_window: 90,
    enabled: true,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!form.api_key.trim()) throw new Error("Informe a API Key do SGG.");
      const payload = {
        api_key: form.api_key,
        id_empresa_padrao: form.id_empresa_padrao || null,
        sync_frequency_minutes: form.sync_frequency_minutes,
        days_window: form.days_window,
        enabled: form.enabled,
        base_url: "https://app.sgg.net.br/api/v3/",
      };
      if (settings?.id) {
        const { error } = await supabase.from("sgg_settings").update(payload).eq("id", settings.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("sgg_settings").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sgg-settings"] });
      toast({ title: "Configurações salvas!" });
    },
    onError: (e: any) => toast({ variant: "destructive", title: "Erro", description: e.message }),
  });

  const handleSync = async () => {
    setSyncing(true);
    try {
      const { error, data } = await supabase.functions.invoke("sync-sgg");
      if (error) throw error;
      toast({ title: "Sincronização concluída!", description: `${(data as any)?.records_upserted ?? 0} títulos sincronizados.` });
      qc.invalidateQueries({ queryKey: ["sgg-runs"] });
      qc.invalidateQueries({ queryKey: ["receivables-dashboard"] });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Erro na sincronização", description: e.message });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="p-6 space-y-6 animate-fade-in max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Zap className="w-6 h-6 text-primary" />
          Integração SGG v3
        </h1>
        <p className="text-muted-foreground text-sm mt-0.5">Configure e monitore a sincronização de títulos com o SGG.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Configurações</CardTitle>
          <CardDescription>A API Key é armazenada com segurança no servidor.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>API Key do SGG *</Label>
            <Input
              type="password"
              placeholder={settings ? "••••••••••••••••••••••••••••••••" : "Insira a API Key de 32 caracteres"}
              value={form.api_key}
              onChange={(e) => setForm({ ...form, api_key: e.target.value })}
            />
            <p className="text-xs text-muted-foreground">Autenticação via HTTP Basic Auth (username = API Key, password = vazio)</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>ID Empresa padrão (opcional)</Label>
              <Input placeholder="Ex: 1" value={form.id_empresa_padrao} onChange={(e) => setForm({ ...form, id_empresa_padrao: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Janela de vencimento (dias)</Label>
              <Input type="number" min={7} max={365} value={form.days_window} onChange={(e) => setForm({ ...form, days_window: parseInt(e.target.value) })} />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Frequência de sync (minutos)</Label>
              <Input type="number" min={15} value={form.sync_frequency_minutes} onChange={(e) => setForm({ ...form, sync_frequency_minutes: parseInt(e.target.value) })} />
            </div>
            <div className="flex items-center gap-3 pt-6">
              <Switch checked={form.enabled} onCheckedChange={(v) => setForm({ ...form, enabled: v })} />
              <Label>Sincronização habilitada</Label>
            </div>
          </div>
          {settings && (
            <div className="text-xs text-muted-foreground p-3 rounded-lg bg-muted/30">
              Último sync: {formatDateTime(settings.last_sync_at)}
            </div>
          )}
          <div className="flex gap-3 pt-2 flex-wrap">
            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} className="gap-1.5">
              <Save className="w-4 h-4" />
              {saveMutation.isPending ? "Salvando..." : "Salvar configurações"}
            </Button>
            <Button variant="outline" onClick={handleSync} disabled={syncing || !settings} className="gap-1.5">
              <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "Sincronizando..." : "Sincronizar agora"}
            </Button>
          </div>
          {!settings && (
            <p className="text-xs text-amber-600 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" /> Salve as configurações primeiro.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Histórico de sincronizações</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {runs.length === 0 ? (
            <p className="text-muted-foreground text-sm p-6">Nenhuma sincronização realizada ainda.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/20">
                    <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Início</th>
                    <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Status</th>
                    <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Upsert</th>
                    <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">429s</th>
                    <th className="text-left px-4 py-2.5 font-medium text-muted-foreground hidden md:table-cell">Erro</th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((run: any) => (
                    <tr key={run.id} className="border-b">
                      <td className="px-4 py-2.5 text-xs">{formatDateTime(run.started_at)}</td>
                      <td className="px-4 py-2.5">
                        {run.status === "success" ? (
                          <Badge variant="outline" className="gap-1 text-green-600 border-green-200 bg-green-50"><CheckCircle2 className="w-3 h-3" /> Sucesso</Badge>
                        ) : run.status === "running" ? (
                          <Badge variant="outline" className="gap-1 text-amber-600 border-amber-200 bg-amber-50"><Clock className="w-3 h-3" /> Executando</Badge>
                        ) : (
                          <Badge variant="outline" className="gap-1 text-red-600 border-red-200 bg-red-50"><XCircle className="w-3 h-3" /> Falhou</Badge>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">{run.records_upserted ?? 0}</td>
                      <td className="px-4 py-2.5 text-right">{run.http_429_count ?? 0}</td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground max-w-[200px] truncate hidden md:table-cell">{run.error_message ?? "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
