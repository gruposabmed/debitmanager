
-- ============================================================
-- Negociações globais (cobre múltiplos títulos)
-- ============================================================
CREATE TABLE public.negotiations (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id        uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  created_by_user_id uuid NOT NULL,
  status           text NOT NULL DEFAULT 'active'
                     CHECK (status IN ('active', 'fulfilled', 'broken', 'canceled')),
  notes            text,
  total_amount     numeric,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

-- Títulos vinculados à negociação (N:N)
CREATE TABLE public.negotiation_receivables (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  negotiation_id   uuid NOT NULL REFERENCES public.negotiations(id) ON DELETE CASCADE,
  receivable_id    uuid NOT NULL REFERENCES public.receivables(id) ON DELETE CASCADE,
  UNIQUE (negotiation_id, receivable_id)
);

-- Parcelas acordadas na negociação
CREATE TABLE public.negotiation_installments (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  negotiation_id   uuid NOT NULL REFERENCES public.negotiations(id) ON DELETE CASCADE,
  installment_number int NOT NULL,
  due_date         date NOT NULL,
  amount           numeric NOT NULL,
  paid             boolean NOT NULL DEFAULT false,
  paid_at          timestamptz,
  notes            text,
  created_at       timestamptz NOT NULL DEFAULT now()
);

-- Trigger updated_at
CREATE TRIGGER negotiations_updated_at
  BEFORE UPDATE ON public.negotiations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- RLS
-- ============================================================
ALTER TABLE public.negotiations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.negotiation_receivables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.negotiation_installments ENABLE ROW LEVEL SECURITY;

-- negotiations: agentes veem apenas as suas; admins/supervisores veem todas
CREATE POLICY negotiations_select ON public.negotiations FOR SELECT
  USING (created_by_user_id = auth.uid() OR is_admin_or_supervisor(auth.uid()));

CREATE POLICY negotiations_insert ON public.negotiations FOR INSERT
  WITH CHECK (created_by_user_id = auth.uid());

CREATE POLICY negotiations_update ON public.negotiations FOR UPDATE
  USING (created_by_user_id = auth.uid() OR is_admin_or_supervisor(auth.uid()));

CREATE POLICY negotiations_delete ON public.negotiations FOR DELETE
  USING (is_admin_or_supervisor(auth.uid()));

-- negotiation_receivables: segue acesso da negociação pai
CREATE POLICY neg_recv_select ON public.negotiation_receivables FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.negotiations n
      WHERE n.id = negotiation_id
        AND (n.created_by_user_id = auth.uid() OR is_admin_or_supervisor(auth.uid()))
    )
  );

CREATE POLICY neg_recv_insert ON public.negotiation_receivables FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.negotiations n
      WHERE n.id = negotiation_id
        AND (n.created_by_user_id = auth.uid() OR is_admin_or_supervisor(auth.uid()))
    )
  );

CREATE POLICY neg_recv_delete ON public.negotiation_receivables FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.negotiations n
      WHERE n.id = negotiation_id
        AND (n.created_by_user_id = auth.uid() OR is_admin_or_supervisor(auth.uid()))
    )
  );

-- negotiation_installments: segue acesso da negociação pai
CREATE POLICY neg_inst_select ON public.negotiation_installments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.negotiations n
      WHERE n.id = negotiation_id
        AND (n.created_by_user_id = auth.uid() OR is_admin_or_supervisor(auth.uid()))
    )
  );

CREATE POLICY neg_inst_insert ON public.negotiation_installments FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.negotiations n
      WHERE n.id = negotiation_id
        AND (n.created_by_user_id = auth.uid() OR is_admin_or_supervisor(auth.uid()))
    )
  );

CREATE POLICY neg_inst_update ON public.negotiation_installments FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.negotiations n
      WHERE n.id = negotiation_id
        AND (n.created_by_user_id = auth.uid() OR is_admin_or_supervisor(auth.uid()))
    )
  );

-- ============================================================
-- Garantir índices úteis
-- ============================================================
CREATE INDEX idx_negotiations_client_id ON public.negotiations(client_id);
CREATE INDEX idx_neg_recv_negotiation_id ON public.negotiation_receivables(negotiation_id);
CREATE INDEX idx_neg_recv_receivable_id ON public.negotiation_receivables(receivable_id);
CREATE INDEX idx_neg_inst_negotiation_id ON public.negotiation_installments(negotiation_id);
CREATE INDEX idx_receivables_client_id ON public.receivables(client_id);
