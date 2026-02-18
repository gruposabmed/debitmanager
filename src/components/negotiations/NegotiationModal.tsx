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
import { Checkbox } from "@/components/ui/checkbox";
import { formatCurrency } from "@/lib/formatters";
import { Plus, Trash2 } from "lucide-react";

interface Installment {
  due_date: string;
  amount: string;
}

interface Props {
  clientId: string;
  receivables: Array<{ id: string; sgg_id_conta: string; amount: number | null }>;
  open: boolean;
  onClose: () => void;
}

export default function NegotiationModal({ clientId, receivables, open, onClose }: Props) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set(receivables.map((r) => r.id)));
  const [notes, setNotes] = useState("");
  const [installments, setInstallments] = useState<Installment[]>([{ due_date: "", amount: "" }]);

  const totalSelected = receivables
    .filter((r) => selectedIds.has(r.id))
    .reduce((s, r) => s + (r.amount ?? 0), 0);

  const toggleReceivable = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const addInstallment = () =>
    setInstallments((prev) => [...prev, { due_date: "", amount: "" }]);

  const removeInstallment = (i: number) =>
    setInstallments((prev) => prev.filter((_, idx) => idx !== i));

  const updateInstallment = (i: number, field: keyof Installment, value: string) =>
    setInstallments((prev) => prev.map((inst, idx) => idx === i ? { ...inst, [field]: value } : inst));

  const mutation = useMutation({
    mutationFn: async () => {
      if (selectedIds.size === 0) throw new Error("Selecione ao menos um título.");
      const validInstallments = installments.filter((p) => p.due_date && p.amount);
      if (validInstallments.length === 0) throw new Error("Informe ao menos uma parcela.");

      const totalAmount = validInstallments.reduce((s, p) => s + parseFloat(p.amount), 0);

      // 1. Create negotiation
      const { data: neg, error: negErr } = await supabase
        .from("negotiations")
        .insert({ client_id: clientId, created_by_user_id: user!.id, notes: notes || null, total_amount: totalAmount })
        .select()
        .single();
      if (negErr) throw negErr;

      // 2. Link receivables
      const { error: linkErr } = await supabase.from("negotiation_receivables").insert(
        Array.from(selectedIds).map((rid) => ({ negotiation_id: neg.id, receivable_id: rid }))
      );
      if (linkErr) throw linkErr;

      // 3. Insert installments
      const { error: instErr } = await supabase.from("negotiation_installments").insert(
        validInstallments.map((p, idx) => ({
          negotiation_id: neg.id,
          installment_number: idx + 1,
          due_date: p.due_date,
          amount: parseFloat(p.amount),
        }))
      );
      if (instErr) throw instErr;
    },
    onSuccess: () => {
      toast({ title: "Negociação registrada com sucesso!" });
      qc.invalidateQueries({ queryKey: ["client-negotiations", clientId] });
      onClose();
    },
    onError: (e: any) => toast({ variant: "destructive", title: "Erro", description: e.message }),
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Nova negociação global</DialogTitle>
          <p className="text-sm text-muted-foreground">Parcelamento cobrindo múltiplos títulos</p>
        </DialogHeader>

        <div className="space-y-5 mt-2">
          {/* Titles */}
          <div className="space-y-2">
            <Label>Títulos incluídos na negociação</Label>
            <div className="rounded-lg border divide-y">
              {receivables.map((r) => (
                <label key={r.id} className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/20 cursor-pointer">
                  <Checkbox
                    checked={selectedIds.has(r.id)}
                    onCheckedChange={() => toggleReceivable(r.id)}
                  />
                  <span className="font-mono text-xs text-muted-foreground">{r.sgg_id_conta}</span>
                  <span className="text-sm font-medium ml-auto">{formatCurrency(r.amount)}</span>
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Total selecionado: <strong>{formatCurrency(totalSelected)}</strong>
            </p>
          </div>

          {/* Installments */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Parcelas acordadas</Label>
              <Button type="button" size="sm" variant="outline" className="gap-1.5 h-7 text-xs" onClick={addInstallment}>
                <Plus className="w-3.5 h-3.5" /> Adicionar parcela
              </Button>
            </div>
            <div className="space-y-2">
              {installments.map((inst, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground w-6 text-right">{i + 1}.</span>
                  <Input
                    type="date"
                    value={inst.due_date}
                    onChange={(e) => updateInstallment(i, "due_date", e.target.value)}
                    className="flex-1"
                  />
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="Valor"
                    value={inst.amount}
                    onChange={(e) => updateInstallment(i, "amount", e.target.value)}
                    className="flex-1"
                  />
                  {installments.length > 1 && (
                    <Button type="button" size="sm" variant="ghost" className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive" onClick={() => removeInstallment(i)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label>Observações</Label>
            <Textarea
              placeholder="Detalhes da negociação, condições acordadas..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-2">
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>Cancelar</Button>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
            {mutation.isPending ? "Salvando..." : "Registrar negociação"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
