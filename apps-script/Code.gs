/* =====================================================================
 * KronoGrid · Backend en Google Apps Script
 * ---------------------------------------------------------------------
 * Convierte este Google Sheet en la base de datos de KronoGrid.
 * Archivos del proyecto de Apps Script:
 *   - Code.gs      (este archivo)
 *   - Handlers.gs  (copia exacta de handlers.js del repositorio)
 *
 * Implementar → Nueva implementación → Aplicación web
 *   Ejecutar como: Yo   ·   Quién tiene acceso: Cualquier usuario
 * Copia la URL que termina en /exec y pégala en config.js (API_URL).
 * ===================================================================== */

// Opcional: ID del Sheet si el script NO está creado desde el propio Sheet.
var KG_SHEET_ID = "";

// Comprobantes de permisos: false = solo el dueño del Sheet puede abrirlos (recomendado,
// pueden traer datos médicos). true = cualquiera con la liga puede verlos.
var KG_COMPARTIR_COMPROBANTES = false;

// Cuántas filas recientes de Actividad se leen en cada carga (rendimiento).
var KG_MAX_ACTIVIDAD = 30000;

var KG_READ_ONLY = { status: 1, bootstrap: 1 };

// ─────────────────────────────────────────────────────────────────────
// Web app
// ─────────────────────────────────────────────────────────────────────
function doPost(e) {
  var payload;
  try { payload = JSON.parse(e.postData.contents); }
  catch (err) { return kgJson_({ ok: false, error: "Solicitud inválida." }); }

  var lock = null;
  if (!KG_READ_ONLY[payload.action]) {
    lock = LockService.getScriptLock();
    if (!lock.tryLock(25000)) return kgJson_({ ok: false, error: "El servidor está ocupado, intenta de nuevo en unos segundos." });
  }
  try {
    var db = kgSheetDB_();
    var res = KG.dispatch(db, kgEnv_(), payload);
    if (res.ok && payload.action === "login") kgPruneSessions_(db);
    db.flush();
    return kgJson_(res);
  } catch (err) {
    return kgJson_({ ok: false, error: "Error del servidor: " + err.message });
  } finally {
    if (lock) lock.releaseLock();
  }
}

function doGet() {
  return kgJson_({ ok: true, data: { app: "KronoGrid API", version: KG.VERSION, hint: "Usa POST desde la app." } });
}

function kgJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function kgSS_() {
  return KG_SHEET_ID ? SpreadsheetApp.openById(KG_SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
}

// ─────────────────────────────────────────────────────────────────────
// Entorno: reloj, ids, archivos
// ─────────────────────────────────────────────────────────────────────
function kgEnv_() {
  return {
    now: function () { return new Date(); },
    uuid: function () { return Utilities.getUuid(); },
    sheetUrl: function () { return kgSS_().getUrl(); },
    saveFile: function (f) {
      var bytes = Utilities.base64Decode(f.data);
      var blob = Utilities.newBlob(bytes, f.mime || "application/octet-stream",
        Utilities.formatDate(new Date(), "America/Mexico_City", "yyyy-MM-dd") + " · " + (f.userName || "") + " · " + (f.name || "archivo"));
      var file = kgFolder_().createFile(blob);
      if (KG_COMPARTIR_COMPROBANTES) {
        try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
      }
      return file.getUrl();
    }
  };
}

function kgFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty("KG_FOLDER_ID");
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var folder = DriveApp.createFolder("KronoGrid · Comprobantes de permisos");
  props.setProperty("KG_FOLDER_ID", folder.getId());
  return folder;
}

