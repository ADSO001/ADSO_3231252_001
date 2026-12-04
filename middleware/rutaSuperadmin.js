import { esSuperadmin } from '../helpers/roles.js';

export default function rutaSuperadmin(req, res, next) {
    if (esSuperadmin(req.usuario?.rol)) return next();
    return res.status(403).send('Esta acción es exclusiva del superadministrador.');
}
