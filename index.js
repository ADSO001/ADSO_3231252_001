import dns from "node:dns";
import net from "node:net";
dns.setDefaultResultOrder("ipv4first");
net.setDefaultAutoSelectFamily(false);

import app from "./app.js";
import db from "./config/db.js";
import './models/index.js';
import { iniciarRecordatoriosAutomaticos } from "./helpers/cronRecordatorios.js";

const port = process.env.PORT || 3000;

if (process.env.NODE_ENV !== 'test') {
  try {
    await db.authenticate();
    await db.sync({ alter: true });
    console.log("La conexión a la BD es exitosa");

    iniciarRecordatoriosAutomaticos();

    app.listen(port, () => {
      console.log(`Servidor funcionando en el puerto ${port}`);
    });
  } catch (error) {
    console.error("No se puede conectar", error);
  }
}

export default app;