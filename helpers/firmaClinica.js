// Firma manuscrita en coordenadas de un lienzo de 600 x 180.
export function validarFirmaClinica(trazos) {
  if (!Array.isArray(trazos) || !trazos.length || trazos.length > 100) return false;
  let total = 0;
  let distancia = 0;
  for (const trazo of trazos) {
    if (!Array.isArray(trazo) || trazo.length < 2) return false;
    total += trazo.length;
    if (total > 2500) return false;
    for (let i = 0; i < trazo.length; i++) {
      const p = trazo[i];
      if (!Array.isArray(p) || p.length !== 2 || !p.every(Number.isInteger) || p[0] < 0 || p[0] > 600 || p[1] < 0 || p[1] > 180) return false;
      if (i) distancia += Math.hypot(p[0] - trazo[i-1][0], p[1] - trazo[i-1][1]);
    }
  }
  return distancia >= 20;
}