// ─────────────────────────────────────────────────────────────────────
// Adaptador: Google Sheets como base de datos
// Cada pestaña = tabla; fila 1 = nombres de campo; 1a columna = llave.
// Lee cada tabla una sola vez por solicitud y escribe todo al final (flush).
// ─────────────────────────────────────────────────────────────────────
function kgSheetDB_() {
  var ss = kgSS_();
  var cache = {};

  function sheetFor(name) {
    var sh = ss.getSheetByName(name);
    if (!sh) sh = kgCreateSheet_(ss, name);
    return sh;
  }
  function cell(v) {
    if (v instanceof Date) return v.toISOString();
    return v === null || v === undefined ? "" : v;
  }
  function out(v) {
    if (v === true) return "true";
    if (v === false) return "false";
    if (v === null || v === undefined) return "";
    return typeof v === "number" ? String(v) : v;
  }
  function load(name) {
    if (cache[name]) return cache[name];
    var sh = sheetFor(name);
    var fields = KG.SCHEMA[name];
    var lastRow = sh.getLastRow(), rows = [], offset = 2;
    if (lastRow >= 2) {
      var n = lastRow - 1;
      if (name === "Actividad" && n > KG_MAX_ACTIVIDAD) { offset = lastRow - KG_MAX_ACTIVIDAD + 1; n = KG_MAX_ACTIVIDAD; }
      var vals = sh.getRange(offset, 1, n, fields.length).getValues();
      for (var i = 0; i < vals.length; i++) {
        if (vals[i][0] === "" || vals[i][0] === null) continue;
        var o = { _r: offset + i };
        for (var j = 0; j < fields.length; j++) o[fields[j]] = cell(vals[i][j]);
        rows.push(o);
      }
    }
    cache[name] = { sh: sh, fields: fields, rows: rows, appends: [], dirty: {}, rewrite: false };
    return cache[name];
  }
  function strip(o) { var c = {}; for (var k in o) if (k !== "_r") c[k] = o[k]; return c; }
  function toRow(t, o) { return t.fields.map(function (f) { return out(o[f]); }); }

  return {
    all: function (name) { return load(name).rows.map(strip); },
    insert: function (name, obj) {
      var t = load(name), o = {};
      t.fields.forEach(function (f) { o[f] = obj[f] === undefined ? "" : obj[f]; });
      t.rows.push(o); t.appends.push(o);
      return obj;
    },
    insertMany: function (name, arr) { var self = this; arr.forEach(function (o) { self.insert(name, o); }); },
    update: function (name, id, patch) {
      var t = load(name), key = t.fields[0], row = null;
      for (var i = 0; i < t.rows.length; i++) if (String(t.rows[i][key]) === String(id)) { row = t.rows[i]; break; }
      if (!row) throw new Error("Registro no encontrado en " + name);
      for (var k in patch) if (t.fields.indexOf(k) >= 0) row[k] = patch[k];
      if (row._r) t.dirty[row._r] = row;
      return strip(row);
    },
    remove: function (name, id) {
      var t = load(name), key = t.fields[0], before = t.rows.length;
      t.rows = t.rows.filter(function (r) { return String(r[key]) !== String(id); });
      t.appends = t.appends.filter(function (r) { return String(r[key]) !== String(id); });
      if (t.rows.length !== before) t.rewrite = true;
    },
    flush: function () {
      Object.keys(cache).forEach(function (name) {
        var t = cache[name], dirtyRows = Object.keys(t.dirty);
        if (name === "Actividad" && t.rewrite) t.rewrite = false; // nunca se borra actividad
        if (t.rewrite || dirtyRows.length > 25) {
          var data = t.rows.map(function (r) { return toRow(t, r); });
          var last = t.sh.getLastRow();
          if (last > 1) t.sh.getRange(2, 1, last - 1, t.fields.length).clearContent();
          if (data.length) t.sh.getRange(2, 1, data.length, t.fields.length).setValues(data);
        } else {
          dirtyRows.forEach(function (r) { t.sh.getRange(Number(r), 1, 1, t.fields.length).setValues([toRow(t, t.dirty[r])]); });
          if (t.appends.length) {
            var start = t.sh.getLastRow() + 1;
            t.sh.getRange(start, 1, t.appends.length, t.fields.length).setValues(t.appends.map(function (r) { return toRow(t, r); }));
          }
        }
      });
      SpreadsheetApp.flush();
    }
  };
}

