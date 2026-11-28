import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import Usuario from '../models/usuarios.js';
import protegerRuta from '../middleware/protegerRuta.js';
import rutaMedico from '../middleware/rutaMedico.js';

afterEach(() => jest.restoreAllMocks());
test.each([protegerRuta,rutaMedico])('bloquea una sesión existente cuando la cuenta cambia a inactiva', async middleware => {
  process.env.JWT_SECRET ||= 'test-secret';
  const req={cookies:{_token:jwt.sign({id:123},process.env.JWT_SECRET)}};
  const res={set:jest.fn(),clearCookie:jest.fn().mockReturnThis(),redirect:jest.fn()};
  const next=jest.fn();
  jest.spyOn(Usuario,'findByPk').mockResolvedValue({id:123,rol:'medico',estado_cuenta:'inactiva'});
  await middleware(req,res,next);
  expect(res.clearCookie).toHaveBeenCalledWith('_token',expect.any(Object));
  expect(res.redirect).toHaveBeenCalledWith('/login?estado=inactiva');
  expect(next).not.toHaveBeenCalled();
});
