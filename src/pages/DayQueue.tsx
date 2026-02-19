import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { CollectionStatusBadge, PriorityBadge } from "@/components/badges/StatusBadges";
import { formatCurrency, formatDate, formatDateTime, daysOverdueColor } from "@/lib/formatters";
import { Phone, MessageCircle, ClipboardList, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import InteractionModal from "@/components/interactions/InteractionModal";

interface QueueRowProps {
  r: any;
  onInteraction: (r: any) => void;
}

function QueueRow({ r, onInteraction }: QueueRowProps) {
  const navigate = useNavigate();
  const phone = r.sgg_raw?.telefone ?? r.sgg_raw?.celular ?? null;
  const clientName = r.sgg_raw?.nome_cliente ?? r.sgg_raw?.nome ?? "–";
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 border-b hover:bg-muted/20 transition-colors">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-medium text-sm text-foreground truncate max-w-[200px]">{clientName}</span>
          <CollectionStatusBadge status={r.collection_status} />
          <PriorityBadge priority={r.priority} />
        </div>
        <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
          <span className="font-mono">{r.sgg_id_conta}</span>
          <span>Venc: {formatDate(r.due_date)}</span>
          <span className={`font-medium ${daysOverdueColor(r.days_overdue)}`}>{r.days_overdue > 0 ? `${r.days_overdue}d atraso` : "No prazo"}</span>
          <span className="font-medium">{formatCurrency(r.amount)}</span>
          {r.next_action_at && (
            <span className={new Date(r.next_action_at) < new Date() ? "text-destructive font-medium" : ""}>
              Ação: {formatDateTime(r.next_action_at)}
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        {phone && (
          <>
            <a href={`tel:${phone}`} title="Ligar">
              <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs">
                <Phone className="w-3.5 h-3.5" />
                Ligar
              </Button>
            </a>
            <a href={`https://wa.me/55${phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" title="WhatsApp">
              <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs text-green-600 border-green-200 hover:bg-green-50">
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp
              </Button>
            </a>
          </>
        )}
        <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={() => onInteraction(r)}>
          <ClipboardList className="w-3.5 h-3.5" />
          Registrar
        </Button>
        <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => navigate(`/titulos/${r.id}`)}>
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

export default function DayQueue() {
  const { user, profile, isSupervisor, isAdmin } = useAuth();
  const [selectedReceivable, setSelectedReceivable] = useState<any>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const { data: queue = [], isLoading } = useQuery({
    queryKey: ["day-queue", user?.id, profile?.role],
    enabled: !!user && !!profile,
    queryFn: async () => {
      const today = new Date().toISOString().split("T")[0];
      let q = supabase
        .from("receivables")
        .select("*")
        .neq("financial_status", "paid").neq("financial_status", "canceled")
        .lt("due_date", today)
        .order("days_overdue", { ascending: false })
        .limit(100);
      if (!isSupervisor && !isAdmin) {
        q = q.eq("assigned_to_user_id", user!.id);
      }
      const { data } = await q;
      return data ?? [];
    },
  });

  const overdueActions = queue.filter((r) => r.next_action_at && new Date(r.next_action_at) < new Date());
  const upcoming = queue.filter((r) => !r.next_action_at || new Date(r.next_action_at) >= new Date());

  const openInteraction = (r: any) => {
    setSelectedReceivable(r);
    setModalOpen(true);
  };

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Carregando fila...</div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Fila do Dia</h1>
        <p className="text-muted-foreground text-sm mt-0.5">
          {queue.length} título{queue.length !== 1 ? "s" : ""} na fila
        </p>
      </div>

      {overdueActions.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="text-sm font-semibold text-destructive">⚡ Ações vencidas ({overdueActions.length})</span>
          </div>
          <div className="rounded-lg border border-destructive/20 overflow-hidden bg-destructive/5">
            {overdueActions.map((r) => (
              <QueueRow key={r.id} r={r} onInteraction={openInteraction} />
            ))}
          </div>
        </div>
      )}

      {upcoming.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="text-sm font-semibold text-foreground">Próximas ações ({upcoming.length})</span>
          </div>
          <div className="rounded-lg border overflow-hidden bg-card">
            {upcoming.map((r) => (
              <QueueRow key={r.id} r={r} onInteraction={openInteraction} />
            ))}
          </div>
        </div>
      )}

      {queue.length === 0 && (
        <div className="text-center py-20 text-muted-foreground">
          <ClipboardList className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">Fila vazia</p>
          <p className="text-sm">Nenhum título para ação no momento.</p>
        </div>
      )}

      {modalOpen && selectedReceivable && (
        <InteractionModal
          receivable={selectedReceivable}
          open={modalOpen}
          onClose={() => { setModalOpen(false); setSelectedReceivable(null); }}
        />
      )}
    </div>
  );
}