function kgCreateSheet_(ss, name) {
  var fields = KG.SCHEMA[name];
  var sh = ss.insertSheet(name);
  sh.getRange(1, 1, 1, fields.length).setValues([fields])
    .setFontWeight("bold").setBackground("#131c2b").setFontColor("#ffffff");
  sh.setFrozenRows(1);
  // Todo como texto: evita que Sheets convierta teléfonos, fechas o ceros a la izquierda
  sh.getRange(1, 1, sh.getMaxRows(), fields.length).setNumberFormat("@");
  if (sh.getMaxColumns() > fields.length) sh.deleteColumns(fields.length + 1, sh.getMaxColumns() - fields.length);
  if (name === "Usuarios") {
    // Las columnas de contraseña se ocultan para que nadie las vea por accidente
    sh.hideColumns(fields.indexOf("passHash") + 1, 2);
  }
  return sh;
}

function kgPruneSessions_(db) {
  var now = new Date().toISOString();
  db.all("Sesiones").forEach(function (s) { if (s.expira < now) db.remove("Sesiones", s.token); });
}

// ─────────────────────────────────────────────────────────────────────
// Menú dentro del Sheet (para el supervisor)
// ─────────────────────────────────────────────────────────────────────
function onOpen() {
  SpreadsheetApp.getUi().createMenu("KronoGrid")
    .addItem("1 · Preparar hojas", "kgPrepararHojas")
    .addItem("Actualizar resumen ahora", "kgActualizarResumen")
    .addItem("Activar resumen automático (cada 15 min)", "kgActivarResumenAutomatico")
    .addSeparator()
    .addItem("Importar leads desde la hoja «Carga»", "kgImportarDesdeCarga")
    .addItem("Crear hoja «Carga» con plantilla", "kgCrearHojaCarga")
    .addSeparator()
    .addItem("Restablecer contraseña de un usuario", "kgResetPassword")
    .addToUi();
}

