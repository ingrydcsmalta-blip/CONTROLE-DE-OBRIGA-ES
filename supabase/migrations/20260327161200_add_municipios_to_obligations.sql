-- Adiciona coluna municipios (array de texto) à tabela de obrigações
-- Quando NULL ou vazio, a obrigação se aplica a todos os municípios
ALTER TABLE public.obligations ADD COLUMN municipios TEXT[] DEFAULT NULL;
