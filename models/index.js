import Usuario from './usuarios.js';
import Cita from './cita.js';
import HistoriaClinica from './historiaClinica.js';

// Relaciones de citas.
Usuario.hasMany(Cita, { foreignKey: { name: 'paciente_id', allowNull: true }, onDelete: 'SET NULL', as: 'citasPaciente' });
Usuario.hasMany(Cita, { foreignKey: { name: 'medico_id', allowNull: true }, onDelete: 'SET NULL', as: 'citasMedico' });
Cita.belongsTo(Usuario, { foreignKey: { name: 'paciente_id', allowNull: true }, onDelete: 'SET NULL', as: 'paciente' });
Cita.belongsTo(Usuario, { foreignKey: { name: 'medico_id', allowNull: true }, onDelete: 'SET NULL', as: 'medico' });

// Historias clínicas: las nuevas se relacionan con el UUID de la cita.
Cita.hasOne(HistoriaClinica, { foreignKey: 'cita_uuid', sourceKey: 'id', onDelete: 'SET NULL', onUpdate: 'CASCADE', as: 'historia' });
HistoriaClinica.belongsTo(Cita, { foreignKey: 'cita_uuid', targetKey: 'id', onDelete: 'SET NULL', onUpdate: 'CASCADE', as: 'cita' });

Usuario.hasMany(HistoriaClinica, { foreignKey: { name: 'paciente_id', allowNull: true }, onDelete: 'SET NULL', as: 'historiasPaciente' });
HistoriaClinica.belongsTo(Usuario, { foreignKey: { name: 'paciente_id', allowNull: true }, onDelete: 'SET NULL', as: 'paciente' });
Usuario.hasMany(HistoriaClinica, { foreignKey: { name: 'medico_id', allowNull: true }, onDelete: 'SET NULL', as: 'historiasMedico' });
HistoriaClinica.belongsTo(Usuario, { foreignKey: { name: 'medico_id', allowNull: true }, onDelete: 'SET NULL', as: 'medico' });

export { Usuario, Cita, HistoriaClinica };
