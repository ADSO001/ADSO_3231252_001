-- Ejecutar en la base SIGCMI después de realizar un respaldo. Repetible.
BEGIN;
ALTER TABLE public.citas ADD COLUMN IF NOT EXISTS paciente_archivado JSONB, ADD COLUMN IF NOT EXISTS medico_archivado JSONB;
ALTER TABLE public.historias_clinicas ADD COLUMN IF NOT EXISTS paciente_archivado JSONB, ADD COLUMN IF NOT EXISTS medico_archivado JSONB;
ALTER TABLE public.citas ALTER COLUMN paciente_id DROP NOT NULL, ALTER COLUMN medico_id DROP NOT NULL;
ALTER TABLE public.historias_clinicas ALTER COLUMN paciente_id DROP NOT NULL, ALTER COLUMN medico_id DROP NOT NULL;
-- Reemplazar exclusivamente las claves foráneas simples de identidad conocidas.
DO $$
DECLARE
  tabla text;
  columna text;
  fk record;
  numero_columna smallint;
  numero_id smallint;
  nombre_fk text;
BEGIN
  SELECT attnum INTO numero_id FROM pg_attribute WHERE attrelid = 'public.usuarios'::regclass AND attname = 'id' AND NOT attisdropped;
  FOREACH tabla IN ARRAY ARRAY['citas','historias_clinicas'] LOOP
    FOREACH columna IN ARRAY ARRAY['paciente_id','medico_id'] LOOP
      SELECT attnum INTO numero_columna FROM pg_attribute WHERE attrelid = format('public.%I',tabla)::regclass AND attname = columna AND NOT attisdropped;
      nombre_fk := tabla || '_' || columna || '_sigcmi_fk';
      -- No tocar relaciones ajenas ni cambiar restricciones que ya son correctas.
      FOR fk IN SELECT conname, confdeltype, confupdtype FROM pg_constraint
        WHERE contype='f' AND conrelid=format('public.%I',tabla)::regclass
          AND confrelid='public.usuarios'::regclass AND conkey=ARRAY[numero_columna] AND confkey=ARRAY[numero_id]
      LOOP
        IF fk.confdeltype <> 'n' OR fk.confupdtype <> 'c' THEN
          EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I',tabla,fk.conname);
        END IF;
      END LOOP;
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE contype='f' AND conrelid=format('public.%I',tabla)::regclass AND confrelid='public.usuarios'::regclass AND conkey=ARRAY[numero_columna] AND confkey=ARRAY[numero_id] AND confdeltype='n') THEN
        EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public.usuarios(id) ON DELETE SET NULL ON UPDATE CASCADE',tabla,nombre_fk,columna);
      END IF;
    END LOOP;
  END LOOP;
END $$;
COMMIT;