function kgPrepararHojas() {
  var ss = kgSS_();
  Object.keys(KG.SCHEMA).forEach(function (name) { if (!ss.getSheetByName(name)) kgCreateSheet_(ss, name); });
  var hoja1 = ss.getSheetByName("Hoja 1") || ss.getSheetByName("Sheet1");
  if (hoja1 && hoja1.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(hoja1);
  kgActualizarResumen();
  kgUiAlert_("Listo. Se crearon las hojas de KronoGrid.\n\nSiguiente paso: Implementar → Nueva implementación → Aplicación web, y pega la URL en config.js. La primera persona que entre a la app creará la cuenta de supervisor.");
}

function kgUiAlert_(msg) { try { SpreadsheetApp.getUi().alert(msg); } catch (e) { Logger.log(msg); } }

// ─────────────────────────────────────────────────────────────────────
// Hoja «Resumen» legible para el supervisor
// ─────────────────────────────────────────────────────────────────────
function kgActualizarResumen() {
  var ss = kgSS_(), db = kgSheetDB_();
  var users = db.all("Usuarios"), leads = db.all("Leads"), acts = db.all("Actividad"), att = db.all("Asistencia");
  var today = KG.localDate(new Date()), names = {};
  users.forEach(function (u) { names[u.id] = u.nombre; });

  var sh = ss.getSheetByName("Resumen") || ss.insertSheet("Resumen", 0);
  sh.clear();
  var r = 1;
  sh.getRange(r, 1).setValue("KronoGrid · Resumen al " + Utilities.formatDate(new Date(), "America/Mexico_City", "dd/MM/yyyy HH:mm")).setFontSize(14).setFontWeight("bold");
  r += 2;

  var head1 = [["Agente", "Entrada", "Salida", "Retardo", "Llamadas hoy", "Correos hoy", "Citas hoy", "Leads abiertos", "Ganados (total)"]];
  var rows1 = users.filter(function (u) { return u.activo === "true" || u.activo === true; }).map(function (u) {
    var a = acts.filter(function (x) { return x.userId === u.id && KG.localDate(new Date(x.fecha)) === today; });
    var at = att.filter(function (x) { return x.userId === u.id && x.fecha === today; })[0];
    var ld = leads.filter(function (l) { return l.asignadoA === u.id; });
    return [u.nombre,
      at ? Utilities.formatDate(new Date(at.entrada), "America/Mexico_City", "HH:mm") : "—",
      at && at.salida ? Utilities.formatDate(new Date(at.salida), "America/Mexico_City", "HH:mm") : "—",
      at ? (String(at.retardo) === "true" ? "Sí" : "No") : "—",
      a.filter(function (x) { return x.tipo === "Llamada"; }).length,
      a.filter(function (x) { return x.tipo === "Correo"; }).length,
      a.filter(function (x) { return x.resultado === "Cita agendada" || /→ Cita agendada$/.test(x.resultado); }).length,
      ld.filter(function (l) { return l.etapa !== "Ganado" && l.etapa !== "Perdido"; }).length,
      ld.filter(function (l) { return l.etapa === "Ganado"; }).length];
  });
  sh.getRange(r, 1).setValue("Equipo hoy").setFontWeight("bold"); r++;
  sh.getRange(r, 1, 1, head1[0].length).setValues(head1).setFontWeight("bold").setBackground("#E63329").setFontColor("#ffffff");
  if (rows1.length) sh.getRange(r + 1, 1, rows1.length, head1[0].length).setValues(rows1);
  r += rows1.length + 3;

  sh.getRange(r, 1).setValue("Funnel (pipeline actual)").setFontWeight("bold"); r++;
  sh.getRange(r, 1, 1, 3).setValues([["Etapa", "Leads", "Valor (MXN)"]]).setFontWeight("bold").setBackground("#E63329").setFontColor("#ffffff");
  var rows2 = KG.STAGES.map(function (s) {
    var ls = leads.filter(function (l) { return l.etapa === s; });
    return [s, ls.length, ls.reduce(function (t, l) { return t + (Number(l.valor) || 0); }, 0)];
  });
  sh.getRange(r + 1, 1, rows2.length, 3).setValues(rows2);
  sh.getRange(r + 1, 3, rows2.length, 1).setNumberFormat("$#,##0");
  r += rows2.length + 3;

  sh.getRange(r, 1).setValue("Leads por agente").setFontWeight("bold"); r++;
  var agentsHdr = ["Agente"].concat(KG.STAGES);
  sh.getRange(r, 1, 1, agentsHdr.length).setValues([agentsHdr]).setFontWeight("bold").setBackground("#E63329").setFontColor("#ffffff");
  var ids = users.map(function (u) { return u.id; }).concat([""]);
  var rows3 = ids.map(function (id) {
    return [id ? names[id] : "Sin asignar"].concat(KG.STAGES.map(function (s) {
      return leads.filter(function (l) { return (l.asignadoA || "") === id && l.etapa === s; }).length;
    }));
  });
  sh.getRange(r + 1, 1, rows3.length, agentsHdr.length).setValues(rows3);
  sh.autoResizeColumns(1, 10);
  sh.setColumnWidth(1, 190);
}

function kgActivarResumenAutomatico() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "kgActualizarResumen") ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("kgActualizarResumen").timeBased().everyMinutes(15).create();
  kgActualizarResumen();
  kgUiAlert_("Listo: la hoja «Resumen» se actualizará sola cada 15 minutos.");
}

// ─────────────────────────────────────────────────────────────────────
// Carga de leads desde el propio Sheet (pegar y ejecutar)
// ─────────────────────────────────────────────────────────────────────
var KG_CARGA_HEADERS = ["Empresa", "Contacto", "Cargo", "Correo", "Teléfono", "Giro", "Ciudad", "Empleados", "Valor", "Fuente", "Notas", "Correo del agente"];

function kgCrearHojaCarga() {
  var ss = kgSS_(), sh = ss.getSheetByName("Carga");
  if (!sh) sh = ss.insertSheet("Carga");
  sh.clear();
  sh.getRange(1, 1, 1, KG_CARGA_HEADERS.length).setValues([KG_CARGA_HEADERS]).setFontWeight("bold").setBackground("#E63329").setFontColor("#ffffff");
  sh.setFrozenRows(1);
  sh.getRange(2, 1, sh.getMaxRows() - 1, KG_CARGA_HEADERS.length).setNumberFormat("@");
  kgUiAlert_("Pega tus leads debajo de los encabezados de la hoja «Carga».\n\nSi llenas «Correo del agente», el lead se asigna a esa persona; si lo dejas vacío, se reparten en partes iguales.\n\nDespués usa KronoGrid → Importar leads desde la hoja «Carga».");
}

