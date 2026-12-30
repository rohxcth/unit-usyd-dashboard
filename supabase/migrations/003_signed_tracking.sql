-- Contract, invoice and payment progress for signed sponsors. Only adds columns; safe to run twice.
ALTER TABLE sponsors
  ADD COLUMN IF NOT EXISTS contract_status TEXT CHECK (contract_status IN ('to_confirm', 'waiting', 'amending', 'signed')),
  ADD COLUMN IF NOT EXISTS invoice_status TEXT CHECK (invoice_status IN ('to_confirm', 'not_sent', 'sent')),
  ADD COLUMN IF NOT EXISTS payment_status TEXT CHECK (payment_status IN ('to_confirm', 'unpaid', 'paid'));
NOTIFY pgrst, 'reload schema';
