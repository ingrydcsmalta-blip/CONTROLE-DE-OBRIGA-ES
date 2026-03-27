
ALTER TABLE public.clients ADD COLUMN tipo_documento text NOT NULL DEFAULT 'cnpj';

ALTER TABLE public.tasks ADD COLUMN observacoes text;
