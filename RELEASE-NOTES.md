# Control · Nueva versión (diciembre 2026)

## Novedades
- **Alquiler mes a mes** (Casa): configuración en 3 pasos — monto, día de cierre y de vencimiento, hasta cuándo se repite. Cada mes puede preguntar "¿sigue siendo $X?" (Sí, se mantiene / Cambió el monto). Datos del contrato opcionales y plegados.
- **Gastos que se repiten**: suscripciones y servicios con "Se repite todos los meses" (sin fin o hasta un mes); se cargan solos o avisan para confirmar.
- **Tarjetas y cuotas**: tarjetas con cierre y vencimiento, resumen mensual con estado y "Pagué el resumen" (total, mínimo o parcial). Los resúmenes aparecen en Vencimientos.
- **Cuotas con interés**: precio de contado + valor de la cuota + cantidad → total financiado, cuánto de más y tasa (TEM/TEA). También se puede cargar solo el valor de la cuota.
- **Skins** en Ajustes → Apariencia: Control, Liquid Glass, Windows Vista, Windows XP, Neón, Terminal y Papel.
- **Calendario de meses** al tocar el mes, **tirar para actualizar**, y actualización automática al volver a la app.
- Arreglos: íconos de categorías en grilla pareja, avatares con emoji sin deformarse, avisos que no se salen del margen, hojas (pantallas que suben desde abajo) que ya no se recortan.

## Base de datos
No hace falta tocar Supabase: todo se guarda en la tabla `records` existente (tipos nuevos `card`; campos nuevos dentro de `data`). Los datos viejos siguen funcionando.

## Cómo publicar
**Opción A — Claude con GitHub conectado:** pedile "subí la actualización de Control" (push a `main` de `gfasdj/control`).

**Opción B — GitHub Desktop (a mano):**
1. Descomprimí `Control-actualizacion.zip` dentro de `Escritorio\Control` y aceptá reemplazar.
2. GitHub Desktop (cuenta gowigo) → resumen "Nueva versión: alquiler, tarjetas, cuotas y skins" → **Commit to main** → **Push origin**.
3. Web: Netlify publica solo en 1–2 minutos (control-fm.netlify.app). Es **un solo deploy**.
4. Android: GitHub Actions arma el APK (5–10 min) y lo publica en **Releases** como `Control.apk` (versión v1.0.N). Se instala encima de la anterior, sin desinstalar.

## Después de publicar
- En la app: **Tarjetas y cuotas → +** para cargar las tarjetas (cierre y vencimiento).
- **Casa → Editar** para pasar el alquiler al nuevo formato (cierre, vencimiento, repetición).
- **Ajustes → Apariencia** para elegir el skin.
