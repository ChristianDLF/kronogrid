// Simula Google Sheets / Apps Script para probar Code.gs + Handlers de punta a punta
const fs = require("fs"), vm = require("vm"), crypto = require("crypto");
const assert = (c, m) => { if (!c) { console.error("FALLO:", m); process.exitCode = 1; } else console.log("ok -", m); };

function mkSheet(name) {
  const grid = []; // filas de arreglos
  const sh = {
    name, grid,
    getLastRow: () => { for (let i = grid.length - 1; i >= 0; i--) if (grid[i] && grid[i].some(v => v !== "" && v != null)) return i + 1; return 0; },
    getLastColumn: () => Math.max(0, ...grid.map(r => (r || []).length)),
    getMaxRows: () => 1000, getMaxColumns: () => 26,
    deleteColumns() {}, hideColumns() {}, setFrozenRows() {}, autoResizeColumns() {}, setColumnWidth() {}, clear() { grid.length = 0; },
    getDataRange() { return sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()); },
    getRange(r, c, nr = 1, nc = 1) {
      const rng = {
        getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => ((grid[r - 1 + i] || [])[c - 1 + j] ?? ""))),
        getDisplayValues: () => rng.getValues().map(row => row.map(String)),
        setValues(v) { v.forEach((row, i) => { grid[r - 1 + i] = grid[r - 1 + i] || []; row.forEach((x, j) => { grid[r - 1 + i][c - 1 + j] = x; }); }); return rng; },
        setValue(x) { return rng.setValues([[x]]); },
        clearContent() { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) if (grid[r - 1 + i]) grid[r - 1 + i][c - 1 + j] = ""; return rng; },
        setFontWeight: () => rng, setBackground: () => rng, setFontColor: () => rng, setNumberFormat: () => rng, setFontSize: () => rng
      };
      return rng;
    }
  };
  return sh;
}
const sheets = {};
const ss = {
  getSheetByName: n => sheets[n] || null,
  insertSheet: (n) => (sheets[n] = mkSheet(n)),
  getUrl: () => "https://docs.google.com/spreadsheets/d/TEST", getSheets: () => Object.values(sheets), deleteSheet() {}
};
const files = [];
const ctx = {
  console, Logger: { log() {} },
  SpreadsheetApp: { getActiveSpreadsheet: () => ss, openById: () => ss, flush() {}, getUi: () => { throw new Error("no ui"); } },
  LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
  ContentService: { MimeType: { JSON: "json" }, createTextOutput: s => ({ setMimeType: () => ({ body: s }) }) },
  Utilities: { getUuid: () => crypto.randomUUID(), base64Decode: s => Buffer.from(s, "base64"), newBlob: (b, m, n) => ({ b, m, n }),
    formatDate: (d) => d.toISOString().slice(0, 16) },
  DriveApp: { getFolderById: () => ({ createFile: blob => { files.push(blob); return { getUrl: () => "https://drive.google.com/file/" + files.length, setSharing() {} }; } }),
    createFolder: () => ({ getId: () => "F1" }), Access: {}, Permission: {} },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => "F1", setProperty() {} }) },
  ScriptApp: { getProjectTriggers: () => [], newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create() {} }) }) }) }
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + "/../apps-script/Handlers.gs", "utf8"), ctx);
vm.runInContext(fs.readFileSync(__dirname + "/../apps-script/Code.gs", "utf8") + "\nthis.doPost=doPost;this.kgActualizarResumen=kgActualizarResumen;", ctx);

const post = (p) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(p) } }).body);

