import { cn } from "@/lib/utils";

const collectionLabels: Record<string, string> = {
  new: "Novo",
  calling: "Ligando",
  promise_to_pay: "Promessa",
  negotiating: "Negociando",
  unreachable: "Sem contato",
  disputed: "Contestado",
  escalated: "Escalado",
  paid: "Pago",
};

const priorityLabels: Record<string, string> = {
  low: "Baixa",
  medium: "Média",
  high: "Alta",
};

const channelLabels: Record<string, string> = {
  phone: "Ligação",
  whatsapp: "WhatsApp",
  email: "E-mail",
};

const outcomeLabels: Record<string, string> = {
  answered: "Atendeu",
  no_answer: "Não atendeu",
  busy: "Ocupado",
  promise: "Promessa",
  negotiating: "Negociando",
  paid_confirmed: "Pago confirmado",
  disputed: "Contestado",
  reschedule: "Reagendar",
};

export function CollectionStatusBadge({ status }: { status: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", `badge-${status === "promise_to_pay" ? "promise" : status}`)}>
      {collectionLabels[status] ?? status}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: string }) {
  const dots: Record<string, string> = { low: "●", medium: "●●", high: "●●●" };
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-medium", `priority-${priority}`)}>
      <span className="tracking-tighter">{dots[priority] ?? "●"}</span>
      {priorityLabels[priority] ?? priority}
    </span>
  );
}

export function FinancialStatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    open: { label: "Em aberto", cls: "bg-blue-50 text-blue-700 border border-blue-200" },
    paid: { label: "Pago", cls: "bg-green-50 text-green-700 border border-green-200" },
    canceled: { label: "Cancelado", cls: "bg-gray-100 text-gray-600 border border-gray-200" },
  };
  const s = map[status] ?? { label: status, cls: "bg-gray-100 text-gray-600" };
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", s.cls)}>
      {s.label}
    </span>
  );
}

export function ChannelBadge({ channel }: { channel: string }) {
  const icons: Record<string, string> = { phone: "📞", whatsapp: "💬", email: "✉️" };
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <span>{icons[channel] ?? "📋"}</span>
      {channelLabels[channel] ?? channel}
    </span>
  );
}

export function OutcomeBadge({ outcome }: { outcome: string }) {
  return (
    <span className="text-xs text-foreground font-medium">
      {outcomeLabels[outcome] ?? outcome}
    </span>
  );
}

export { collectionLabels, priorityLabels, channelLabels, outcomeLabels };
