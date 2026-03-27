
-- Enums
CREATE TYPE public.regime_tributario AS ENUM ('mei', 'simples', 'presumido');
CREATE TYPE public.atividade_economica AS ENUM ('comercio', 'servico');
CREATE TYPE public.task_status AS ENUM ('pendente', 'em_andamento', 'revisao', 'concluida');
CREATE TYPE public.recorrencia AS ENUM ('mensal', 'anual', 'continuo');

-- Clients table
CREATE TABLE public.clients (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  razao_social TEXT NOT NULL,
  cnpj TEXT NOT NULL,
  inscricao_estadual TEXT,
  inscricao_municipal TEXT,
  cidade TEXT NOT NULL,
  uf TEXT NOT NULL CHECK (length(uf) = 2),
  regime regime_tributario NOT NULL,
  atividade atividade_economica NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own clients" ON public.clients FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Obligations template table (seeded data, shared across users)
CREATE TABLE public.obligations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  regime regime_tributario NOT NULL,
  atividade_required atividade_economica,
  nome TEXT NOT NULL,
  descricao TEXT,
  recorrencia recorrencia NOT NULL,
  dia_vencimento INT,
  mes_vencimento INT
);

ALTER TABLE public.obligations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read obligations" ON public.obligations FOR SELECT TO authenticated USING (true);

-- Tasks table
CREATE TABLE public.tasks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  obligation_id UUID REFERENCES public.obligations(id),
  titulo TEXT NOT NULL,
  descricao TEXT,
  status task_status NOT NULL DEFAULT 'pendente',
  data_vencimento DATE,
  data_conclusao TIMESTAMPTZ,
  comprovante_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own tasks" ON public.tasks FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Audit logs
CREATE TABLE public.audit_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  status_anterior task_status,
  status_novo task_status NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own audit logs" ON public.audit_logs FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own audit logs" ON public.audit_logs FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Update timestamp trigger
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_clients_updated_at BEFORE UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_tasks_updated_at BEFORE UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Indexes
CREATE INDEX idx_tasks_user_status ON public.tasks(user_id, status);
CREATE INDEX idx_tasks_vencimento ON public.tasks(data_vencimento);
CREATE INDEX idx_tasks_client ON public.tasks(client_id);
CREATE INDEX idx_clients_user ON public.clients(user_id);

-- Storage bucket for comprovantes
INSERT INTO storage.buckets (id, name, public) VALUES ('comprovantes', 'comprovantes', false);

CREATE POLICY "Users can upload comprovantes" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'comprovantes' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users can view own comprovantes" ON storage.objects FOR SELECT USING (bucket_id = 'comprovantes' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users can delete own comprovantes" ON storage.objects FOR DELETE USING (bucket_id = 'comprovantes' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Seed obligation templates
INSERT INTO public.obligations (regime, atividade_required, nome, descricao, recorrencia, dia_vencimento, mes_vencimento) VALUES
  ('mei', NULL, 'Guia DAS', 'Pagamento mensal do DAS MEI', 'mensal', 20, NULL),
  ('mei', NULL, 'Controle de Faturamento', 'Controle contínuo do faturamento MEI', 'continuo', NULL, NULL),
  ('mei', NULL, 'DASN-SIMEI', 'Declaração Anual do Simples Nacional - MEI', 'anual', NULL, 3),
  ('simples', NULL, 'Baixa de XML (NFSe/NFe/NFCe)', 'Download dos XMLs de notas fiscais', 'mensal', 5, NULL),
  ('simples', NULL, 'Guia DAS', 'Pagamento mensal do DAS Simples Nacional', 'mensal', 20, NULL),
  ('presumido', 'comercio', 'SPED ICMS/IPI', 'Entrega mensal do SPED Fiscal', 'mensal', 15, NULL),
  ('presumido', NULL, 'EFD Contribuições', 'Entrega mensal da EFD Contribuições', 'mensal', 15, NULL),
  ('presumido', NULL, 'Baixa de XML (NFSe/NFe/NFCe)', 'Download dos XMLs de notas fiscais', 'mensal', 5, NULL);