function kgImportarDesdeCarga() {
  var ss = kgSS_(), sh = ss.getSheetByName("Carga");
  if (!sh || sh.getLastRow() < 2) return kgUiAlert_("No hay datos en la hoja «Carga». Usa primero «Crear hoja Carga con plantilla».");
  var vals = sh.getDataRange().getDisplayValues();
  var hdr = vals[0].map(function (h) { return String(h).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim(); });
  var map = { empresa: ["empresa", "razon social", "company"], contacto: ["contacto", "nombre", "tomador de decision"], cargo: ["cargo", "puesto"],
    email: ["correo", "email", "correo electronico"], telefono: ["telefono", "celular", "tel"], giro: ["giro", "industria"], ciudad: ["ciudad"],
    empleados: ["empleados"], valor: ["valor", "monto"], fuente: ["fuente", "origen"], notas: ["notas", "comentarios"], agente: ["correo del agente", "agente"] };
  var col = {};
  Object.keys(map).forEach(function (k) { for (var i = 0; i < hdr.length; i++) if (map[k].indexOf(hdr[i]) >= 0) { col[k] = i; break; } });
  if (col.empresa === undefined && col.contacto === undefined) return kgUiAlert_("No encontré las columnas Empresa o Contacto en la fila 1.");

  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var db = kgSheetDB_(), env = kgEnv_();
    var users = db.all("Usuarios"), byEmail = {};
    users.forEach(function (u) { byEmail[String(u.email).toLowerCase()] = u.id; });
    var sup = users.filter(function (u) { return u.rol === "supervisor"; })[0];
    if (!sup) return kgUiAlert_("Primero crea la cuenta del supervisor entrando a la app.");
    var withAgent = [], rest = [];
    vals.slice(1).forEach(function (r) {
      var o = {};
      Object.keys(col).forEach(function (k) { if (k !== "agente") o[k] = r[col[k]]; });
      var ag = col.agente !== undefined ? byEmail[String(r[col.agente]).toLowerCase().trim()] : null;
      if (ag) { o.asignadoA = ag; withAgent.push(o); } else rest.push(o);
    });
    var total = { imported: 0, skipped: 0 };
    [[withAgent, "none"], [rest, "roundrobin"]].forEach(function (pair) {
      if (!pair[0].length) return;
      var res = KG.handlers.importLeads(db, env, { rows: pair[0], mode: pair[1], skipDuplicates: true, fuente: "Carga en Sheet", fileName: "Hoja Carga" }, sup);
      total.imported += res.imported; total.skipped += res.skipped;
    });
    db.flush();
    sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
    kgUiAlert_("Importados: " + total.imported + "\nOmitidos (vacíos o duplicados): " + total.skipped + "\n\nLa hoja «Carga» quedó limpia.");
  } finally { lock.releaseLock(); }
}

// ─────────────────────────────────────────────────────────────────────
// Rescate: restablecer contraseña desde el Sheet (si el supervisor la olvida)
// ─────────────────────────────────────────────────────────────────────
function kgResetPassword() {
  var ui = SpreadsheetApp.getUi();
  var r1 = ui.prompt("Restablecer contraseña", "Correo del usuario:", ui.ButtonSet.OK_CANCEL);
  if (r1.getSelectedButton() !== ui.Button.OK) return;
  var r2 = ui.prompt("Restablecer contraseña", "Nueva contraseña temporal (mínimo 8 caracteres):", ui.ButtonSet.OK_CANCEL);
  if (r2.getSelectedButton() !== ui.Button.OK) return;
  var pass = r2.getResponseText().trim();
  if (pass.length < 8) return ui.alert("Debe tener al menos 8 caracteres.");
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var db = kgSheetDB_(), email = r1.getResponseText().trim().toLowerCase(), u = null;
    db.all("Usuarios").forEach(function (x) { if (String(x.email).toLowerCase() === email) u = x; });
    if (!u) return ui.alert("No existe un usuario con ese correo.");
    var salt = Utilities.getUuid().replace(/-/g, "").slice(0, 16);
    db.update("Usuarios", u.id, { salt: salt, passHash: KG.hashPass(pass, salt), debeCambiarPass: true, activo: true });
    db.flush();
    ui.alert("Listo. " + u.nombre + " podrá entrar con esa contraseña temporal y se le pedirá cambiarla.");
  } finally { lock.releaseLock(); }
}
