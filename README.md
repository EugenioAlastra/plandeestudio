# Mi Plan de Estudios

App instalable (PWA) para seguir el plan de estudios de Ingeniería Industrial (Plan 110).
Cada persona crea su cuenta con email y contraseña, carga sus notas y ve su avance desde cualquier dispositivo.

- **Inicio**: avance de carrera, aprobadas / en curso / pendientes, avance de obligatorias, inglés y optativas.
- **Plan**: las 39 materias obligatorias por semestre (estado, nota, fecha y forma de aprobación).
- **Inglés**: Inglés Técnico e Inglés Coloquial.
- **Optativas**: catálogo completo; cada optativa suma sus puntos (25) y se necesitan 100 pts.
- **Estadísticas** (desde "Ver más"): promedio, distribución de notas, avance por año, promoción vs. examen.

## Cómo funciona

- `public/`: la app (HTML, service worker, manifest, íconos, `plan.json` con el plan **sin notas**).
- `src/app.js`: lógica del cliente; `npm run build` la empaqueta en `public/app.js`.
- `netlify/functions/progreso.mjs`: API `/api/progreso`. Guarda el progreso de cada usuario en Netlify Blobs,
  con su id de Netlify Identity como clave (nadie puede leer las notas de otro).
- Cuentas: Netlify Identity (debe estar activado en el panel del sitio).

## Actualizar el plan desde un Excel nuevo del SIU

```bash
pip install xlrd
python3 src/extract.py plan_estudios.xls public/plan.json
```
