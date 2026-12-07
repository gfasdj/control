# Control · Finanzas personales y del hogar

App para llevar el control de gastos, ingresos, cuotas, vencimientos, vehículos, bienes, ahorros e inversiones. Es multiusuario: varias personas pueden compartir una misma finanza (por ejemplo, una casa con dos o tres ingresos que se suman).

- **Android:** APK instalable (se compila solo en GitHub).
- **iPhone:** página web que se instala desde Safari (Compartir → *Agregar a inicio*) y funciona como una app.
- **Datos:** en la nube con Supabase (plan gratis), sincronizados entre todos los celulares. También tiene un *modo local* que guarda todo en un solo dispositivo.

---

## 1. Crear la base de datos (Supabase, gratis)

1. Entrá a <https://supabase.com>, creá una cuenta y un **New project** (región *São Paulo*). Anotá la contraseña de la base, aunque la app no la usa.
2. Andá a **SQL Editor → New query**, pegá todo el archivo [`supabase/schema.sql`](supabase/schema.sql) y tocá **Run**. Crea las tablas, la seguridad (cada hogar ve solo lo suyo y los gastos privados solo los ve quien los cargó) y el espacio para fotos y facturas.
3. **Authentication → Sign In / Providers → Email:** si no querés que pida confirmar el email al registrarse, desactivá *Confirm email*.
4. **Project Settings → API:** copiá la **Project URL** y la **anon public key**.
5. Pegalas en [`src/lib/config.js`](src/lib/config.js) (`SUPABASE_URL` y `SUPABASE_ANON_KEY`). También se pueden cargar desde la app, en **Más → Ajustes → Nube**.

> La *anon key* es pública por diseño; lo que protege los datos son las reglas RLS del paso 2.

## 2. Publicar (GitHub + Netlify)

Subí esta carpeta a un repositorio **privado** de GitHub (rama `main`) con GitHub Desktop.

- **Web (PC, celular e iPhone):** en Netlify, *Add new site → Import from GitHub* y elegí el repositorio. La configuración ya está en `netlify.toml` (compila con `npm run build` y publica `dist`). Cada cambio que subas a GitHub se publica solo.
- **APK Android:** el workflow `.github/workflows/android.yml` compila el APK en cada cambio y lo publica en **Releases** (`Control.apk`). Desde el celular: abrí la última release, descargá el APK e instalalo.
- Después de publicar, en Supabase → **Authentication → URL Configuration** poné la dirección de Netlify como *Site URL* (para los emails de confirmación y de cambio de contraseña).

### Firma del APK (para poder actualizar sin desinstalar)
Cargá en **Settings → Secrets and variables → Actions**:
- `KEYSTORE_BASE64`: el archivo `control-release.jks` en base64 (`base64 -w0 control-release.jks`)
- `KEYSTORE_PASSWORD`: su contraseña

Sin estos secretos se genera un APK de prueba (*debug*), que funciona igual, pero cada versión nueva pide desinstalar la anterior.

### Firma de los cambios (Netlify)
El plan gratis de Netlify solo publica repos privados si quien sube los cambios es miembro de la cuenta de Netlify. Por eso este repositorio es **público** (no contiene datos ni claves privadas: los datos están en Supabase y la clave de firma del APK no se sube).
En GitHub Desktop: **Repository → Repository settings → Git config → Use a local Git config**, con el nombre y el email de la cuenta personal de GitHub (gfasdj).

## 3. Uso

1. Cada persona crea su cuenta (nombre, email, contraseña y avatar).
2. El primero crea la finanza (ej. "Casa"). En **Más → Hogar** está el **código de invitación**; los demás lo ingresan al registrarse.
3. Botón **+**: gasto, ingreso, nafta, inversión, bien, vencimiento, vehículo, meta o categoría.

### Funciones
- **Pozo común:** se suman ingresos y gastos de todos; en el tablero completo se ve cuánto aporta cada uno. Con el selector **Hogar / Yo** ves todo o solo lo tuyo.
- **Gastos privados:** el interruptor *Solo lo veo yo* oculta un movimiento al resto del hogar.
- **Avisos:** límite mensual por categoría (aviso al 80 % y al pasarte), aviso cuando gastás bastante más que tu promedio (delivery, juegos, nafta…), vencimientos, seguro/VTV/patente, service por km, plazos fijos que vencen y cuotas del mes que viene. En Android llegan como notificaciones programadas; en iPhone, cuando abrís la app.
- **Tarjetas y cuotas:** cargás cada tarjeta con su día de cierre y de vencimiento; cada compra cae sola en el resumen que corresponde. Ves el resumen de cada mes (consumos, cuotas, total, estado) y lo marcás con *Pagué el resumen* (total, mínimo o parcial) sin contar el gasto dos veces. En las compras en cuotas ponés el precio de contado y el valor de la cuota: calcula el total financiado, cuánto pagás de más y la tasa (TEM/TEA).
- **Vencimientos:** alquiler, expensas, servicios… con repetición (sin fin o *hasta* un mes); *Pagado* carga el gasto y pasa al próximo período. Los resúmenes de tarjeta también aparecen acá.
- **Gastos que se repiten:** al cargar un gasto (suscripciones, internet, gimnasio…) podés marcar *Se repite todos los meses*: se carga solo cada mes o te avisa para confirmarlo.
- **Casa / alquiler:** monto, día de cierre y de vencimiento, hasta cuándo se repite y opción de que cada mes pregunte si el monto se mantiene. Los datos del contrato (índice, aumentos, inmobiliaria) son opcionales.
- **Vehículos:** autos y motos, km, consumo (km/l), costo por km, service, seguro, VTV, patente, papeles.
- **Bienes:** electrodomésticos, gaming, muebles… con fotos, factura y garantía.
- **Ahorros e inversiones:** plazo fijo (calcula el interés y el vencimiento), cuenta remunerada, dólares/efectivo, FCI, acciones, CEDEARs, bonos, cripto; metas de ahorro vinculadas.
- **Dólar automático** (blue, MEP, oficial, tarjeta, CCL, cripto) desde dolarapi.com, o un valor manual.
- **Fotos y facturas** en cualquier movimiento, vencimiento, bien, inversión o vehículo.
- **Copia de seguridad:** exportar/importar en **Ajustes**.
- **Apariencia:** modo oscuro, claro o automático y skins: Control, Liquid Glass, Windows Vista, Windows XP, Neón, Terminal y Papel.
- **Selector de mes tipo calendario** (tocando el mes) y **tirar para abajo para actualizar**; además se actualiza sola al volver a la app.

## Desarrollo

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # genera dist/
npx cap sync android # copia la web al proyecto Android (requiere Node 24)
```

Estructura: `src/screens` (pantallas), `src/components` (UI, gráficos, avatares), `src/lib` (datos, cálculos, cotización), `supabase/schema.sql` (base de datos), `android/` (proyecto Capacitor).
