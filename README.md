# Mi Plan de Estudios

App HTML (un solo archivo, `index.html`) para seguir el plan de estudios de Ingeniería Industrial (Plan 110).

- **Inicio**: avance de carrera, aprobadas / en curso / pendientes, próximo semestre y rendimiento.
- **Plan**: todas las materias por semestre; tocá una para cambiar estado (Pendiente, Cursando, Regular, Aprobada), nota, fecha y forma de aprobación.
- **Optativas**: tus optativas y el catálogo completo con buscador.
- **Estadísticas**: promedio, distribución de notas, avance por año y promoción vs. examen.
- **Perfil**: optativas requeridas, exportar/importar copia de seguridad (JSON) y restablecer al Excel.

Los cambios se guardan en el navegador (localStorage). Abrí `index.html` directamente, no necesita servidor.

## Regenerar desde un Excel nuevo del SIU

```bash
pip install xlrd
python3 src/extract.py plan_estudios.xls src/data.json
python3 src/build.py
```
