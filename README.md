# KronoGrid

**Control comercial y de personal para equipos de ventas.** Llamadas, pipeline, funnel, asignación de leads, entradas y salidas, permisos con comprobantes y perfil de cada persona — con la información viva en un Google Sheet.

- **Supervisor:** panel en vivo del equipo, leads, importación desde Excel, asignación masiva, pipeline, agenda, equipo, asistencia, permisos, reportes y exportaciones.
- **Agente:** su día (metas de llamadas y correos), control de llamadas con cronómetro y cola de trabajo, sus leads, pipeline, agenda, asistencia, permisos y perfil.

Sin servidores ni costos: la app vive en **GitHub Pages** y los datos en **Google Sheets** a través de **Apps Script**.

---

## Cómo está armado

```
Navegador (GitHub Pages)                 Google (tu cuenta)
┌─────────────────────────┐   HTTPS   ┌──────────────────────────────┐
│ index.html · app.js     │ ────────► │ Apps Script (Code.gs)        │
│ handlers.js (reglas)    │   JSON    │ Handlers.gs (mismas reglas)  │
│ config.js (API_URL)     │ ◄──────── │ Google Sheet = base de datos │
└─────────────────────────┘           │ Drive = comprobantes         │
                                      └──────────────────────────────┘
```

| Archivo | Para qué sirve |
|---|---|
| `index.html`, `app.js` | La aplicación (interfaz). |
| `handlers.js` | Todas las reglas del negocio. Es el mismo código en navegador (modo demo) y en Apps Script. |
| `config.js` | **El único archivo que editas al instalar:** la URL de tu Apps Script. |
| `apps-script/Code.gs` | Backend: guarda en el Sheet, archivos en Drive, menú «KronoGrid» dentro del Sheet. |
| `apps-script/Handlers.gs` | Copia de `handlers.js` para Apps Script (se regenera con `node scripts/build.js`). |
| `plantillas/plantilla_leads.xlsx` | Formato sugerido para importar leads. |
| `dist/kronogrid-demo.html` | Demo en un solo archivo (para mostrarla sin instalar nada). |
| `tests/` | Pruebas de la lógica y del backend simulado (`node tests/test_handlers.js`, `node tests/test_appscript.js`). |

**Modo demo:** si `API_URL` está vacío en `config.js`, la app funciona sola con datos de ejemplo guardados en el navegador. Accesos: `supervisor@kronogrid.app`, `diego@kronogrid.app`, `sofia@kronogrid.app` · contraseña `demo1234`.

---

## Instalación (≈15 minutos)

### 1. Repositorio y GitHub Pages
1. Sube estos archivos a tu repositorio `kronogrid`.
2. **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save.**
3. En 1–2 minutos queda en `https://TU-USUARIO.github.io/kronogrid/` (en modo demo).

### 2. Google Sheet + Apps Script
1. Crea un Google Sheet nuevo, por ejemplo **«KronoGrid – Base»**.
2. **Extensiones → Apps Script.**
3. Reemplaza el contenido de `Código.gs` con `apps-script/Code.gs`.
4. Crea un segundo archivo de script (**+ → Secuencia de comandos**) llamado `Handlers` y pega `apps-script/Handlers.gs`.
5. Guarda. En el menú de funciones elige **`kgPrepararHojas`** → **Ejecutar** → autoriza los permisos (Sheets y Drive). Se crean las pestañas Usuarios, Sesiones, Leads, Actividad, Asistencia, Permisos, Config y Resumen.
6. **Implementar → Nueva implementación → ⚙ Aplicación web**
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
7. Copia la **URL de la aplicación web** (termina en `/exec`).

### 3. Conectar la app con el Sheet
1. En GitHub edita `config.js` y pega la URL:
   ```js
   API_URL: "https://script.google.com/macros/s/XXXXXXXX/exec",
   ```
2. Commit. GitHub Pages se actualiza en ~1 minuto.
3. Abre la app: la primera vez te pide crear la **cuenta de supervisor**.
4. En **Equipo → Dar de alta** registras a cada persona con su correo y una contraseña temporal. Al entrar, el sistema le pide crear la suya.

> **Al cambiar `Code.gs`:** Implementar → Administrar implementaciones → ✎ → Versión: *Nueva versión* → Implementar. Así la URL no cambia.

---

## Uso diario

| Necesito… | Dónde |
|---|---|
| Ver al equipo en tiempo real | Panel en vivo (se actualiza cada 30 s) |
| Cargar una base de leads | Leads → **Importar** (Excel o CSV, reconoce columnas automáticamente, reparte en partes iguales o a un agente, omite duplicados) |
| Cargar leads desde el propio Sheet | Menú **KronoGrid → Crear hoja «Carga»** → pegar → **Importar leads desde la hoja «Carga»** |
| Reasignar leads | Leads → selecciona → **Asignar** |
| Descargar información | Leads/Asistencia/Reportes → **Exportar** · Configuración → **Respaldo completo** |
| Ver todo en Sheets | Botón **Abrir Sheet** · pestaña **Resumen** (menú KronoGrid → Activar resumen automático) |
| Aprobar permisos | Permisos → Pendientes |
| Restablecer una contraseña | Equipo → Editar · o menú **KronoGrid → Restablecer contraseña** (rescate del supervisor) |

**Etapas del pipeline:** Nuevo → Contactado → Calificado → Cita agendada → Propuesta → Negociación → Ganado / Perdido.

**Asistencia:** retardo = entrada después de la hora configurada + tolerancia (Configuración). Zona horaria: Ciudad de México.

---

## Seguridad y privacidad

- Las contraseñas se guardan con hash SHA-256 iterado y sal por usuario; nunca en texto. Las columnas `passHash` y `salt` se ocultan en el Sheet.
- Cada solicitud lleva un token de sesión que vence (72 h por defecto). Un agente solo ve sus leads, su asistencia y sus permisos.
- **El código es público (GitHub Pages gratuito) pero los datos no:** viven en tu Sheet, que no compartas con nadie más.
- Los comprobantes de permisos se guardan en la carpeta de Drive **«KronoGrid · Comprobantes de permisos»**, privados para el dueño del Sheet. Para compartirlos por liga cambia `KG_COMPARTIR_COMPROBANTES` en `Code.gs`.
- Si alguien sale del equipo: Equipo → Editar → desmarcar **Usuario activo**. Su historial se conserva.

## Límites prácticos

Pensado para equipos de hasta ~30 personas y ~20,000 leads por Sheet. Cada carga lee las últimas 30,000 actividades (`KG_MAX_ACTIVIDAD`). Para más volumen, archiva la pestaña Actividad por año o migra el backend a una base de datos real; la interfaz y `handlers.js` no cambian.

## Desarrollo

```bash
node tests/test_handlers.js     # reglas del negocio
node tests/test_appscript.js    # backend con Google Sheets simulado
node scripts/build.js           # regenera Handlers.gs y la demo de un archivo
```

---

© 2026 Christian López. Todos los derechos reservados. Ver `LICENSE`.
