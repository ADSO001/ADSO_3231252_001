// Conserva los datos clínicos, no las credenciales de acceso.
export async function eliminarCuenta({ db, Usuario, Cita, HistoriaClinica, Op }, id) {
    return db.transaction(async transaction => {
        const cuenta = await Usuario.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
        if (!cuenta || !['paciente', 'medico'].includes(cuenta.rol)) return 'no_disponible';
        // Evitar borrados en cascada de tablas adicionales no contempladas por SIGCMI.
        if (typeof db.query === 'function') {
            const [otrasRelaciones] = await db.query(`SELECT c.conname FROM pg_constraint c
                WHERE c.contype = 'f' AND c.confrelid = 'public.usuarios'::regclass
                AND NOT (c.conrelid IN ('public.citas'::regclass, 'public.historias_clinicas'::regclass)
                  AND cardinality(c.conkey) = 1 AND cardinality(c.confkey) = 1
                  AND EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid=c.conrelid AND a.attnum=c.conkey[1] AND a.attname IN ('paciente_id','medico_id'))
                  AND EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid=c.confrelid AND a.attnum=c.confkey[1] AND a.attname='id'))`, { transaction });
            if (otrasRelaciones.length) {
                const error = new Error('Existen relaciones adicionales que requieren revisión antes de borrar una cuenta.');
                error.name = 'SequelizeForeignKeyConstraintError';
                throw error;
            }
        }
        const campos = ['nombre','apellido','tipo_documento','numero_documento','fecha_nacimiento','genero','especialidad','tarjeta_profesional'];
        const identidad = Object.fromEntries(campos.filter(k => cuenta[k] != null).map(k => [k, cuenta[k]]));
        for (const rol of ['paciente','medico']) {
            const clave = `${rol}_id`;
            const where = { [clave]: cuenta.id };
            await Cita.update({ estado:'cancelada', token_decision_hash:null, token_decision_expira:null }, { where:{...where, estado:{[Op.in]:['pendiente','confirmada']}}, transaction });
            for (const Modelo of [HistoriaClinica,Cita]) {
                await Modelo.update({ [`${rol}_archivado`]: identidad, [clave]: null }, { where, transaction });
                if (await Modelo.count({where,transaction})) throw new Error('No se pudo separar el historial de la cuenta.');
            }
        }
        const borradas = await Usuario.destroy({ where: { id: cuenta.id }, transaction });
        if (borradas !== 1 || await Usuario.findByPk(cuenta.id, { transaction })) throw new Error('No se pudo verificar el borrado de la cuenta.');
        return 'eliminada';
    });
}
