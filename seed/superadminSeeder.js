import Usuario from '../models/usuarios.js';
import db from '../config/db.js';
import { fn, col, where } from 'sequelize';

try {
  const email = (
    process.env.SUPERADMIN_EMAIL || 'superadmin@sigcmi.com'
  ).trim().toLowerCase();

  const password = 'SigcmiSuper2026!';

  // Validar correo electrónico
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Correo no válido.');
  }

  // Conectar con la base de datos
  await db.authenticate();
  await db.sync();

  // Comprobar si el usuario ya existe
  const existente = await Usuario.findOne({
    where: where(fn('lower', col('email')), email)
  });

  if (existente) {
    if (existente.rol !== 'superadmin') {
      throw new Error(
        'El correo ya pertenece a otra cuenta. No se cambiará su rol.'
      );
    }

    if (
      !existente.confirmado ||
      existente.estado_cuenta !== 'activa'
    ) {
      throw new Error(
        'La cuenta existente no está activa o confirmada.'
      );
    }

    console.log('El superadmin ya existe. No se cambió su contraseña.');

  } else {
    // Validar seguridad de la contraseña
    if (
      password.length < 12 ||
      Buffer.byteLength(password) > 72 ||
      !/[a-z]/.test(password) ||
      !/[A-Z]/.test(password) ||
      !/\d/.test(password) ||
      !/[^A-Za-z0-9\s]/.test(password)
    ) {
      throw new Error(
        'La contraseña no cumple los requisitos de seguridad.'
      );
    }

    // Crear usuario superadmin
    await Usuario.create({
      nombre: 'Superadmin',
      apellido: 'Sistema',
      email,
      password,
      telefono: '3000000001',
      genero: 'Otro',
      tipo_documento: 'CC',
      numero_documento: 'SIGCMI-SUPERADMIN',
      direccion: 'Sede Principal SIGCMI',
      rol: 'superadmin',
      confirmado: true,
      estado_aprobacion: 'aprobado',
      estado_cuenta: 'activa'
    });

    console.log('======================================');
    console.log('Superadmin creado correctamente');
    console.log(`Correo: ${email}`);
    console.log('Rol: superadmin');
    console.log('Estado: activo');
    console.log('======================================');
  }

} catch (error) {
  console.error(
    'No fue posible crear el superadmin:',
    error.message
  );

  process.exitCode = 1;

} finally {
  await db.close();
}