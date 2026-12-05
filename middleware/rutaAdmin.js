import { esAdministrador } from '../helpers/roles.js';


const rutaAdmin = (req, res, next) => {
    // req.usuario fue cargado previamente por el middleware protegerRuta
    if (req.usuario && esAdministrador(req.usuario.rol)) {
        return next();
    }

    // Si no tiene rol de admin, redirigir al login
    return res.redirect('/login');
};

export default rutaAdmin;