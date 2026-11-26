// Pruebas de la lógica compartida con una base en memoria
const KG = require("../handlers.js");
const crypto = require("crypto");
const assert = (c, m) => { if (!c) { console.error("FALLO:", m); process.exitCode = 1; } else console.log("ok -", m); };

function memDB() {
  const t = {}; Object.keys(KG.SCHEMA).forEach(k => t[k] = []);
  const pk = k => KG.SCHEMA[k][0];
  return {
    t,
    all: k => t[k].map(r => ({ ...r })),
    insert: (k, o) => { t[k].push({ ...o }); return o; },
    insertMany: (k, a) => a.forEach(o => t[k].push({ ...o })),
    update: (k, id, p) => { const r = t[k].find(r => String(r[pk(k)]) === String(id)); if (!r) throw new Error("no row " + id); Object.assign(r, p); return { ...r }; },
    remove: (k, id) => { t[k] = t[k].filter(r => String(r[pk(k)]) !== String(id)); }
  };
}
let clock = new Date("2026-11-26T15:05:00Z"); // 09:05 CDMX
const env = { now: () => new Date(clock), uuid: () => crypto.randomUUID(), saveFile: f => "https://drive/" + f.name, sheetUrl: () => "https://sheet" };
const db = memDB();
const call = (p) => KG.dispatch(db, env, p);

assert(KG.sha256("abc") === crypto.createHash("sha256").update("abc").digest("hex"), "sha256 correcto");
assert(KG.sha256("ñandú ✓") === crypto.createHash("sha256").update("ñandú ✓").digest("hex"), "sha256 unicode");
assert(call({ action: "status" }).data.needsSetup, "necesita setup");
const s = call({ action: "setup", nombre: "Christian", email: "A@x.com", password: "supersecreta", empresa: "KronoGrid" });
assert(s.ok, "setup " + s.error);
const sup = s.data.token;
assert(!call({ action: "setup", nombre: "B", email: "b@x.com", password: "12345678" }).ok, "no doble setup");
assert(!call({ action: "login", email: "a@x.com", password: "mala" }).ok, "login malo rechazado");
assert(call({ action: "login", email: "a@x.com", password: "supersecreta" }).ok, "login ok");
const cu = call({ action: "createUser", token: sup, nombre: "Diego", email: "diego@x.com", password: "temporal1" });
assert(cu.ok, "crear agente");
const cu2 = call({ action: "createUser", token: sup, nombre: "Manuel", email: "manuel@x.com", password: "temporal1" });
const lg = call({ action: "login", email: "diego@x.com", password: "temporal1" });
const ag = lg.data.token;
assert(lg.data.user.debeCambiarPass, "debe cambiar pass");
assert(call({ action: "logActivity", token: ag, tipo: "Llamada" }).code === "CHANGE_PASS", "bloqueado hasta cambiar pass");
assert(call({ action: "changePassword", token: ag, actual: "temporal1", nueva: "nuevaclave" }).ok, "cambio pass");
const imp = call({ action: "importLeads", token: sup, mode: "roundrobin", skipDuplicates: true, rows: [
  { empresa: "Acme", contacto: "Ana", email: "ana@acme.com", valor: "$12,000" },
  { empresa: "Beta", contacto: "Luis" }, { empresa: "Gamma" }, { empresa: "Acme", contacto: "Ana" }, {}] });
assert(imp.ok && imp.data.imported === 3 && imp.data.skipped === 2, "import " + JSON.stringify(imp));
assert(db.t.Leads[0].valor === 12000, "valor numérico");
const bA = call({ action: "bootstrap", token: ag });
assert(bA.data.leads.length === 2 || bA.data.leads.length === 1, "agente ve solo sus leads: " + bA.data.leads.length);
assert(!bA.data.users.some(u => u.email && u.id !== bA.data.user.id), "agente no ve correos de otros");
const myLead = bA.data.leads[0];
const la = call({ action: "logActivity", token: ag, leadId: myLead.id, tipo: "Llamada", resultado: "Contactado", duracionSeg: 125, proximaAccion: "2026-11-28", proximaTipo: "Llamada" });
assert(la.ok && la.data.lead.etapa === "Contactado", "llamada mueve a Contactado");
const other = db.t.Leads.find(l => l.asignadoA !== bA.data.user.id);
assert(!call({ action: "updateLead", token: ag, id: other.id, patch: { etapa: "Ganado" } }).ok, "agente no edita lead ajeno");
assert(!call({ action: "assignLeads", token: ag, ids: [myLead.id], agentId: "" }).ok, "agente no asigna");
const ci = call({ action: "checkIn", token: ag });
assert(ci.ok && ci.data.record.retardo === false, "entrada 09:05 sin retardo");
assert(!call({ action: "checkIn", token: ag }).ok, "no doble entrada");
clock = new Date("2026-11-27T00:35:00Z");
const co = call({ action: "checkOut", token: ag });
assert(co.ok && co.data.record.minutos === 570, "salida 18:35 CDMX mismo día, 570 min");
assert(!call({ action: "checkOut", token: ag }).ok, "no doble salida");
clock = new Date("2026-11-27T16:30:00Z");
assert(call({ action: "checkIn", token: ag }).data.record.retardo === true, "10:30 es retardo");
const pr = call({ action: "requestPermiso", token: ag, tipo: "Cita médica", desde: "2026-12-01", hasta: "2026-12-02", motivo: "Consulta", file: { name: "receta.pdf", mime: "application/pdf", data: "QUJD" } });
assert(pr.ok && pr.data.permiso.dias === 2 && pr.data.permiso.archivoUrl.includes("receta"), "permiso con archivo");
assert(call({ action: "reviewPermiso", token: sup, id: pr.data.permiso.id, estatus: "Aprobado" }).ok, "aprobar permiso");
assert(call({ action: "updateConfig", token: sup, patch: { metaLlamadas: 50 } }).data.config.metaLlamadas === "50", "config");
assert(call({ action: "updateUser", token: sup, id: s.data.user.id, patch: { activo: false } }).ok === false, "sup no se desactiva");
assert(call({ action: "bootstrap", token: "xx" }).code === "AUTH", "token inválido");
console.log(process.exitCode ? "\nHAY FALLOS" : "\nTodo bien");
