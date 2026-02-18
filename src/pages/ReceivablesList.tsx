import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { CollectionStatusBadge, PriorityBadge, FinancialStatusBadge } from "@/components/badges/StatusBadges";
import { formatCurrency, formatDate, daysOverdueColor } from "@/lib/formatters";
import { Search, Filter, ChevronRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useNavigate } from "react-router-dom";

const COLLECTION_STATUSES = [
  { value: "all", label: "Todos os status" },
  { value: "new", label: "Novos" },
  { value: "calling", label: "Ligando" },
  { value: "promise_to_pay", label: "Promessa" },
  { value: "negotiating", label: "Negociando" },
  { value: "unreachable", label: "Sem contato" },
  { value: "disputed", label: "Contestado" },
  { value: "escalated", label: "Escalado" },
  { value: "paid", label: "Pago" },
];

const PRIORITIES = [
  { value: "all", label: "Todas prioridades" },
  { value: "high", label: "Alta" },
  { value: "medium", label: "Média" },
  { value: "low", label: "Baixa" },
];

export default function ReceivablesList() {
  const { isSupervisor, isAdmin, user } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [collectionStatus, setCollectionStatus] = useState("all");
  const [priority, setPriority] = useState("all");
  const [financialStatus, setFinancialStatus] = useState("all");
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 50;

  const { data, isLoading } = useQuery({
    queryKey: ["receivables-list", collectionStatus, priority, financialStatus, page],
    queryFn: async () => {
      let q = supabase.from("receivables").select("*", { count: "exact" });
      if (!isSupervisor && !isAdmin) q = q.eq("assigned_to_user_id", user!.id);
      if (collectionStatus !== "all") q = q.eq("collection_status", collectionStatus);
      if (priority !== "all") q = q.eq("priority", priority);
      if (financialStatus !== "all") q = q.eq("financial_status", financialStatus);
      q = q.order("days_overdue", { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      const { data, count } = await q;
      return { items: data ?? [], total: count ?? 0 };
    },
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  const filtered = search.trim()
    ? items.filter((r) => {
        const s = search.toLowerCase();
        const clientName = (r.sgg_raw as any)?.nome_cliente ?? (r.sgg_raw as any)?.nome ?? "";
        return r.sgg_id_conta.toLowerCase().includes(s) || clientName.toLowerCase().includes(s);
      })
    : items;

  return (
    <div className="p-6 space-y-4 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Títulos</h1>
          <p className="text-muted-foreground text-sm mt-0.5">{total} título{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por ID ou cliente..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={collectionStatus} onValueChange={(v) => { setCollectionStatus(v); setPage(0); }}>
          <SelectTrigger className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {COLLECTION_STATUSES.map((s) => (
              <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={priority} onValueChange={(v) => { setPriority(v); setPage(0); }}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PRIORITIES.map((p) => (
              <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={financialStatus} onValueChange={(v) => { setFinancialStatus(v); setPage(0); }}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Situação financeira" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas situações</SelectItem>
            <SelectItem value="open">Em aberto</SelectItem>
            <SelectItem value="paid">Pago</SelectItem>
            <SelectItem value="canceled">Cancelado</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="rounded-lg border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">ID SGG</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Cliente</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">Vencimento</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell">Valor</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground hidden lg:table-cell">Atraso</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">Situação</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Cobrança</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden lg:table-cell">Prioridade</th>
                <th className="w-10"></th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="text-center py-12 text-muted-foreground">
                    <div className="animate-pulse">Carregando...</div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-12 text-muted-foreground">
                    Nenhum título encontrado.
                  </td>
                </tr>
              ) : filtered.map((r) => {
                const clientName = (r.sgg_raw as any)?.nome_cliente ?? (r.sgg_raw as any)?.nome ?? "–";
                return (
                  <tr
                    key={r.id}
                    className="border-b hover:bg-muted/20 transition-colors cursor-pointer"
                    onClick={() => navigate(`/titulos/${r.id}`)}
                  >
                    <td className="px-4 py-3 font-mono text-xs">{r.sgg_id_conta}</td>
                    <td className="px-4 py-3 max-w-[160px] truncate">{clientName}</td>
                    <td className="px-4 py-3 hidden md:table-cell">{formatDate(r.due_date)}</td>
                    <td className="px-4 py-3 text-right font-medium hidden sm:table-cell">{formatCurrency(r.amount)}</td>
                    <td className={`px-4 py-3 text-right font-medium hidden lg:table-cell ${daysOverdueColor(r.days_overdue)}`}>
                      {r.days_overdue > 0 ? `${r.days_overdue}d` : "–"}
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <FinancialStatusBadge status={r.financial_status} />
                    </td>
                    <td className="px-4 py-3">
                      <CollectionStatusBadge status={r.collection_status} />
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      <PriorityBadge priority={r.priority} />
                    </td>
                    <td className="px-4 py-3">
                      <ChevronRight className="w-4 h-4 text-muted-foreground" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {total > PAGE_SIZE && (
          <div className="flex items-center justify-between px-4 py-3 border-t bg-muted/10 text-sm">
            <span className="text-muted-foreground">
              {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} de {total}
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Anterior</Button>
              <Button size="sm" variant="outline" disabled={(page + 1) * PAGE_SIZE >= total} onClick={() => setPage(p => p + 1)}>Próxima</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
