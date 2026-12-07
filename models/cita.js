import { DataTypes } from 'sequelize';
import db from '../config/db.js';

const Cita = db.define('citas', {
  paciente_archivado: { type: DataTypes.JSONB, allowNull: true },
  medico_archivado: { type: DataTypes.JSONB, allowNull: true },
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
    allowNull: false
  },
  fecha: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  hora: {
    type: DataTypes.TIME,
    allowNull: false
  },
  motivo: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  especialidad: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  estado: {
    type: DataTypes.ENUM('pendiente', 'confirmada', 'cancelada', 'completada', 'cumplida', 'no_atendida'),
    defaultValue: 'pendiente',
    allowNull: false
  },
  notas: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  motivo_cambio: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  token_decision_hash: {
    type: DataTypes.STRING(64),
    allowNull: true
  },
  token_decision_expira: {
    type: DataTypes.DATE,
    allowNull: true
  },
  recordatorio_enviado: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    allowNull: false
  },
  canal_confirmacion: {
    type: DataTypes.STRING(50),
    allowNull: true
  }
});

export default Cita;