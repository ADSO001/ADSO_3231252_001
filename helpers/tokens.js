import jwt from "jsonwebtoken";
import { randomBytes } from "node:crypto";

const generarJWT = (datos) =>
    jwt.sign(
        { id: datos.id, nombre: datos.nombre, rol: datos.rol },
        process.env.JWT_SECRET,
        { expiresIn: "7d" }
    );

const generarId = () => randomBytes(24).toString("hex");

export { generarJWT, generarId };