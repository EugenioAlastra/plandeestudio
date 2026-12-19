# Mi Plan de Estudios

App instalable (PWA) para seguir el plan de estudios de Ingeniería Industrial (UNCuyo).
Cada persona crea su cuenta con email y contraseña, elige su plan de estudios (una sola vez, después no se puede cambiar),
carga sus notas y ve su avance desde cualquier dispositivo.

Planes disponibles:

- **Plan 110** (Ord. 110/2004-CS): 39 obligatorias, Inglés Técnico y Coloquial aparte, 100 pts de optativas (25 por optativa),
  con el régimen de correlativas del SIU (para cursar y para aprobar), incluidas las 19 optativas que tienen correlativas
  cargadas en Guaraní (módulo "Ciclos materias Optativas Ord. 110/04").
- **Plan 2023** (Ord. 7/2023-CD, ratificada por Ord. 96/2023-CS): 47 espacios obligatorios (incluye Inglés I, II y III y la
  Práctica de Actividad Física Saludable) y 3 optativas/electivas de 45 hs. 3.886 hs y 315 créditos.
  Correlativas según la Res. 404/2023-CD (vigente desde el 04/03/2024), incluida la regla por bloque del Art. 3:
  para cursar el semestre i hay que tener aprobado todo el semestre i − 4.

Importar historia académica: el estudiante carga el PDF de "Historia académica" de SIU Guaraní y la app
completa su situación (aprobadas con nota y forma, regulares, cursando). El PDF se lee en el navegador con pdf.js
(`src/historia.js`); no se sube a ningún servidor. Antes de guardar se muestra una vista previa para confirmar.

Próximos: agenda de parciales, finales, recuperatorios y entregas, con cuenta regresiva, plan de estudio
(tareas con fecha, que la app puede repartir sola hasta el examen) y archivo .ics para sumarlo al calendario del celular.
En Inicio se ve un resumen compacto; tocándolo se abre la agenda completa.

Planificador (pestaña Próximos → Planificador): cada materia a preparar (final, parcial, recuperatorio…) tiene sus
iniciales y su color, y un calendario donde se pintan los días por tipo (estudio, práctica, trabajo práctico, repaso,
autoevaluación, examen, descanso) tocando o arrastrando, o por rango. Cada día pintado tiene su checklist de tareas y notas.
"Armar calendario" pinta solo los días entre el inicio y el examen; "Repartir temario" convierte el temario en tareas
de cada día. Muestra cuenta regresiva, días que quedan de cada tipo, preparación por etapas del temario
(estudiado, practicado, repasado, autoevaluado), nivel y XP por materia, racha de días y tareas atrasadas.
Vista general con todas las materias en un mismo calendario (iniciales sobre el color del tipo de día) y vista de cada materia.
Lógica en `src/planner.js`; se sincroniza en `pp` (materias) y `pd` (días) del documento del usuario.

Compañeros: seguidores como en Instagram. Cada uno invita con su link (por WhatsApp): quien lo abre lo sigue directo.
También se busca a cualquiera por nombre y se le manda una solicitud, que tiene que aceptar. Cada planificación es pública
o privada; las públicas las ven todos los seguidores (calendario, temario, tareas y notas, solo lectura), salvo a los que
el dueño se la oculte. La campanita (arriba a la derecha) avisa solicitudes, seguidores nuevos y solicitudes aceptadas.
Foto de perfil opcional. Servidor en `netlify/functions/social.mjs` (`/api/social`, Netlify Blobs "social").
Cualquier planificación que puedas ver de otra persona se puede copiar (mismas fechas o corrida a otro día de inicio;
las tareas y etapas arrancan sin tachar). Grupos de estudio: entre personas que se siguen mutuamente, por invitación que
se acepta, para una o varias materias. Los miembros ven el avance de cada uno en esas materias (preparación, tareas, TPs,
etapas de cada tema y últimas tareas hechas) aunque la planificación sea privada.

Compartir: imágenes de avance, materia aprobada, logros y lo que falta (historia 9:16, cuadrada 1:1 y horizontal 16:9),
sin marcas ni enlaces.

Diseño adaptable: en el celular, barra inferior; en la computadora (desde 960 px), menú lateral y Inicio en dos columnas.

Secciones: Inicio (un solo panel de avance, próximos, materias y optativas que podés cursar), Mi carrera (materias, inglés
y optativas en pestañas), Próximos, Compañeros, Perfil y Estadísticas
(promedio, simulador de promedio, distribución de notas, avance por año, horas y créditos).

## Cómo funciona

- `public/`: la app (HTML, service worker, manifest, íconos) y `planes/<id>.json` con cada plan **sin notas**.
- `src/app.js`: lógica del cliente; `npm run build` la empaqueta en `public/app.js`.
- `netlify/functions/progreso.mjs`: API `/api/progreso`. Guarda el progreso de cada usuario en Netlify Blobs,
  con su id de Netlify Identity como clave (nadie puede leer las notas de otro). El plan elegido queda fijo en el servidor.
- Cuentas: Netlify Identity (debe estar activado en el panel del sitio).

## Regenerar los planes

```bash
pip install xlrd
python3 src/extract.py plan_estudios.xls public/planes/2004.json   # Plan 110, desde el Excel del SIU + src/correlativas-2004.json
python3 src/plan2023.py public/planes/2023.json                     # Plan 2023, desde la ordenanza
```

Correlativas: `src/correlativas-<plan>.json`, con la forma
`{"código": {"cr": [regulares para cursar], "ca": [aprobadas para cursar], "ra": [aprobadas para aprobar]}}`.
