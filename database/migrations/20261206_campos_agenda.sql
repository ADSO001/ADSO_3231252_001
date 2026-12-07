-- Completa únicamente los campos de citas que pueden faltar en instalaciones antiguas.
ALTER TABLE citas
  ADD COLUMN IF NOT EXISTS motivo_cambio TEXT,
  ADD COLUMN IF NOT EXISTS token_decision_hash VARCHAR(64),
  ADD COLUMN IF NOT EXISTS token_decision_expira TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS recordatorio_enviado BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS canal_confirmacion VARCHAR(50);
