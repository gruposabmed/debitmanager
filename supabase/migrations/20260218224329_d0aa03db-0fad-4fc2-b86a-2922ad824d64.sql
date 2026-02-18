
-- Add attachment_url column to interactions
ALTER TABLE public.interactions ADD COLUMN IF NOT EXISTS attachment_url text;

-- Create storage bucket for payment proofs
INSERT INTO storage.buckets (id, name, public) VALUES ('payment-proofs', 'payment-proofs', false)
ON CONFLICT (id) DO NOTHING;

-- RLS: authenticated users can upload their own files
CREATE POLICY "payment_proofs_insert"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'payment-proofs' AND auth.uid()::text = (storage.foldername(name))[1]);

-- RLS: users can view their own files OR admins/supervisors can view all
CREATE POLICY "payment_proofs_select"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'payment-proofs' AND (
    auth.uid()::text = (storage.foldername(name))[1]
    OR is_admin_or_supervisor(auth.uid())
  )
);
