
-- ============================================================
-- CRM de Cobrança SGG v3 – Schema completo (corrigido)
-- ============================================================

-- 1. Roles enum
CREATE TYPE public.app_role AS ENUM ('admin', 'supervisor', 'agent');

-- 2. Profiles
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  email text,
  role app_role NOT NULL DEFAULT 'agent',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. User roles
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  UNIQUE (user_id, role)
);

-- 4. Clients
CREATE TABLE public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  document text,
  phone text,
  email text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Receivables (days_overdue como coluna normal, calculado no app/trigger)
CREATE TABLE public.receivables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sgg_id_conta text UNIQUE NOT NULL,
  sgg_id_empresa text,
  sgg_raw jsonb NOT NULL DEFAULT '{}',
  client_id uuid REFERENCES public.clients(id),
  amount numeric,
  issue_date date,
  due_date date,
  payment_date date,
  installment text,
  total_installments text,
  financial_situacao text,
  financial_status text NOT NULL DEFAULT 'open',
  collection_status text NOT NULL DEFAULT 'new',
  priority text NOT NULL DEFAULT 'medium',
  days_overdue int NOT NULL DEFAULT 0,
  assigned_to_user_id uuid REFERENCES auth.users(id),
  last_contact_at timestamptz,
  next_action_type text DEFAULT 'call',
  next_action_at timestamptz,
  promise_date date,
  promise_amount numeric,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Interactions
CREATE TABLE public.interactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  receivable_id uuid NOT NULL REFERENCES public.receivables(id) ON DELETE CASCADE,
  channel text NOT NULL,
  outcome text NOT NULL,
  notes text,
  promise_date date,
  promise_amount numeric,
  next_action_type text,
  next_action_at timestamptz,
  created_by_user_id uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. SGG Settings
CREATE TABLE public.sgg_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  base_url text NOT NULL DEFAULT 'https://app.sgg.net.br/api/v3/',
  api_key text NOT NULL,
  id_empresa_padrao text,
  sync_frequency_minutes int NOT NULL DEFAULT 60,
  days_window int NOT NULL DEFAULT 90,
  enabled boolean NOT NULL DEFAULT true,
  last_sync_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 8. SGG Sync Runs
CREATE TABLE public.sgg_sync_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  status text NOT NULL DEFAULT 'running',
  records_upserted int DEFAULT 0,
  records_updated int DEFAULT 0,
  http_429_count int DEFAULT 0,
  error_message text,
  triggered_by uuid REFERENCES auth.users(id)
);

-- ============================================================
-- Triggers: updated_at
-- ============================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_clients_updated_at BEFORE UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_receivables_updated_at BEFORE UPDATE ON public.receivables FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_sgg_settings_updated_at BEFORE UPDATE ON public.sgg_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Trigger: auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.email,
    'agent'
  );
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'agent');
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Trigger: sync financial_status when receivable updated
CREATE OR REPLACE FUNCTION public.sync_receivable_status()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.payment_date IS NOT NULL THEN
    NEW.financial_status := 'paid';
    NEW.collection_status := 'paid';
  END IF;
  -- Update days_overdue
  IF NEW.due_date IS NOT NULL AND NEW.payment_date IS NULL THEN
    NEW.days_overdue := GREATEST(0, (CURRENT_DATE - NEW.due_date)::int);
  ELSE
    NEW.days_overdue := 0;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_sync_receivable_status
  BEFORE INSERT OR UPDATE ON public.receivables
  FOR EACH ROW EXECUTE FUNCTION public.sync_receivable_status();

-- Trigger: update receivable from interaction
CREATE OR REPLACE FUNCTION public.handle_interaction_created()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.receivables SET
    last_contact_at = now(),
    collection_status = CASE
      WHEN NEW.outcome = 'promise' THEN 'promise_to_pay'
      WHEN NEW.outcome = 'negotiating' THEN 'negotiating'
      WHEN NEW.outcome = 'paid_confirmed' THEN 'paid'
      WHEN NEW.outcome = 'disputed' THEN 'disputed'
      ELSE collection_status
    END,
    promise_date = COALESCE(NEW.promise_date, promise_date),
    promise_amount = COALESCE(NEW.promise_amount, promise_amount),
    next_action_type = COALESCE(NEW.next_action_type, next_action_type),
    next_action_at = COALESCE(NEW.next_action_at, next_action_at),
    updated_at = now()
  WHERE id = NEW.receivable_id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_interaction_created
  AFTER INSERT ON public.interactions
  FOR EACH ROW EXECUTE FUNCTION public.handle_interaction_created();

-- ============================================================
-- Security definer functions
-- ============================================================
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_supervisor(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role IN ('admin', 'supervisor')
  )
$$;

-- Get current user role
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role::text FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1
$$;

-- ============================================================
-- RLS
-- ============================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receivables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sgg_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sgg_sync_runs ENABLE ROW LEVEL SECURITY;

-- profiles
CREATE POLICY "profiles_select" ON public.profiles FOR SELECT USING (auth.uid() = id OR public.is_admin_or_supervisor(auth.uid()));
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "profiles_admin_insert" ON public.profiles FOR INSERT WITH CHECK (true);

-- user_roles
CREATE POLICY "user_roles_select" ON public.user_roles FOR SELECT USING (user_id = auth.uid() OR public.is_admin_or_supervisor(auth.uid()));
CREATE POLICY "user_roles_admin_all" ON public.user_roles FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- clients
CREATE POLICY "clients_authenticated" ON public.clients FOR ALL USING (auth.uid() IS NOT NULL);

-- receivables
CREATE POLICY "receivables_select" ON public.receivables FOR SELECT USING (
  assigned_to_user_id = auth.uid() OR public.is_admin_or_supervisor(auth.uid())
);
CREATE POLICY "receivables_update" ON public.receivables FOR UPDATE USING (
  assigned_to_user_id = auth.uid() OR public.is_admin_or_supervisor(auth.uid())
);
CREATE POLICY "receivables_insert" ON public.receivables FOR INSERT WITH CHECK (public.is_admin_or_supervisor(auth.uid()));
CREATE POLICY "receivables_delete" ON public.receivables FOR DELETE USING (public.has_role(auth.uid(), 'admin'));

-- interactions
CREATE POLICY "interactions_select" ON public.interactions FOR SELECT USING (
  created_by_user_id = auth.uid() OR public.is_admin_or_supervisor(auth.uid())
);
CREATE POLICY "interactions_insert" ON public.interactions FOR INSERT WITH CHECK (
  created_by_user_id = auth.uid()
);

-- sgg_settings
CREATE POLICY "sgg_settings_admin" ON public.sgg_settings FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- sgg_sync_runs
CREATE POLICY "sgg_sync_runs_read" ON public.sgg_sync_runs FOR SELECT USING (public.is_admin_or_supervisor(auth.uid()));
CREATE POLICY "sgg_sync_runs_write" ON public.sgg_sync_runs FOR ALL USING (public.is_admin_or_supervisor(auth.uid()));

-- ============================================================
-- Indexes
-- ============================================================
CREATE INDEX idx_receivables_assigned ON public.receivables(assigned_to_user_id);
CREATE INDEX idx_receivables_status ON public.receivables(financial_status, collection_status);
CREATE INDEX idx_receivables_next_action ON public.receivables(next_action_at);
CREATE INDEX idx_receivables_due ON public.receivables(due_date);
CREATE INDEX idx_receivables_priority ON public.receivables(priority, days_overdue DESC);
CREATE INDEX idx_interactions_receivable ON public.interactions(receivable_id);
CREATE INDEX idx_interactions_user ON public.interactions(created_by_user_id);
