import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { CollectionStatusBadge, PriorityBadge, FinancialStatusBadge, ChannelBadge, OutcomeBadge } from "@/components/badges/StatusBadges";
import { formatCurrency, formatDate, formatDateTime, relativeTime } from "@/lib/formatters";
import { Phone, MessageCircle, ArrowLeft, ClipboardList, ChevronDown, ChevronUp, Paperclip, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import InteractionModal from "@/components/interactions/InteractionModal";

function AttachmentLink({ path }: { path: string }) {
  const [loading, setLoading] = useState(false);

  const open = async () => {
    setLoading(true);
    const { data } = await supabase.storage
      .from("payment-proofs")
      .createSignedUrl(path, 60 * 60); // 1 hour
    setLoading(false);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  };

  return (
    <button
      type="button"
      onClick={open}
      disabled={loading}
      className="flex items-center gap-1.5 mt-1.5 text-xs text-primary hover:underline disabled:opacity-50"
    >
      <Paperclip className="w-3.5 h-3.5" />
      {loading ? "Abrindo..." : "Ver comprovante"}
    </button>
  );
}

export default function ReceivableDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { isSupervisor, isAdmin, user } = useAuth();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [showRaw, setShowRaw] = useState(false);

  const { data: receivable, isLoading } = useQuery({
    queryKey: ["receivable", id],
    queryFn: async () => {
      const { data } = await supabase.from("receivables").select("*").eq("id", id!).single();
      return data;
    },
    enabled: !!id,
  });

  const { data: interactionsData } = useQuery({
    queryKey: ["interactions", id],
    queryFn: async () => {
      const { data: iData, error } = await supabase
        .from("interactions")
        .select("*")
        .eq("receivable_id", id!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      const rows = iData ?? [];
      const uids = [...new Set(rows.map((r: any) => r.created_by_user_id as string))];
      let profilesMap: Record<string, { full_name: string | null; email: string | null }> = {};
      if (uids.length > 0) {
        const { data: pData } = await supabase
          .from("profiles")
          .select("id, full_name, email")
          .in("id", uids);
        (pData ?? []).forEach((p: any) => { profilesMap[p.id] = p; });
      }
      return { rows, profilesMap };
    },
    enabled: !!id,
  });
  const interactions = interactionsData?.rows ?? [];
  const profilesMap = interactionsData?.profilesMap ?? {};

  const updateMutation = useMutation({
    mutationFn: async (updates: Record<string, any>) => {
      const { error } = await supabase.from("receivables").update(updates).eq("id", id!);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["receivable", id] });
      toast({ title: "Título atualizado com sucesso." });
    },
    onError: (e: any) => toast({ variant: "destructive", title: "Erro", description: e.message }),
  });

  if (isLoading || !receivable) {
    return (
      <div className="p-6 flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Carregando...</div>
      </div>
    );
  }

  const phone = (receivable.sgg_raw as any)?.telefone ?? (receivable.sgg_raw as any)?.celular;
  const clientName = (receivable.sgg_raw as any)?.nome_cliente ?? (receivable.sgg_raw as any)?.nome ?? "–";

  return (
    <div className="p-6 space-y-5 animate-fade-in max-w-5xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="gap-1.5">
          <ArrowLeft className="w-4 h-4" />
          Voltar
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-foreground truncate">{clientName}</h1>
          <p className="text-xs text-muted-foreground font-mono">{receivable.sgg_id_conta}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {receivable.client_id && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => navigate(`/clientes/${receivable.client_id}`)}>
              <Building2 className="w-4 h-4" /> Ver cliente
            </Button>
          )}
          <CollectionStatusBadge status={receivable.collection_status} />
          <PriorityBadge priority={receivable.priority} />
          <FinancialStatusBadge status={receivable.financial_status} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Valor</p>
            <p className="text-2xl font-bold">{formatCurrency(receivable.amount)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Vencimento</p>
            <p className="text-2xl font-bold">{formatDate(receivable.due_date)}</p>
            {receivable.days_overdue > 0 && (
              <p className="text-xs text-destructive font-medium mt-0.5">{receivable.days_overdue} dias em atraso</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Próxima ação</p>
            <p className="text-sm font-bold">{formatDateTime(receivable.next_action_at)}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{receivable.next_action_type ?? "–"}</p>
          </CardContent>
        </Card>
      </div>

      {/* Quick actions */}
      <div className="flex flex-wrap gap-2">
        {phone && (
          <>
            <a href={`tel:${phone}`}>
              <Button size="sm" variant="outline" className="gap-1.5">
                <Phone className="w-4 h-4" /> Ligar: {phone}
              </Button>
            </a>
            <a href={`https://wa.me/55${phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">
              <Button size="sm" variant="outline" className="gap-1.5 text-green-600 border-green-200">
                <MessageCircle className="w-4 h-4" /> WhatsApp
              </Button>
            </a>
          </>
        )}
        <Button size="sm" className="gap-1.5" onClick={() => setModalOpen(true)}>
          <ClipboardList className="w-4 h-4" /> Registrar interação
        </Button>

        {(isSupervisor || isAdmin) && (
          <Select
            value={receivable.collection_status}
            onValueChange={(v) => updateMutation.mutate({ collection_status: v })}
          >
            <SelectTrigger className="h-8 text-xs w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {["new", "calling", "promise_to_pay", "negotiating", "unreachable", "disputed", "escalated", "paid"].map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <Tabs defaultValue="timeline">
        <TabsList>
          <TabsTrigger value="timeline">Histórico ({interactions.length})</TabsTrigger>
          <TabsTrigger value="details">Dados do título</TabsTrigger>
          <TabsTrigger value="raw">Dados SGG (JSON)</TabsTrigger>
        </TabsList>

        <TabsContent value="timeline" className="mt-4">
          {interactions.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <ClipboardList className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p>Nenhuma interação registrada.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {interactions.map((i: any) => (
                <div key={i.id} className="flex gap-4 p-4 rounded-lg border bg-card">
                  <div className="w-1 rounded-full bg-primary flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <ChannelBadge channel={i.channel} />
                      <span className="text-xs text-muted-foreground">→</span>
                      <OutcomeBadge outcome={i.outcome} />
                      <span className="text-xs text-muted-foreground ml-auto">{formatDateTime(i.created_at)}</span>
                    </div>
                    {i.notes && <p className="text-sm mt-1.5 text-foreground">{i.notes}</p>}
                    {i.promise_date && (
                      <p className="text-xs mt-1 text-muted-foreground">
                        Promessa: {formatDate(i.promise_date)} – {formatCurrency(i.promise_amount)}
                      </p>
                    )}
                    {i.next_action_at && (
                      <p className="text-xs mt-0.5 text-muted-foreground">
                        Próxima ação: {i.next_action_type} em {formatDateTime(i.next_action_at)}
                      </p>
                    )}
                    {i.attachment_url && (
                      <AttachmentLink path={i.attachment_url} />
                    )}
                    <p className="text-xs text-muted-foreground mt-1">
                      👤 {(profilesMap as any)[i.created_by_user_id]?.full_name ?? (profilesMap as any)[i.created_by_user_id]?.email ?? "–"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="details" className="mt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              ["Parcela", `${receivable.installment ?? "–"} / ${receivable.total_installments ?? "–"}`],
              ["Emissão", formatDate(receivable.issue_date)],
              ["Pagamento", formatDate(receivable.payment_date)],
              ["Situação SGG", receivable.financial_situacao ?? "–"],
              ["Último contato", formatDateTime(receivable.last_contact_at)],
              ["Promessa", receivable.promise_date ? `${formatDate(receivable.promise_date)} – ${formatCurrency(receivable.promise_amount)}` : "–"],
              ["Empresa SGG", receivable.sgg_id_empresa ?? "–"],
            ].map(([label, value]) => (
              <div key={label as string} className="rounded-lg border p-3 bg-card">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-sm font-medium mt-0.5">{value}</p>
              </div>
            ))}
            {receivable.notes && (
              <div className="rounded-lg border p-3 bg-card sm:col-span-2">
                <p className="text-xs text-muted-foreground">Notas</p>
                <p className="text-sm mt-0.5">{receivable.notes}</p>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="raw" className="mt-4">
          <div className="rounded-lg border bg-muted/30 p-4 overflow-auto max-h-[500px]">
            <pre className="text-xs font-mono whitespace-pre-wrap text-foreground">
              {JSON.stringify(receivable.sgg_raw, null, 2)}
            </pre>
          </div>
        </TabsContent>
      </Tabs>

      {modalOpen && (
        <InteractionModal
          receivable={receivable}
          open={modalOpen}
          onClose={() => {
            setModalOpen(false);
            qc.invalidateQueries({ queryKey: ["interactions", id] });
            qc.invalidateQueries({ queryKey: ["receivable", id] });
          }}
        />
      )}
    </div>
  );
}
