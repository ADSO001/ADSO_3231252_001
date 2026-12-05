-- Conservar las historias cuando se elimina una cita, incluso con claves heredadas.
-- No se borra ningún dato en esta migración. Las relaciones desconocidas se bloquean al eliminar.
ALTER TABLE public.historias_clinicas ALTER COLUMN cita_uuid DROP NOT NULL;
DO $$
DECLARE fk record;
BEGIN
  FOR fk IN SELECT c.conname, c.confdeltype, c.confupdtype, a.attname AS columna
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=c.conkey[1]
    JOIN pg_attribute b ON b.attrelid=c.confrelid AND b.attnum=c.confkey[1]
    WHERE c.contype='f' AND c.conrelid='public.historias_clinicas'::regclass
      AND c.confrelid='public.citas'::regclass AND cardinality(c.conkey)=1 AND cardinality(c.confkey)=1
      AND a.attname IN ('cita_uuid','cita_id') AND b.attname='id'
  LOOP
    EXECUTE format('ALTER TABLE public.historias_clinicas ALTER COLUMN %I DROP NOT NULL', fk.columna);
    IF fk.confdeltype <> 'n' OR fk.confupdtype <> 'c' THEN
      EXECUTE format('ALTER TABLE public.historias_clinicas DROP CONSTRAINT %I', fk.conname);
      EXECUTE format('ALTER TABLE public.historias_clinicas ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public.citas(id) ON DELETE SET NULL ON UPDATE CASCADE', fk.conname, fk.columna);
    END IF;
  END LOOP;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=c.conkey[1]
    JOIN pg_attribute b ON b.attrelid=c.confrelid AND b.attnum=c.confkey[1]
    WHERE c.contype='f' AND c.conrelid='public.historias_clinicas'::regclass AND c.confrelid='public.citas'::regclass
      AND cardinality(c.conkey)=1 AND cardinality(c.confkey)=1 AND a.attname='cita_uuid' AND b.attname='id') THEN
    ALTER TABLE public.historias_clinicas ADD CONSTRAINT historias_clinicas_cita_uuid_sigcmi_fk
      FOREIGN KEY (cita_uuid) REFERENCES public.citas(id) ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS public.auditoria_eliminaciones (
  id BIGSERIAL PRIMARY KEY,
  actor_id INTEGER NOT NULL,
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('cita','historia')),
  registro_id VARCHAR(36) NOT NULL,
  fecha TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
