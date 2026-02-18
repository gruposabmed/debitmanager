import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency } from "@/lib/formatters";

const CHANNELS = [
  { value: "phone", label: "📞 Ligação" },
  { value: "whatsapp", label: "💬 WhatsApp" },
  { value: "email", label: "✉️ E-mail" },
];

const OUTCOMES = [
  { value: "answered", label: "Atendeu" },
  { value: "no_answer", label: "Não atendeu" },
  { value: "busy", label: "Ocupado" },
  { value: "promise", label: "Promessa de pagamento" },
  { value: "negotiating", label: "Em negociação" },
  { value: "paid_confirmed", label: "Pagamento confirmado" },
  { value: "disputed", label: "Contestado" },
  { value: "reschedule", label: "Reagendar" },
];

const NEXT_ACTION_TYPES = [
  { value: "call", label: "Ligar" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "email", label: "E-mail" },
  { value: "escalate", label: "Escalar" },
  { value: "none", label: "Nenhuma" },
];

interface Props {
  receivable: any;
  open: boolean;
  onClose: () => void;
}

export default function InteractionModal({ receivable, open, onClose }: Props) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const clientName = receivable.sgg_raw?.nome_cliente ?? receivable.sgg_raw?.nome ?? "–";

  const [form, setForm] = useState({
    channel: "phone",
    outcome: "",
    notes: "",
    promise_date: "",
    promise_amount: "",
    next_action_type: "call",
    next_action_at: "",
  });

  const mutation = useMutation({
    mutationFn: async () => {
      if (!form.outcome) throw new Error("Selecione o resultado da interação.");
      const payload: any = {
        receivable_id: receivable.id,
        channel: form.channel,
        outcome: form.outcome,
        notes: form.notes || null,
        created_by_user_id: user!.id,
        promise_date: form.promise_date || null,
        promise_amount: form.promise_amount ? parseFloat(form.promise_amount) : null,
        next_action_type: form.next_action_type || null,
        next_action_at: form.next_action_at ? new Date(form.next_action_at).toISOString() : null,
      };
      const { error } = await supabase.from("interactions").insert(payload);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Interação registrada com sucesso!" });
      qc.invalidateQueries({ queryKey: ["day-queue"] });
      qc.invalidateQueries({ queryKey: ["receivables-dashboard"] });
      qc.invalidateQueries({ queryKey: ["interactions", receivable.id] });
      qc.invalidateQueries({ queryKey: ["receivable", receivable.id] });
      onClose();
    },
    onError: (e: any) => toast({ variant: "destructive", title: "Erro", description: e.message }),
  });

  const showPromise = ["promise", "negotiating", "paid_confirmed"].includes(form.outcome);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base">Registrar interação</DialogTitle>
          <p className="text-sm text-muted-foreground">{clientName} – {receivable.sgg_id_conta} – {formatCurrency(receivable.amount)}</p>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Canal</Label>
              <Select value={form.channel} onValueChange={(v) => setForm({ ...form, channel: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CHANNELS.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Resultado *</Label>
              <Select value={form.outcome} onValueChange={(v) => setForm({ ...form, outcome: v })}>
                <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {OUTCOMES.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Observações</Label>
            <Textarea
              placeholder="Digite suas observações..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              rows={3}
            />
          </div>

          {showPromise && (
            <div className="grid grid-cols-2 gap-3 p-3 rounded-lg border bg-muted/30">
              <div className="space-y-1.5">
                <Label>Data da promessa</Label>
                <Input type="date" value={form.promise_date} onChange={(e) => setForm({ ...form, promise_date: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Valor prometido</Label>
                <Input type="number" step="0.01" placeholder="0,00" value={form.promise_amount} onChange={(e) => setForm({ ...form, promise_amount: e.target.value })} />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 p-3 rounded-lg border bg-muted/30">
            <div className="space-y-1.5">
              <Label>Próxima ação</Label>
              <Select value={form.next_action_type} onValueChange={(v) => setForm({ ...form, next_action_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {NEXT_ACTION_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Data/hora</Label>
              <Input type="datetime-local" value={form.next_action_at} onChange={(e) => setForm({ ...form, next_action_at: e.target.value })} />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-2">
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>Cancelar</Button>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending || !form.outcome}>
            {mutation.isPending ? "Salvando..." : "Registrar"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
