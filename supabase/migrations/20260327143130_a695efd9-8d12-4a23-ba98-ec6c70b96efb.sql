DROP POLICY IF EXISTS "Allow read obligations" ON public.obligations;
CREATE POLICY "Allow all on obligations" ON public.obligations FOR ALL USING (true) WITH CHECK (true);