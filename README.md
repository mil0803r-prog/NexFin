# Machine

_Tu dinero en marcha._

App de finanzas personales en soles: movimientos, inversiones, cuentas, presupuesto, metas,
préstamos, calendario, estadísticas y la asesora LIA.

```bash
npm install
npm run dev
npm test
npm run build
```

- Los datos se guardan en el navegador (`localStorage`). No hay cuentas ni sincronización en la nube.
- Para pasar datos desde la app anterior: en ella, Ajustes → Descargar JSON; aquí, Ajustes → Restaurar respaldo.
  Ese archivo no incluye préstamos ni pagos recurrentes.
- `legacy/` contiene la app compilada anterior, solo como referencia. No la publiques:
  borra movimientos y préstamos al abrirse en un dispositivo nuevo.
