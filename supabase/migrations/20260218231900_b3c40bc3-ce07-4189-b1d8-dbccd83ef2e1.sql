
-- Add unique constraint on clients.document (only for non-null values, using partial index)
CREATE UNIQUE INDEX IF NOT EXISTS clients_document_unique 
  ON public.clients (document) 
  WHERE document IS NOT NULL;
