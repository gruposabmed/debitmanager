import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/formatters";
import { ArrowLeft, Building2, Phone, Mail, HandshakeIcon, Plus, CheckCircle2, XCircle, Clock, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { CollectionStatusBadge, FinancialStatusBadge } from "@/components/badges/StatusBadges";
import { useToast } from "@/hooks/use-toast";
import NegotiationModal from "@/components/negotiations/NegotiationModal";

const NEG_STATUS: Record<string, { label: string; color: string }> = {
  active:    { label: "Em andamento", color: "bg-blue-100 text-blue-700" },
  fulfilled: { label: "Cumprido",     color: "bg-green-100 text-green-700" },
  broken:    { label: "Quebrado",     color: "bg-red-100 text-red-700" },
  canceled:  { label: "Cancelado",    color: "bg-muted text-muted-foreground" },
};

export default function ClientDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [negModalOpen, setNegModalOpen] = useState(false);

  const { data: client, isLoading } = useQuery({
    queryKey: ["client", id],
    queryFn: async () => {
      const { data } = await supabase.from("clients").select("*").eq("id", id!).single();
      return data;
    },
    enabled: !!id,
  });

  const { data: receivables = [] } = useQuery({
    queryKey: ["client-receivables", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("receivables")
        .select("*")
        .eq("client_id", id!)
        .order("due_date", { ascending: false });
      return data ?? [];
    },
    enabled: !!id,
  });

  const { data: interactions = [] } = useQuery({
    queryKey: ["client-interactions", id],
    queryFn: async () => {
      // Get all receivable IDs for this client
      const rIds = receivables.map((r: any) => r.id);
      if (rIds.length === 0) return [];
      const { data } = await supabase
        .from("interactions")
        .select("*, receivables(sgg_id_conta)")
        .in("receivable_id", rIds)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
    enabled: receivables.length > 0,
  });

  const { data: negotiations = [] } = useQuery({
    queryKey: ["client-negotiations", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("negotiations")
        .select(`
          *,
          negotiation_installments (
            id, installment_number, due_date, amount, paid, paid_at
          ),
          negotiation_receivables (
            receivable_id,
            receivables ( sgg_id_conta, amount )
          )
        `)
        .eq("client_id", id!)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
    enabled: !!id,
  });

  const updateNegStatus = useMutation({
    mutationFn: async ({ negId, status }: { negId: string; status: string }) => {
      const { error } = await supabase.from("negotiations").update({ status }).eq("id", negId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["client-negotiations", id] });
      toast({ title: "Status atualizado." });
    },
  });

  const toggleInstallmentPaid = useMutation({
    mutationFn: async ({ instId, paid }: { instId: string; paid: boolean }) => {
      const { error } = await supabase
        .from("negotiation_installments")
        .update({ paid, paid_at: paid ? new Date().toISOString() : null })
        .eq("id", instId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["client-negotiations", id] }),
  });

  if (isLoading || !client) {
    return (
      <div className="p-6 flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Carregando...</div>
      </div>
    );
  }

  const openReceivables = receivables.filter((r: any) => r.financial_status === "open");
  const totalDebt = openReceivables.reduce((s: number, r: any) => s + (r.amount ?? 0), 0);
  const maxOverdue = openReceivables.reduce((m: number, r: any) => Math.max(m, r.days_overdue ?? 0), 0);

  return (
    <div className="p-6 space-y-5 animate-fade-in max-w-5xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="gap-1.5">
          <ArrowLeft className="w-4 h-4" /> Voltar
        </Button>
        <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
          <Building2 className="w-4 h-4 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-foreground truncate">{client.name}</h1>
          {client.document && (
            <p className="text-xs text-muted-foreground font-mono">{client.document}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {client.phone && (
            <a href={`tel:${client.phone}`}>
              <Button size="sm" variant="outline" className="gap-1.5">
                <Phone className="w-4 h-4" /> {client.phone}
              </Button>
            </a>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Títulos em aberto</p>
            <p className="text-2xl font-bold">{openReceivables.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Total da dívida</p>
            <p className="text-2xl font-bold text-destructive">{formatCurrency(totalDebt)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Maior atraso</p>
            <p className={`text-2xl font-bold ${maxOverdue > 30 ? "text-destructive" : maxOverdue > 0 ? "text-amber-600" : "text-foreground"}`}>
              {maxOverdue > 0 ? `${maxOverdue} dias` : "–"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="receivables">
        <TabsList>
          <TabsTrigger value="receivables">Títulos ({receivables.length})</TabsTrigger>
          <TabsTrigger value="interactions">Histórico ({interactions.length})</TabsTrigger>
          <TabsTrigger value="negotiations">Negociações ({negotiations.length})</TabsTrigger>
        </TabsList>

        {/* ── Títulos ── */}
        <TabsContent value="receivables" className="mt-4">
          <div className="rounded-lg border overflow-hidden bg-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">ID SGG</th>
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Vencimento</th>
                  <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Valor</th>
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Situação</th>
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Cobrança</th>
                </tr>
              </thead>
              <tbody>
                {receivables.length === 0 ? (
                  <tr><td colSpan={5} className="text-center py-8 text-muted-foreground">Nenhum título vinculado.</td></tr>
                ) : receivables.map((r: any) => (
                  <tr
                    key={r.id}
                    className="border-b hover:bg-muted/20 transition-colors cursor-pointer"
                    onClick={() => navigate(`/titulos/${r.id}`)}
                  >
                    <td className="px-4 py-2.5 font-mono text-xs">{r.sgg_id_conta}</td>
                    <td className="px-4 py-2.5">{formatDate(r.due_date)}</td>
                    <td className="px-4 py-2.5 text-right font-medium">{formatCurrency(r.amount)}</td>
                    <td className="px-4 py-2.5"><FinancialStatusBadge status={r.financial_status} /></td>
                    <td className="px-4 py-2.5"><CollectionStatusBadge status={r.collection_status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>

        {/* ── Histórico unificado ── */}
        <TabsContent value="interactions" className="mt-4">
          {interactions.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">Nenhuma interação registrada.</div>
          ) : (
            <div className="space-y-3">
              {interactions.map((i: any) => (
                <div key={i.id} className="flex gap-4 p-4 rounded-lg border bg-card">
                  <div className="w-1 rounded-full bg-primary flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                        {(i.receivables as any)?.sgg_id_conta ?? "–"}
                      </span>
                      <Badge variant="outline" className="text-xs">{i.channel}</Badge>
                      <span className="text-xs text-muted-foreground">→</span>
                      <Badge variant="outline" className="text-xs">{i.outcome}</Badge>
                      <span className="text-xs text-muted-foreground ml-auto">{formatDateTime(i.created_at)}</span>
                    </div>
                    {i.notes && <p className="text-sm mt-1.5">{i.notes}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ── Negociações ── */}
        <TabsContent value="negotiations" className="mt-4 space-y-4">
          <div className="flex justify-end">
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => setNegModalOpen(true)}
              disabled={openReceivables.length === 0}
            >
              <Plus className="w-4 h-4" /> Nova negociação
            </Button>
          </div>

          {negotiations.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <HandshakeIcon className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p>Nenhuma negociação registrada.</p>
            </div>
          ) : negotiations.map((neg: any) => {
            const statusInfo = NEG_STATUS[neg.status] ?? NEG_STATUS.active;
            const installments = neg.negotiation_installments ?? [];
            const paidCount = installments.filter((p: any) => p.paid).length;
            const linkedTitles = neg.negotiation_receivables ?? [];

            return (
              <Card key={neg.id}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <HandshakeIcon className="w-4 h-4 text-primary" />
                      <CardTitle className="text-sm">
                        Negociação — {formatCurrency(neg.total_amount)}
                      </CardTitle>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusInfo.color}`}>
                        {statusInfo.label}
                      </span>
                    </div>
                    <div className="flex gap-1.5">
                      {neg.status === "active" && (
                        <>
                          <Button
                            size="sm" variant="outline" className="h-7 text-xs gap-1 text-green-600 border-green-200"
                            onClick={() => updateNegStatus.mutate({ negId: neg.id, status: "fulfilled" })}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Cumprido
                          </Button>
                          <Button
                            size="sm" variant="outline" className="h-7 text-xs gap-1 text-destructive border-destructive/20"
                            onClick={() => updateNegStatus.mutate({ negId: neg.id, status: "broken" })}
                          >
                            <XCircle className="w-3.5 h-3.5" /> Quebrado
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                  {neg.notes && <p className="text-sm text-muted-foreground mt-1">{neg.notes}</p>}
                  <p className="text-xs text-muted-foreground">{formatDateTime(neg.created_at)}</p>
                </CardHeader>
                <CardContent className="pt-0 space-y-3">
                  {/* Linked titles */}
                  <div className="flex flex-wrap gap-1.5">
                    {linkedTitles.map((lr: any) => (
                      <span key={lr.receivable_id} className="text-xs font-mono bg-muted px-2 py-0.5 rounded">
                        {lr.receivables?.sgg_id_conta} ({formatCurrency(lr.receivables?.amount)})
                      </span>
                    ))}
                  </div>

                  {/* Installments */}
                  <div className="rounded-lg border divide-y text-sm">
                    {installments
                      .sort((a: any, b: any) => a.installment_number - b.installment_number)
                      .map((inst: any) => (
                        <div key={inst.id} className={`flex items-center justify-between px-3 py-2 ${inst.paid ? "bg-green-50/50" : ""}`}>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => toggleInstallmentPaid.mutate({ instId: inst.id, paid: !inst.paid })}
                              className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${inst.paid ? "bg-green-500 border-green-500 text-white" : "border-muted-foreground/40 hover:border-primary"}`}
                            >
                              {inst.paid && <CheckCircle2 className="w-3 h-3" />}
                            </button>
                            <span className="text-muted-foreground">Parcela {inst.installment_number}</span>
                            <span>{formatDate(inst.due_date)}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{formatCurrency(inst.amount)}</span>
                            {inst.paid ? (
                              <span className="text-xs text-green-600">Pago</span>
                            ) : new Date(inst.due_date) < new Date() ? (
                              <span className="text-xs text-destructive flex items-center gap-0.5">
                                <AlertTriangle className="w-3 h-3" /> Vencida
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                                <Clock className="w-3 h-3" /> Pendente
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                  <p className="text-xs text-muted-foreground text-right">
                    {paidCount}/{installments.length} parcelas pagas
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>
      </Tabs>

      {negModalOpen && (
        <NegotiationModal
          clientId={id!}
          receivables={openReceivables.map((r: any) => ({ id: r.id, sgg_id_conta: r.sgg_id_conta, amount: r.amount }))}
          open={negModalOpen}
          onClose={() => setNegModalOpen(false)}
        />
      )}
    </div>
  );
}
