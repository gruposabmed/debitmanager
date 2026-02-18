export function formatCurrency(value: number | null | undefined): string {
  if (value == null) return "–";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

export function formatDate(date: string | null | undefined): string {
  if (!date) return "–";
  const d = new Date(date + "T00:00:00");
  return d.toLocaleDateString("pt-BR");
}

export function formatDateTime(dt: string | null | undefined): string {
  if (!dt) return "–";
  return new Date(dt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

export function daysOverdueColor(days: number): string {
  if (days === 0) return "text-muted-foreground";
  if (days <= 7) return "text-amber-600";
  if (days <= 30) return "text-orange-600";
  return "text-destructive";
}

export function relativeTime(dt: string | null | undefined): string {
  if (!dt) return "–";
  const diff = Date.now() - new Date(dt).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `há ${mins}min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `há ${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `há ${days}d`;
}
