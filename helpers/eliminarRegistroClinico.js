export async function eliminarRegistroClinico(
  { db, Cita, HistoriaClinica },
  tipo,
  id,
  actorId
) {
  if (!['cita', 'historia'].includes(tipo)) {
    throw new Error('Tipo inválido');
  }

  const modelo = tipo === 'cita' ? Cita : HistoriaClinica;

  const tabla = tipo === 'cita'
    ? 'public.citas'
    : 'public.historias_clinicas';

  return db.transaction(async transaction => {

    // Buscar el registro y bloquearlo durante la transacción
    const registro = await modelo.findByPk(id, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (!registro) {
      return { estado: 'no_encontrado' };
    }

    // Verificar las relaciones existentes en PostgreSQL
    const [relaciones] = await db.query(`
      SELECT c.conname
      FROM pg_constraint c
      WHERE c.contype = 'f'
      AND c.confrelid = CAST(:tabla AS regclass)
      AND NOT (
        :tipo = 'cita'
        AND c.conrelid = 'public.historias_clinicas'::regclass
        AND c.confdeltype = 'n'
        AND cardinality(c.conkey) = 1
        AND cardinality(c.confkey) = 1
        AND EXISTS (
          SELECT 1
          FROM pg_attribute a
          WHERE a.attrelid = c.conrelid
          AND a.attnum = c.conkey[1]
          AND a.attname IN ('cita_uuid', 'cita_id')
        )
        AND EXISTS (
          SELECT 1
          FROM pg_attribute a
          WHERE a.attrelid = c.confrelid
          AND a.attnum = c.confkey[1]
          AND a.attname = 'id'
        )
      )
    `, {
      replacements: { tabla, tipo },
      transaction
    });

    // Evitar eliminaciones que afecten relaciones desconocidas
    if (relaciones.length) {
      return { estado: 'relacion' };
    }

    const pacienteId = registro.paciente_id;

    // Eliminar el registro
    await registro.destroy({ transaction });

    // Registrar la eliminación en la auditoría
    await db.query(`
      INSERT INTO public.auditoria_eliminaciones (
        actor_id,
        tipo,
        registro_id
      )
      VALUES (
        :actorId,
        :tipo,
        :id
      )
    `, {
      replacements: {
        actorId,
        tipo,
        id: String(id)
      },
      transaction
    });

    return {
      estado: 'eliminado',
      pacienteId
    };

  });
}