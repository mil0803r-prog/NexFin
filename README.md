# NexFin

_Tu dinero en marcha._

App de finanzas personales en soles: movimientos, inversiones, cuentas, presupuesto, metas,
préstamos, calendario, estadísticas y la asesora LIA.

```bash
npm install
npm run dev
npm test
npm run build
```

- Cada persona entra con Google y ve solo sus datos, sincronizados con Supabase (ver `SUPABASE.md`).
- En móvil el menú está a la izquierda: se abre deslizando a la derecha o con el botón de tres rayas.
- Para pasar datos desde la app anterior: en ella, Ajustes → Descargar JSON; aquí, Ajustes → Importar datos y marca qué traer; se suma a lo que ya tienes. Ahí también se importan Excel (.xlsx), CSV o JSON de otras apps.
  Ese archivo no incluye préstamos ni pagos recurrentes.
- `legacy/` contiene la app compilada anterior, solo como referencia. No la publiques:
  borra movimientos y préstamos al abrirse en un dispositivo nuevo.
