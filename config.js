/* =====================================================================
 * KronoGrid · Configuración de despliegue
 * ---------------------------------------------------------------------
 * API_URL vacío  → MODO DEMO (datos de ejemplo guardados en el navegador)
 * API_URL lleno  → MODO REAL (Google Sheet vía Apps Script)
 *
 * Pega aquí la URL de tu implementación de Apps Script, la que termina en /exec
 * ===================================================================== */
window.KRONOGRID_CONFIG = {
  API_URL: "",
  // Cada cuántos segundos se actualizan los paneles automáticamente
  REFRESH_SECONDS: 30
};
