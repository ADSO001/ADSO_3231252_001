import dns from "node:dns";
import net from "node:net";
dns.setDefaultResultOrder("ipv4first");
net.setDefaultAutoSelectFamily(false);

import app from "./app.js";
import { readFile } from "node:fs/promises";
import db from "./config/db.js";
import './models/index.js';
import { iniciarLimpiezaAutomaticaCuentas } from "./helpers/limpiarCuentasNoConfirmadas.js";
import { iniciarCronRecordatorios } from "./helpers/cronRecordatorios.js";

const port = process.env.PORT || 3000;

if (process.env.NODE_ENV !== 'test') {
  try {
    await db.authenticate();
    // Crear tablas nuevas sin alterar las existentes; aplicar migraciones explícitas.
    await db.sync();
    await db.transaction(async transaction => {
      for (const archivo of [
        '20261128_estado_cuenta.sql',
        '20261128_conservar_historial.sql',
        '20261203_superadmin.sql',
        '20261206_direccion_consultorio.sql',
        '20261206_campos_agenda.sql',
        '20261207_ubicacion_consultorio.sql'
      ]) {
        const sql = await readFile(new URL(`./database/migrations/${archivo}`, import.meta.url), 'utf8');
        await db.query(sql.replace(/^BEGIN;\s*$/m, '').replace(/^COMMIT;\s*$/m, ''), { transaction });
      }
    });
    console.log("La conexión a la BD es exitosa");

    iniciarLimpiezaAutomaticaCuentas();
    iniciarCronRecordatorios();

    app.listen(port, () => {
      console.log(`Servidor funcionando en el puerto ${port}`);
    });
  } catch (error) {
    console.error("No se puede conectar", error);
  }
}

export default app;