assert(post({ action: "status" }).data.needsSetup, "status: necesita setup");
assert(sheets.Usuarios && sheets.Usuarios.grid[0][0] === "id", "hoja Usuarios creada con encabezados");
const s = post({ action: "setup", nombre: "Christian", email: "a@x.com", password: "supersecreta", empresa: "KG" });
assert(s.ok, "setup " + (s.error || ""));
const sup = s.data.token;
assert(sheets.Usuarios.grid.length === 2 && sheets.Sesiones.grid.length === 2, "usuario y sesión guardados");
const lg = post({ action: "login", email: "A@X.com", password: "supersecreta" });
assert(lg.ok, "login con mayúsculas en correo");
assert(post({ action: "createUser", token: sup, nombre: "Diego", email: "d@x.com", password: "temporal1" }).ok, "crear agente");
assert(post({ action: "createUser", token: sup, nombre: "Ana", email: "ana@x.com", password: "temporal1" }).ok, "crear agente 2");
const rows = Array.from({ length: 60 }, (_, i) => ({ empresa: "Emp " + i, contacto: "C " + i, telefono: "0155" + i, valor: "1,000" }));
const imp = post({ action: "importLeads", token: sup, rows, mode: "roundrobin", skipDuplicates: true });
assert(imp.ok && imp.data.imported === 60, "importar 60 leads");
assert(sheets.Leads.grid.length === 61, "60 filas en hoja Leads");
assert(sheets.Leads.grid[1][5] === "01550", "teléfono conserva el cero inicial");
const b1 = post({ action: "bootstrap", token: sup });
assert(b1.data.leads.length === 60 && b1.data.sheetUrl.includes("spreadsheets"), "bootstrap lee de la hoja");
// asignación masiva (>25 filas → reescritura completa)
const ids = b1.data.leads.slice(0, 40).map(l => l.id);
const agId = b1.data.users.find(u => u.nombre === "Diego").id;
assert(post({ action: "assignLeads", token: sup, ids, agentId: agId }).ok, "asignar 40");
const b2 = post({ action: "bootstrap", token: sup });
assert(b2.data.leads.filter(l => l.asignadoA === agId).length >= 40, "asignación persistida");
assert(b2.data.leads.length === 60, "no se duplicaron filas tras reescritura");
// edición puntual (pocas filas → escritura por fila)
const one = b2.data.leads[45];
assert(post({ action: "updateLead", token: sup, id: one.id, patch: { etapa: "Calificado", valor: 9999 } }).ok, "editar lead");
const b3 = post({ action: "bootstrap", token: sup });
const one3 = b3.data.leads.find(l => l.id === one.id);
assert(one3.etapa === "Calificado" && Number(one3.valor) === 9999, "edición persistida");
assert(b3.data.activity.some(a => a.tipo === "Etapa"), "cambio de etapa en actividad");
// borrar
assert(post({ action: "deleteLeads", token: sup, ids: [one.id] }).ok, "borrar lead");
assert(post({ action: "bootstrap", token: sup }).data.leads.length === 59, "59 leads tras borrar");
// agente: forzar cambio, llamar, asistencia, permiso con archivo
let ag = post({ action: "login", email: "d@x.com", password: "temporal1" }).data.token;
assert(post({ action: "checkIn", token: ag }).code === "CHANGE_PASS", "agente debe cambiar pass");
assert(post({ action: "changePassword", token: ag, actual: "temporal1", nueva: "clave-nueva" }).ok, "agente cambia pass");
const ci = post({ action: "checkIn", token: ag });
assert(ci.ok, "entrada");
const ba = post({ action: "bootstrap", token: ag });
assert(typeof ba.data.users[0].activo === "boolean", "activo vuelve como booleano");
const myL = ba.data.leads[0];
const la = post({ action: "logActivity", token: ag, leadId: myL.id, tipo: "Llamada", resultado: "Contactado", duracionSeg: 95, proximaAccion: "2026-12-01", proximaTipo: "Llamada" });
assert(la.ok && la.data.lead.etapa === "Contactado", "llamada registrada y lead movido");
const co = post({ action: "checkOut", token: ag });
assert(co.ok, "salida " + (co.error || ""));
const pr = post({ action: "requestPermiso", token: ag, tipo: "Cita médica", desde: "2026-12-02", hasta: "2026-12-02", motivo: "Dentista", file: { name: "r.pdf", mime: "application/pdf", data: Buffer.from("PDF").toString("base64") } });
assert(pr.ok && pr.data.permiso.archivoUrl.includes("drive.google.com") && files.length === 1, "comprobante guardado en Drive");
assert(post({ action: "reviewPermiso", token: sup, id: pr.data.permiso.id, estatus: "Aprobado" }).ok, "supervisor aprueba");
const att = post({ action: "bootstrap", token: sup }).data.attendance;
assert(att.length === 1 && att[0].salida && String(att[0].retardo).length > 0, "asistencia persistida");
// resumen
ctx.kgActualizarResumen();
assert(sheets.Resumen && sheets.Resumen.grid.length > 10, "hoja Resumen generada");
assert(post({ action: "bootstrap", token: "nope" }).code === "AUTH", "token inválido rechazado");
console.log(process.exitCode ? "\nHAY FALLOS" : "\nTodo bien");
