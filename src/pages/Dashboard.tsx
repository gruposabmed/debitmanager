import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { CollectionStatusBadge, PriorityBadge } from "@/components/badges/StatusBadges";
import { formatCurrency, formatDate, daysOverdueColor } from "@/lib/formatters";
import {
  TrendingUp, AlertTriangle, Clock, DollarSign,
  Calendar, BarChart3, Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, Legend } from "recharts";

const STATUS_COLORS: Record<string, string> = {
  new: "#3b82f6",       // azul
  calling: "#06b6d4",   // ciano
  promise_to_pay: "#f59e0b", // âmbar
  negotiating: "#a855f7",    // roxo
  unreachable: "#94a3b8",    // cinza
  disputed: "#ef4444",       // vermelho
  escalated: "#f97316",      // laranja
  paid: "#22c55e",           // verde
};

const STATUS_LABELS: Record<string, string> = {
  new: "Novos",
  calling: "Ligando",
  promise_to_pay: "Promessa",
  negotiating: "Negociando",
  unreachable: "Sem contato",
  disputed: "Contestado",
  escalated: "Escalado",
  paid: "Pago",
};

export default function Dashboard() {
  const { isSupervisor, isAdmin, user } = useAuth();

  const { data: receivables = [] } = useQuery({
    queryKey: ["receivables-dashboard"],
    queryFn: async () => {
      let q = supabase.from("receivables").select("*").neq("financial_status", "paid").neq("financial_status", "canceled");
      if (!isSupervisor && !isAdmin) q = q.eq("assigned_to_user_id", user!.id);
      const { data } = await q.limit(1000);
      return data ?? [];
    },
  });

  const { data: topPriority = [] } = useQuery({
    queryKey: ["receivables-priority"],
    queryFn: async () => {
      let q = supabase.from("receivables").select("*")
        .eq("priority", "high")
        .neq("financial_status", "paid").neq("financial_status", "canceled")
        .order("days_overdue", { ascending: false })
        .limit(20);
      if (!isSupervisor && !isAdmin) q = q.eq("assigned_to_user_id", user!.id);
      const { data } = await q;
      return data ?? [];
    },
  });

  const totalOpen = receivables.reduce((s, r) => s + (r.amount ?? 0), 0);
  const overdue = receivables.filter((r) => r.days_overdue > 0);
  const totalOverdue = overdue.reduce((s, r) => s + (r.amount ?? 0), 0);
  const overdueActions = receivables.filter((r) => r.next_action_at && new Date(r.next_action_at) < new Date());
  
  const today = new Date();
  const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);
  const promises = receivables.filter((r) => {
    if (!r.promise_date) return false;
    const d = new Date(r.promise_date);
    return d >= today && d <= tomorrow;
  });

  // Aging chart
  const agingBuckets = [
    { label: "0–7 dias", count: overdue.filter((r) => r.days_overdue <= 7).length, amount: overdue.filter((r) => r.days_overdue <= 7).reduce((s, r) => s + (r.amount ?? 0), 0) },
    { label: "8–15 dias", count: overdue.filter((r) => r.days_overdue >= 8 && r.days_overdue <= 15).length, amount: overdue.filter((r) => r.days_overdue >= 8 && r.days_overdue <= 15).reduce((s, r) => s + (r.amount ?? 0), 0) },
    { label: "16–30 dias", count: overdue.filter((r) => r.days_overdue >= 16 && r.days_overdue <= 30).length, amount: overdue.filter((r) => r.days_overdue >= 16 && r.days_overdue <= 30).reduce((s, r) => s + (r.amount ?? 0), 0) },
    { label: ">30 dias", count: overdue.filter((r) => r.days_overdue > 30).length, amount: overdue.filter((r) => r.days_overdue > 30).reduce((s, r) => s + (r.amount ?? 0), 0) },
  ];

  // Status pie
  const statusCounts: Record<string, number> = {};
  receivables.forEach((r) => {
    statusCounts[r.collection_status] = (statusCounts[r.collection_status] ?? 0) + 1;
  });
  const pieData = Object.entries(statusCounts)
    .map(([status, count]) => ({ name: STATUS_LABELS[status] ?? status, value: count, status }))
    .sort((a, b) => b.value - a.value);

  const kpis = [
    { label: "Total em aberto", value: formatCurrency(totalOpen), Icon: DollarSign, color: "text-primary", bg: "bg-primary/10" },
    { label: "Total vencido", value: formatCurrency(totalOverdue), Icon: AlertTriangle, color: "text-destructive", bg: "bg-destructive/10" },
    { label: "Ações vencidas", value: overdueActions.length.toString(), Icon: Clock, color: "text-status-unreachable", bg: "bg-amber-50" },
    { label: "Promessas hoje/amanhã", value: promises.length.toString(), Icon: Calendar, color: "text-status-promise", bg: "bg-green-50" },
  ];

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Visão geral da carteira de cobrança</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className="card-interactive">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm text-muted-foreground">{kpi.label}</span>
                <div className={`w-9 h-9 rounded-lg ${kpi.bg} flex items-center justify-center`}>
                  <kpi.Icon className={`w-5 h-5 ${kpi.color}`} />
                </div>
              </div>
              <p className="text-2xl font-bold text-foreground">{kpi.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
        <Card className="xl:col-span-3">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Aging (valor em atraso)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={agingBuckets} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: any) => [formatCurrency(v), "Valor"]} />
                <Bar dataKey="amount" fill="hsl(221, 83%, 48%)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Status de cobrança</CardTitle>
          </CardHeader>
          <CardContent>
            {pieData.length === 0 ? (
              <div className="h-[220px] flex items-center justify-center text-muted-foreground text-sm">
                Sem dados
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="45%" outerRadius={80} dataKey="value" nameKey="name">
                    {pieData.map((entry) => (
                      <Cell key={entry.status} fill={STATUS_COLORS[entry.status] ?? "#94a3b8"} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top priority */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-destructive" />
            Prioridade alta (Top 20)
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {topPriority.length === 0 ? (
            <p className="text-muted-foreground text-sm p-6">Nenhum título de alta prioridade.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">ID SGG</th>
                    <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Vencimento</th>
                    <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Valor</th>
                    <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Atraso</th>
                    <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {topPriority.map((r) => (
                    <tr key={r.id} className="border-b hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-2.5 font-mono text-xs">{r.sgg_id_conta}</td>
                      <td className="px-4 py-2.5">{formatDate(r.due_date)}</td>
                      <td className="px-4 py-2.5 text-right font-medium">{formatCurrency(r.amount)}</td>
                      <td className={`px-4 py-2.5 text-right font-medium ${daysOverdueColor(r.days_overdue)}`}>
                        {r.days_overdue}d
                      </td>
                      <td className="px-4 py-2.5">
                        <CollectionStatusBadge status={r.collection_status} />
                      </td>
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
