# API y MCP de NexFin

Crea tu clave en la app: **el engranaje → API y MCP**. Permite leer y agregar, nunca editar ni borrar.
Trátala como una contraseña; si se filtra, pulsa **Quitar acceso**.

Base: `https://gitospxafaicygwxasxv.supabase.co/functions/v1/nexfin`

## Conectar en claude.ai

Ajustes de Claude → Conectores → Agregar conector personalizado → pega la **dirección MCP** que muestra la app.
La clave va dentro de la dirección, así que puede quedar en registros de acceso: no la publiques.

## Claude Code

```bash
claude mcp add --transport http nexfin <BASE>/mcp --header "Authorization: Bearer TU_CLAVE"
```

## API REST

Cabecera `Authorization: Bearer TU_CLAVE`.

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/api/resumen` | Saldos, mes actual, deudas, patrimonio |
| GET | `/api/movimientos?mes=2026-12&limite=30` | Movimientos |
| POST | `/api/movimientos` | `{"tipo":"gasto","monto":15,"categoria":"Comida","cuenta":"Efectivo","nota":"menú"}` |
| GET | `/api/prestamos` | Préstamos |
| POST | `/api/prestamos` | `{"prestamista":"BCP","monto":1000,"cuota":100,"meses":12,"cuotas_pagadas":2,"fecha_inicio":"2026-01-15"}` |
| GET | `/api/metas` | Metas |

## Servidor

`supabase/functions/nexfin/` (función de Supabase, sin verificación JWT porque valida la clave propia)
y `supabase/migrations/api_keys.sql`.
