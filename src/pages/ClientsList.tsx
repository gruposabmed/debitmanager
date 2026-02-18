import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { formatCurrency } from "@/lib/formatters";
import { Search, ChevronRight, Building2, AlertTriangle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";

export default function ClientsList() {
  const { isAdmin, isSupervisor } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");

  const { data: clients = [], isLoading } = useQuery({
    queryKey: ["clients-list"],
    queryFn: async () => {
      const { data } = await supabase
        .from("clients")
        .select(`
          id, name, document, phone, email,
          receivables (
            id, amount, days_overdue, financial_status, collection_status
          )
        `)
        .order("name");
      return (data ?? []).map((c: any) => {
        const open = (c.receivables ?? []).filter((r: any) => r.financial_status === "open");
        const totalDebt = open.reduce((s: number, r: any) => s + (r.amount ?? 0), 0);
        const maxOverdue = open.reduce((m: number, r: any) => Math.max(m, r.days_overdue ?? 0), 0);
        return { ...c, openCount: open.length, totalDebt, maxOverdue };
      });
    },
  });

  const filtered = search.trim()
    ? clients.filter((c) => {
        const s = search.toLowerCase();
        return c.name.toLowerCase().includes(s) || (c.document ?? "").includes(s);
      })
    : clients;

  return (
    <div className="p-6 space-y-4 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Clientes</h1>
        <p className="text-muted-foreground text-sm mt-0.5">{clients.length} cliente{clients.length !== 1 ? "s" : ""} cadastrado{clients.length !== 1 ? "s" : ""}</p>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Buscar por nome ou CNPJ/CPF..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      <div className="rounded-lg border bg-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/30">
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Cliente</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">CNPJ/CPF</th>
              <th className="text-center px-4 py-3 font-medium text-muted-foreground">Títulos em aberto</th>
              <th className="text-right px-4 py-3 font-medium text-muted-foreground">Total da dívida</th>
              <th className="text-right px-4 py-3 font-medium text-muted-foreground hidden lg:table-cell">Maior atraso</th>
              <th className="w-10"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={6} className="text-center py-12 text-muted-foreground">
                  <div className="animate-pulse">Carregando...</div>
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-12 text-muted-foreground">
                  Nenhum cliente encontrado.
                </td>
              </tr>
            ) : filtered.map((c) => (
              <tr
                key={c.id}
                className="border-b hover:bg-muted/20 transition-colors cursor-pointer"
                onClick={() => navigate(`/clientes/${c.id}`)}
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Building2 className="w-3.5 h-3.5 text-primary" />
                    </div>
                    <span className="font-medium truncate max-w-[200px]">{c.name}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-muted-foreground font-mono text-xs hidden md:table-cell">
                  {c.document ?? "–"}
                </td>
                <td className="px-4 py-3 text-center">
                  {c.openCount > 0 ? (
                    <Badge variant="destructive" className="text-xs">{c.openCount}</Badge>
                  ) : (
                    <span className="text-muted-foreground">–</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right font-medium">
                  {c.totalDebt > 0 ? (
                    <span className="text-destructive">{formatCurrency(c.totalDebt)}</span>
                  ) : (
                    <span className="text-muted-foreground">–</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right hidden lg:table-cell">
                  {c.maxOverdue > 0 ? (
                    <span className={`font-medium ${c.maxOverdue > 30 ? "text-destructive" : "text-amber-600"}`}>
                      {c.maxOverdue}d
                    </span>
                  ) : (
                    <span className="text-muted-foreground">–</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
