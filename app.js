/* =====================================================================
 * KronoGrid · Aplicación (navegador)
 * ===================================================================== */
(function () {
"use strict";

var CFG = window.KRONOGRID_CONFIG || {};
var DEMO = !CFG.API_URL;
var REFRESH = Math.max(10, Number(CFG.REFRESH_SECONDS) || 30) * 1000;

// ─────────────────────────────────────────────────────────────────────
// Utilidades
// ─────────────────────────────────────────────────────────────────────
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function esc(v) {
  return v === null || v === undefined ? "" : String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function uuid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    var r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16);
  });
}
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }

var MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
var DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
function today() { return KG.localDate(new Date()); }
function addDays(ymd, n) {
  var d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function dayOfIso(isoStr) { return isoStr ? KG.localDate(new Date(isoStr)) : ""; }
function fDate(ymd) {
  if (!ymd) return "—";
  var p = String(ymd).slice(0, 10).split("-");
  if (p.length < 3) return esc(ymd);
  return parseInt(p[2], 10) + " " + MESES[parseInt(p[1], 10) - 1] + (p[0] !== today().slice(0, 4) ? " " + p[0] : "");
}
function fDay(ymd) {
  var d = new Date(ymd + "T12:00:00Z");
  return DIAS[d.getUTCDay()] + " " + fDate(ymd);
}
function fTime(isoStr) {
  if (!isoStr) return "—";
  var d = new Date(isoStr);
  return d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Mexico_City" });
}
function fDur(sec) {
  sec = Math.max(0, Math.round(sec || 0));
  var m = Math.floor(sec / 60), s = sec % 60;
  return m + ":" + (s < 10 ? "0" : "") + s;
}
function fHours(min) {
  min = Math.round(min || 0);
  return Math.floor(min / 60) + "h " + (min % 60 < 10 ? "0" : "") + (min % 60) + "m";
}
function ago(isoStr) {
  if (!isoStr) return "—";
  var s = (Date.now() - new Date(isoStr).getTime()) / 1000;
  if (s < 60) return "hace un momento";
  if (s < 3600) return "hace " + Math.floor(s / 60) + " min";
  if (s < 86400) return "hace " + Math.floor(s / 3600) + " h";
  return "hace " + Math.floor(s / 86400) + " d";
}
function money(n) {
  n = Number(n) || 0;
  if (n >= 1e6) return "$" + (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + "M";
  if (n >= 1e3) return "$" + Math.round(n / 1e3) + "k";
  return "$" + n.toLocaleString("es-MX");
}
function moneyFull(n) { return "$" + (Number(n) || 0).toLocaleString("es-MX", { maximumFractionDigits: 0 }); }
function initials(name) {
  var p = String(name || "?").trim().split(/\s+/);
  return ((p[0] || "?")[0] + (p[1] ? p[1][0] : "")).toUpperCase();
}
function pct(a, b) { return b ? Math.min(100, Math.round(a / b * 100)) : 0; }
function semaforo(p) { return p >= 100 ? "var(--green)" : p >= 70 ? "var(--amber)" : "var(--red)"; }
function digits(s) { return String(s || "").replace(/\D/g, ""); }
function waLink(tel) {
  var d = digits(tel); if (!d) return "";
  if (d.length === 10) d = "52" + d;
  return "https://wa.me/" + d;
}
function randPass() {
  var c = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789", s = "";
  for (var i = 0; i < 10; i++) s += c[Math.floor(Math.random() * c.length)];
  return s;
}

// ─────────────────────────────────────────────────────────────────────
// Íconos
// ─────────────────────────────────────────────────────────────────────
var ICONS = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  leads: "M4 6h16M4 12h16M4 18h10",
  kanban: "M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  phone: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  file: "M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  team: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M18 14a6 6 0 0 1 4 7",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  cog: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  logout: "M15 4h4v16h-4M10 17l5-5-5-5M15 12H3",
  plus: "M12 5v14M5 12h14",
  upload: "M12 16V4M7 9l5-5 5 5M4 17v3h16v-3",
  download: "M12 4v12M7 11l5 5 5-5M4 17v3h16v-3",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.5-4.5",
  x: "M6 6l12 12M18 6 6 18",
  check: "M5 12.5 10 17 19 7",
  mail: "M3 6h18v12H3zM3 7l9 6 9-6",
  chat: "M4 5h16v11H9l-5 4z",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  meet: "M4 7h11v10H4zM15 10l5-3v10l-5-3",
  note: "M5 4h14v16H5zM9 9h6M9 13h6",
  sheet: "M4 4h16v16H4zM4 10h16M4 15h16M10 4v16",
  menu: "M4 7h16M4 12h16M4 17h16",
  refresh: "M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  edit: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  play: "M7 4v16l13-8z",
  stop: "M6 6h12v12H6z",
  alert: "M12 3 2 20h20zM12 10v4M12 17v.5",
  in: "M10 17l5-5-5-5M15 12H3M15 4h4v16h-4",
  out: "M14 17l5-5-5-5M19 12H7M9 4H5v16h4",
  arrow: "M5 12h14M13 6l6 6-6 6",
  flag: "M5 21V4h11l-2 4 2 4H5",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01",
  paper: "M21.4 11.6 12.2 20.8a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"
};
function ic(name, size, extra) {
  return '<svg width="' + (size || 16) + '" height="' + (size || 16) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ' + (extra || "") + '><path d="' + (ICONS[name] || "") + '"/></svg>';
}
function logo(size) {
  size = size || 34;
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="#E63329"/><path d="M8.5 8.5h6v6h-6zM17.5 8.5h6v6h-6zM8.5 17.5h6v6h-6z" fill="#fff"/><circle cx="20.5" cy="20.5" r="3.6" fill="none" stroke="#fff" stroke-width="1.9"/><path d="M20.5 18.8v1.9l1.2.8" stroke="#fff" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg>';
}

var STAGE_COLOR = {
  "Nuevo": "#64748b", "Contactado": "#3b82f6", "Calificado": "#8B5CF6", "Cita agendada": "#f5a623",
  "Propuesta": "#06b6d4", "Negociación": "#ec4899", "Ganado": "#22c97e", "Perdido": "#E63329"
};
var TYPE_ICON = { "Llamada": "phone", "Correo": "mail", "WhatsApp": "chat", "LinkedIn": "link", "Reunión": "meet",
  "Nota": "note", "Etapa": "flag", "Asignación": "team", "Importación": "upload", "Sistema": "check" };
var TYPE_COLOR = { "Llamada": "#3b82f6", "Correo": "#f5a623", "WhatsApp": "#22c97e", "LinkedIn": "#06b6d4",
  "Reunión": "#8B5CF6", "Nota": "#94a3b8", "Etapa": "#ec4899", "Asignación": "#94a3b8", "Importación": "#94a3b8", "Sistema": "#64748b" };

function stageBadge(s) {
  var c = STAGE_COLOR[s] || "#64748b";
  return '<span class="badge" style="background:' + c + '22;color:' + c + ';border-color:transparent"><span class="dot" style="background:' + c + '"></span>' + esc(s) + '</span>';
}
function avatar(u, cls) {
  u = u || {};
  return '<span class="av ' + (cls || "") + '" style="background:' + esc(u.color || "#334155") + '">' + esc(initials(u.nombre)) + '</span>';
}

// ─────────────────────────────────────────────────────────────────────
// Backend demo (localStorage) — usa exactamente la misma lógica que Apps Script
// ─────────────────────────────────────────────────────────────────────
var DEMO_KEY = "kronogrid_demo_v1";
var Demo = (function () {
  var tables = null;
  function pk(t) { return KG.SCHEMA[t][0]; }
  function load() {
    var raw = lsGet(DEMO_KEY);
    if (raw) { try { tables = JSON.parse(raw); } catch (e) { tables = null; } }
    if (!tables) { tables = seed(); save(); }
  }
  function save() {
    if (!lsSet(DEMO_KEY, JSON.stringify(tables))) {
      // Si no cabe (archivos grandes), quitamos los adjuntos pesados de la demo
      (tables.Permisos || []).forEach(function (p) { if (String(p.archivoUrl).length > 200000) p.archivoUrl = ""; });
      lsSet(DEMO_KEY, JSON.stringify(tables));
    }
  }
  var db = {
    all: function (t) { return (tables[t] || []).map(function (r) { return Object.assign({}, r); }); },
    insert: function (t, o) { tables[t].push(Object.assign({}, o)); return o; },
    insertMany: function (t, arr) { arr.forEach(function (o) { tables[t].push(Object.assign({}, o)); }); },
    update: function (t, id, patch) {
      var k = pk(t), row = null;
      tables[t].forEach(function (r) { if (String(r[k]) === String(id)) row = r; });
      if (!row) throw new Error("Registro no encontrado");
      Object.assign(row, patch); return Object.assign({}, row);
    },
    remove: function (t, id) { var k = pk(t); tables[t] = tables[t].filter(function (r) { return String(r[k]) !== String(id); }); }
  };
  var env = {
    now: function () { return new Date(); },
    uuid: uuid,
    saveFile: function (f) { return "data:" + (f.mime || "application/octet-stream") + ";base64," + f.data; },
    sheetUrl: function () { return ""; }
  };
  function call(payload) {
    if (!tables) load();
    var res = KG.dispatch(db, env, payload);
    if (payload.action !== "bootstrap" && payload.action !== "status") save();
    return res;
  }
  function reset() { lsDel(DEMO_KEY); tables = null; load(); }

  // ── Datos de ejemplo
  function seed() {
    var t = {}; Object.keys(KG.SCHEMA).forEach(function (k) { t[k] = []; });
    var s = 20261126;
    function rnd() { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }
    function ri(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
    function pickR(a) { return a[Math.floor(rnd() * a.length)]; }
    var now = new Date(), tdy = KG.localDate(now);
    function at(ymd, hh, mm) { // hora local CDMX → ISO
      return new Date(ymd + "T" + (hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm + ":00-06:00").toISOString();
    }
    function mkUser(id, nombre, email, rol, puesto, color, ingreso, tel) {
      var salt = "demo" + id;
      t.Usuarios.push({ id: id, email: email, nombre: nombre, rol: rol, puesto: puesto, telefono: tel,
        fechaIngreso: ingreso, fechaNacimiento: "", direccion: "Ciudad de México", contactoEmergencia: "",
        telEmergencia: "", metaLlamadas: "", metaCorreos: "", color: color, activo: true,
        passHash: KG.hashPass("demo1234", salt), salt: salt, debeCambiarPass: false,
        creado: at(addDays(tdy, -120), 9, 0), ultimoAcceso: at(tdy, 8, 40) });
    }
    mkUser("u-sup", "Supervisor Demo", "supervisor@kronogrid.app", "supervisor", "Supervisor comercial", "#E63329", addDays(tdy, -400), "55 1000 0000");
    var agents = [
      ["u-diego", "Diego Martínez", "diego@kronogrid.app", "#8B5CF6"],
      ["u-manuel", "Manuel Ramírez", "manuel@kronogrid.app", "#3b82f6"],
      ["u-sofia", "Sofía Herrera", "sofia@kronogrid.app", "#22c97e"],
      ["u-carla", "Carla Núñez", "carla@kronogrid.app", "#f5a623"]
    ];
    agents.forEach(function (a, i) { mkUser(a[0], a[1], a[2], "agente", "Ejecutivo comercial (SDR)", a[3], addDays(tdy, -200 + i * 30), "55 2000 000" + i); });
    var agentIds = agents.map(function (a) { return a[0]; });

    var pre = ["Grupo", "Industrias", "Comercializadora", "Servicios", "Distribuidora", "Corporativo", "Logística", "Alimentos", "Constructora", "Transportes"];
    var mid = ["Altavista", "del Bajío", "Norteña", "Sierra Madre", "Cuauhtémoc", "Pacífico", "Tres Ríos", "Anáhuac", "Laguna", "Mezquital", "Volcán", "Real del Monte", "Valle Alto", "Huasteca", "Río Bravo"];
    var giros = ["Manufactura", "Logística", "Alimentos", "Construcción", "Retail", "Servicios", "Farmacéutico", "Automotriz"];
    var ciudades = ["CDMX", "Monterrey", "Guadalajara", "Querétaro", "León", "Puebla", "Mérida", "Toluca"];
    var nombres = ["Laura", "Jorge", "Patricia", "Ricardo", "Mariana", "Fernando", "Gabriela", "Roberto", "Daniela", "Alejandro", "Verónica", "Héctor"];
    var apellidos = ["Gómez", "López", "Torres", "Vargas", "Castillo", "Mendoza", "Ortega", "Rojas", "Silva", "Guerrero"];
    var cargos = ["Director de Finanzas", "Contralor", "Director Administrativo", "Gerente de Tesorería", "Director General", "Gerente de Compras"];
    var fuentes = ["Importación", "LinkedIn", "Referido", "Base propia", "Evento"];
    var stageW = [["Nuevo", 22], ["Contactado", 14], ["Calificado", 8], ["Cita agendada", 6], ["Propuesta", 5], ["Negociación", 3], ["Ganado", 4], ["Perdido", 5]];
    function pickStage() { var n = ri(1, 67), acc = 0; for (var i = 0; i < stageW.length; i++) { acc += stageW[i][1]; if (n <= acc) return stageW[i][0]; } return "Nuevo"; }
    var used = {};
    for (var i = 0; i < 64; i++) {
      var emp; do { emp = pickR(pre) + " " + pickR(mid); } while (used[emp]); used[emp] = 1;
      var nom = pickR(nombres) + " " + pickR(apellidos);
      var etapa = pickStage();
      var asign = i < 58 ? agentIds[i % agentIds.length] : "";
      var dom = emp.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]/g, "").slice(0, 18) + ".com.mx";
      var nx = "";
      if (["Ganado", "Perdido"].indexOf(etapa) < 0 && asign && rnd() < 0.75) nx = addDays(tdy, ri(-3, 9));
      var creado = at(addDays(tdy, -ri(3, 40)), ri(9, 17), ri(0, 59));
      t.Leads.push({ id: "l-" + i, empresa: emp, contacto: nom, cargo: pickR(cargos),
        email: nom.split(" ")[0].toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "") + "@" + dom,
        telefono: "55 " + ri(1000, 9999) + " " + ri(1000, 9999), giro: pickR(giros), ciudad: pickR(ciudades),
        empleados: pickR(["50-100", "100-250", "250-500", "500+"]), fuente: pickR(fuentes),
        valor: ri(4, 60) * 5000, etapa: etapa, asignadoA: asign, proximaAccion: nx,
        proximaTipo: nx ? pickR(["Llamada", "Llamada", "Correo", "Reunión"]) : "",
        notas: "", motivoPerdida: etapa === "Perdido" ? pickR(["Sin presupuesto", "Ya tiene proveedor", "No es el momento"]) : "",
        creado: creado, actualizado: at(addDays(tdy, -ri(0, 3)), ri(9, 17), ri(0, 59)), creadoPor: "u-sup" });
    }
    var results = ["Contactado", "No contesta", "No contesta", "Buzón", "Volver a llamar", "Contactado", "No contesta", "No contesta", "Buzón", "No interesado", "Número equivocado", "Volver a llamar"];
    var nowMin = now.getTime();
    for (var d = 14; d >= 0; d--) {
      var ymd = addDays(tdy, -d), dow = new Date(ymd + "T12:00:00Z").getUTCDay();
      if (dow === 0 || dow === 6) continue;
      agentIds.forEach(function (aid, ai) {
        var isToday = d === 0;
        if (isToday && aid === "u-carla") return; // Carla aún no llega hoy
        var late = rnd() < 0.18;
        var eh = late ? 9 : 8, em = late ? ri(12, 35) : ri(40, 59);
        var entrada = at(ymd, eh, em);
        var salida = isToday ? "" : at(ymd, 18, ri(0, 30));
        if (isToday && new Date(entrada).getTime() > nowMin) return;
        t.Asistencia.push({ id: "a-" + ymd + aid, userId: aid, fecha: ymd, entrada: entrada, salida: salida,
          minutos: salida ? Math.round((new Date(salida) - new Date(entrada)) / 60000) : 0,
          retardo: eh * 60 + em > 9 * 60 + 10, notaEntrada: "", notaSalida: "" });
        var myLeads = t.Leads.filter(function (l) { return l.asignadoA === aid; });
        var calls = isToday ? ri(8, 26) : ri(26, 46), mails = isToday ? ri(1, 4) : ri(3, 8);
        for (var c = 0; c < calls + mails; c++) {
          var isCall = c < calls;
          var hh = ri(9, 17), mm = ri(0, 59);
          var fecha = at(ymd, hh, mm);
          if (new Date(fecha).getTime() > nowMin) continue;
          var ld = pickR(myLeads);
          t.Actividad.push({ id: "act-" + ymd + aid + c, userId: aid, leadId: ld ? ld.id : "",
            tipo: isCall ? "Llamada" : pickR(["Correo", "Correo", "WhatsApp", "LinkedIn"]),
            resultado: isCall ? (rnd() < 0.025 ? "Cita agendada" : pickR(results)) : "Enviado", duracionSeg: isCall ? ri(15, 420) : 0,
            notas: "", fecha: fecha });
        }
      });
    }
    t.Actividad.sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; });
    t.Permisos.push({ id: "p-1", userId: "u-sofia", tipo: "Cita médica", desde: addDays(tdy, 3), hasta: addDays(tdy, 3), dias: 1,
      motivo: "Consulta de seguimiento por la mañana, me incorporo a las 12:00.", archivoNombre: "comprobante-cita.txt",
      archivoUrl: "data:text/plain;base64," + btoa("Comprobante de cita (archivo de ejemplo)"), estatus: "Pendiente",
      revisadoPor: "", comentario: "", creado: at(tdy, 8, 15), revisado: "" });
    t.Permisos.push({ id: "p-2", userId: "u-diego", tipo: "Vacaciones", desde: addDays(tdy, 20), hasta: addDays(tdy, 24), dias: 5,
      motivo: "Vacaciones de fin de año.", archivoNombre: "", archivoUrl: "", estatus: "Aprobado", revisadoPor: "u-sup",
      comentario: "Aprobado, deja tus leads calientes agendados.", creado: at(addDays(tdy, -6), 10, 2), revisado: at(addDays(tdy, -5), 9, 30) });
    t.Permisos.push({ id: "p-3", userId: "u-manuel", tipo: "Trámite", desde: addDays(tdy, -8), hasta: addDays(tdy, -8), dias: 1,
      motivo: "Trámite de licencia.", archivoNombre: "", archivoUrl: "", estatus: "Aprobado", revisadoPor: "u-sup",
      comentario: "", creado: at(addDays(tdy, -12), 11, 0), revisado: at(addDays(tdy, -12), 12, 0) });
    [["empresa", "Equipo Comercial Demo"], ["metaLlamadas", "40"], ["metaCorreos", "6"], ["horaEntrada", "09:00"],
      ["horaSalida", "18:00"], ["toleranciaMin", "10"], ["sesionHoras", "72"]].forEach(function (c) { t.Config.push({ clave: c[0], valor: c[1] }); });
    return t;
  }
  return { call: call, reset: reset };
})();

// ─────────────────────────────────────────────────────────────────────
// API
// ─────────────────────────────────────────────────────────────────────
var TOKEN_KEY = DEMO ? "kronogrid_token_demo" : "kronogrid_token";
var S = {
  token: lsGet(TOKEN_KEY) || "", d: null, view: "home", loading: true, needsSetup: false,
  f: { q: "", etapa: "", agente: "", fuente: "", sinAsignar: false, sort: "actualizado" },
  sel: {}, pipeAgent: "", repDays: 30, attDate: "", permTab: "Pendientes", dial: null, imp: null,
  drawer: null, sideOpen: false, page: 1
};

function api(action, payload) {
  var body = Object.assign({ action: action, token: S.token }, payload || {});
  var p;
  if (DEMO) {
    p = new Promise(function (res) { setTimeout(function () { res(Demo.call(body)); }, 90); });
  } else {
    p = fetch(CFG.API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body), redirect: "follow" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .catch(function (e) { return { ok: false, error: "No hay conexión con el servidor (" + e.message + ")." }; });
  }
  return p.then(function (res) {
    if (!res.ok) {
      if (res.code === "AUTH" && action !== "login") { setToken(""); S.d = null; render(); }
      var err = new Error(res.error || "Error"); err.code = res.code; throw err;
    }
    return res.data;
  });
}
function setToken(t) { S.token = t; if (t) lsSet(TOKEN_KEY, t); else lsDel(TOKEN_KEY); }

function refresh(silent) {
  if (!S.token) return Promise.resolve();
  return api("bootstrap").then(function (d) {
    S.d = d;
    if (!silent || canRerender()) render();
    else renderChrome();
  }).catch(function (e) { if (!silent) toast(e.message, true); });
}
function canRerender() {
  if ($("#layer").children.length || $("[data-dlg]")) return false;
  var a = document.activeElement;
  if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return false;
  if (S.dial && S.dial.running) return false;
  return true;
}

// ─────────────────────────────────────────────────────────────────────
// Datos derivados
// ─────────────────────────────────────────────────────────────────────
function me() { return S.d.user; }
function isSup() { return S.d && S.d.user.rol === "supervisor"; }
function U(id) { var u = null; (S.d.users || []).forEach(function (x) { if (String(x.id) === String(id)) u = x; }); return u; }
function uname(id) { var u = U(id); return u ? u.nombre : (id ? "—" : "Sin asignar"); }
function agentsList(all) {
  return (S.d.users || []).filter(function (u) { return (all || u.activo) && u.rol === "agente"; })
    .sort(function (a, b) { return a.nombre.localeCompare(b.nombre); });
}
function teamList() {
  return (S.d.users || []).filter(function (u) { return u.activo; })
    .sort(function (a, b) { return (a.rol === b.rol ? 0 : a.rol === "supervisor" ? -1 : 1) || a.nombre.localeCompare(b.nombre); });
}
function lead(id) { var l = null; S.d.leads.forEach(function (x) { if (String(x.id) === String(id)) l = x; }); return l; }
function metaL(u) { return Number((u && u.metaLlamadas) || S.d.config.metaLlamadas) || 40; }
function metaC(u) { return Number((u && u.metaCorreos) || S.d.config.metaCorreos) || 6; }
function actsOf(uid, ymd) {
  return S.d.activity.filter(function (a) {
    return (!uid || String(a.userId) === String(uid)) && (!ymd || dayOfIso(a.fecha) === ymd);
  });
}
function countType(list, tipo) { return list.filter(function (a) { return a.tipo === tipo; }).length; }
function emailsCount(list) { return list.filter(function (a) { return a.tipo === "Correo"; }).length; }
function attToday(uid) {
  var r = null, t = today();
  S.d.attendance.forEach(function (a) { if (String(a.userId) === String(uid) && a.fecha === t) r = a; });
  return r;
}
function onLeave(uid, ymd) {
  return S.d.permisos.some(function (p) {
    return String(p.userId) === String(uid) && p.estatus === "Aprobado" && p.desde <= ymd && p.hasta >= ymd;
  });
}
function myLeads() { return isSup() ? S.d.leads : S.d.leads.filter(function (l) { return String(l.asignadoA) === String(me().id); }); }
function openLead(l) { return ["Ganado", "Perdido"].indexOf(l.etapa) < 0; }
function lastActivity(uid) {
  var last = null;
  S.d.activity.forEach(function (a) {
    if (String(a.userId) === String(uid) && ["Llamada", "Correo", "WhatsApp", "LinkedIn", "Reunión", "Nota"].indexOf(a.tipo) >= 0) {
      if (!last || a.fecha > last.fecha) last = a;
    }
  });
  return last;
}
function pendingPerms() { return S.d.permisos.filter(function (p) { return p.estatus === "Pendiente"; }).length; }
// ─────────────────────────────────────────────────────────────────────
// Toast, modales, drawer
// ─────────────────────────────────────────────────────────────────────
var toastT;
function toast(msg, err) {
  var el = $("#toast"); if (el) el.remove();
  el = document.createElement("div"); el.id = "toast"; el.className = "toast" + (err ? " err" : "");
  el.textContent = msg; document.body.appendChild(el);
  clearTimeout(toastT); toastT = setTimeout(function () { el.remove(); }, err ? 4200 : 2600);
}
function modal(title, body, foot, wide) {
  $("#layer").innerHTML = '<div class="ov" data-close-ov><div class="modal ' + (wide ? "wide" : "") + '" role="dialog">' +
    '<div class="mh"><h2>' + title + '</h2><button class="btn ghost sm" data-act="close">' + ic("x") + '</button></div>' +
    '<div class="mb">' + body + '</div>' + (foot ? '<div class="mf">' + foot + '</div>' : "") + '</div></div>';
  var first = $("#layer .mb input:not([type=hidden]):not([type=checkbox]), #layer .mb textarea");
  // Foco inmediato (sin retraso) para no robar el cursor si la persona ya empezó a escribir
  if (first && window.innerWidth > 820) first.focus();
}
// Diálogo propio (reemplaza confirm/prompt, que algunos navegadores y visores bloquean)
function ask(o) {
  return new Promise(function (resolve) {
    var host = document.createElement("div");
    host.className = "ov"; host.style.zIndex = 70; host.dataset.dlg = "1";
    host.innerHTML = '<div class="modal" style="max-width:440px" role="alertdialog"><div class="mh"><h2>' + esc(o.title || "Confirmar") + '</h2></div><div class="mb">' +
      (o.text ? '<p class="muted" style="margin-bottom:' + (o.input ? "12px" : "0") + '">' + esc(o.text) + '</p>' : "") +
      (o.input ? '<textarea class="in" rows="3" placeholder="' + esc(o.placeholder || "") + '"></textarea>' : "") +
      '</div><div class="mf"><button class="btn ghost" data-r="no">' + esc(o.cancel || "Cancelar") + '</button><button class="btn ' + (o.danger ? "danger" : "pri") + '" data-r="ok">' + esc(o.ok || "Aceptar") + '</button></div></div>';
    document.body.appendChild(host);
    var ta = host.querySelector("textarea"), okB = host.querySelector("[data-r=ok]");
    (ta || okB).focus();
    function done(val) { host.remove(); document.removeEventListener("keydown", key, true); resolve(val); }
    function key(e) {
      if (e.key === "Escape") { e.stopPropagation(); done(null); }
      if (e.key === "Enter" && !ta) { e.preventDefault(); done(true); }
    }
    document.addEventListener("keydown", key, true);
    host.addEventListener("click", function (e) {
      e.stopPropagation();
      var b = e.target.closest("[data-r]");
      if (e.target === host) return done(null);
      if (!b) return;
      if (b.dataset.r === "no") return done(null);
      if (o.input && o.required && !ta.value.trim()) { ta.focus(); ta.style.borderColor = "var(--red)"; return; }
      done(o.input ? ta.value.trim() : true);
    });
  });
}
function closeLayer() { $("#layer").innerHTML = ""; S.drawer = null; S.imp = null; }
function busy(btn, on) {
  if (!btn) return;
  if (on) { btn.dataset.txt = btn.innerHTML; btn.disabled = true; btn.innerHTML = "Guardando…"; }
  else { btn.disabled = false; if (btn.dataset.txt) btn.innerHTML = btn.dataset.txt; }
}
function formData(form) {
  var o = {};
  $$("[name]", form).forEach(function (el) {
    if (el.type === "checkbox") o[el.name] = el.checked;
    else o[el.name] = el.value;
  });
  return o;
}

// ─────────────────────────────────────────────────────────────────────
// Pantallas de acceso
// ─────────────────────────────────────────────────────────────────────
function authShell(inner) {
  return (DEMO ? '<div class="demo-strip">MODO DEMO · datos de ejemplo guardados solo en este navegador</div>' : "") +
    '<div class="auth"><div class="auth-l"><div class="row">' + logo(38) + '<div><b style="font-size:20px;font-weight:800;color:var(--strong);letter-spacing:-.5px">KronoGrid</b><div class="tiny dim" style="font-weight:700;letter-spacing:.08em">CONTROL COMERCIAL</div></div></div>' +
    '<div><h2>Tu equipo de ventas, <em>medido</em> minuto a minuto.</h2><p class="muted" style="margin-top:14px;max-width:470px;font-size:15px">Llamadas, pipeline, asistencia y permisos en un solo lugar, con la información viva en tu Google Sheet.</p></div>' +
    '<div class="feat">' + [["phone", "Control de llamadas"], ["kanban", "Pipeline y funnel"], ["clock", "Entradas y salidas"], ["file", "Permisos con archivos"], ["upload", "Importación desde Excel"], ["sheet", "Respaldo en Google Sheets"]]
      .map(function (f) { return '<div><span style="color:var(--red)">' + ic(f[0]) + '</span>' + f[1] + '</div>'; }).join("") + '</div></div>' +
    '<div class="auth-r"><div class="auth-box">' + inner + '</div></div></div>';
}
function viewLogin() {
  var demo = DEMO ? '<div class="card" style="margin-top:18px;padding:14px"><div class="tiny dim strong" style="text-transform:uppercase;letter-spacing:.06em;margin-bottom:8px">Accesos de prueba · contraseña demo1234</div>' +
    '<div class="stack" style="gap:6px">' + [["supervisor@kronogrid.app", "Supervisor", "u-sup"], ["diego@kronogrid.app", "Agente · Diego", "u-diego"], ["sofia@kronogrid.app", "Agente · Sofía", "u-sofia"]]
      .map(function (x) { return '<button class="btn sm" style="justify-content:flex-start" data-act="demo-login" data-email="' + x[0] + '">' + ic("arrow", 14) + ' Entrar como ' + x[1] + '</button>'; }).join("") +
    '</div><button class="btn ghost xs" style="margin-top:8px" data-act="demo-reset">' + ic("refresh", 12) + ' Reiniciar datos de ejemplo</button></div>' : "";
  return authShell('<h1 style="font-size:24px;font-weight:800;color:var(--strong);letter-spacing:-.6px">Entrar</h1><p class="muted" style="margin:4px 0 22px">Usa el correo que te dio tu supervisor.</p>' +
    '<form data-form="login" class="stack" style="gap:14px"><div class="f"><label>Correo</label><input class="in" name="email" type="email" autocomplete="username" required></div>' +
    '<div class="f"><label>Contraseña</label><input class="in" name="password" type="password" autocomplete="current-password" required></div>' +
    '<button class="btn pri" style="padding:12px">Entrar ' + ic("arrow", 15) + '</button></form>' + demo);
}
function viewSetup() {
  return authShell('<h1 style="font-size:24px;font-weight:800;color:var(--strong);letter-spacing:-.6px">Configuración inicial</h1><p class="muted" style="margin:4px 0 22px">Crea la cuenta del supervisor. Después darás de alta a tu equipo desde el panel.</p>' +
    '<form data-form="setup" class="stack" style="gap:14px"><div class="f"><label>Nombre del equipo o empresa</label><input class="in" name="empresa" placeholder="Ej. Equipo Comercial" required></div>' +
    '<div class="f"><label>Tu nombre</label><input class="in" name="nombre" required></div>' +
    '<div class="f"><label>Tu correo</label><input class="in" name="email" type="email" required></div>' +
    '<div class="f"><label>Contraseña (mínimo 8)</label><input class="in" name="password" type="password" minlength="8" required></div>' +
    '<button class="btn pri" style="padding:12px">Crear y entrar</button></form>');
}
function viewForcePass() {
  return authShell('<h1 style="font-size:24px;font-weight:800;color:var(--strong);letter-spacing:-.6px">Crea tu contraseña</h1><p class="muted" style="margin:4px 0 22px">Hola ' + esc(me().nombre) + ', entraste con una contraseña temporal. Elige una nueva para continuar.</p>' +
    '<form data-form="force-pass" class="stack" style="gap:14px"><div class="f"><label>Contraseña temporal</label><input class="in" name="actual" type="password" required></div>' +
    '<div class="f"><label>Nueva contraseña (mínimo 8)</label><input class="in" name="nueva" type="password" minlength="8" required></div>' +
    '<div class="f"><label>Repite la nueva contraseña</label><input class="in" name="nueva2" type="password" minlength="8" required></div>' +
    '<button class="btn pri" style="padding:12px">Guardar y entrar</button><button type="button" class="btn ghost" data-act="logout">Salir</button></form>');
}

// ─────────────────────────────────────────────────────────────────────
// Estructura principal
// ─────────────────────────────────────────────────────────────────────
function navItems() {
  var sup = isSup();
  var pend = pendingPerms();
  var items = sup ? [
    ["h", "Operación"], ["home", "Panel en vivo", "home"], ["leads", "Leads", "leads"], ["pipeline", "Pipeline", "kanban"],
    ["agenda", "Agenda", "calendar"], ["dial", "Control de llamadas", "phone"],
    ["h", "Personal"], ["team", "Equipo", "team"], ["att", "Asistencia", "clock"], ["perm", "Permisos", "file", pend],
    ["h", "Análisis"], ["rep", "Reportes y funnel", "chart"], ["cfg", "Configuración", "cog"]
  ] : [
    ["h", "Mi día"], ["home", "Inicio", "home"], ["dial", "Control de llamadas", "phone"], ["leads", "Mis leads", "leads"],
    ["pipeline", "Pipeline", "kanban"], ["agenda", "Agenda", "calendar", dueCount()],
    ["h", "Personal"], ["att", "Mi asistencia", "clock"], ["perm", "Mis permisos", "file"], ["profile", "Mi perfil", "user"]
  ];
  return items;
}
function dueCount() {
  var t = today();
  return myLeads().filter(function (l) { return openLead(l) && l.proximaAccion && l.proximaAccion <= t; }).length;
}
var TITLES = { home: "", leads: "Leads", pipeline: "Pipeline", agenda: "Agenda", dial: "Control de llamadas", team: "Equipo",
  att: "Asistencia", perm: "Permisos e incidencias", rep: "Reportes y funnel", cfg: "Configuración", profile: "Mi perfil" };

function shell(content) {
  var u = me();
  var nav = navItems().map(function (n) {
    if (n[0] === "h") return '<div class="nav-h">' + n[1] + '</div>';
    return '<button class="' + (S.view === n[0] ? "on" : "") + '" data-nav="' + n[0] + '">' + ic(n[2], 17) + '<span>' + n[1] + '</span>' +
      (n[3] ? '<span class="badge red">' + n[3] + '</span>' : "") + '</button>';
  }).join("");
  var title = S.view === "home" ? (isSup() ? "Panel en vivo" : "Hola, " + esc(u.nombre.split(" ")[0])) : TITLES[S.view];
  return (DEMO ? '<div class="demo-strip">MODO DEMO · datos de ejemplo en este navegador. Conecta tu Google Sheet en config.js para usarlo en real.</div>' : "") +
    '<div class="app" style="' + (DEMO ? "height:calc(100vh - 29px)" : "") + '"><aside class="side ' + (S.sideOpen ? "open" : "") + '">' +
    '<div class="brand">' + logo(32) + '<div><b>KronoGrid</b><small>' + esc(S.d.config.empresa) + '</small></div></div>' +
    '<nav class="nav">' + nav + '</nav>' +
    '<div class="side-foot"><div class="row" style="gap:9px;flex-wrap:nowrap">' + avatar(u) + '<div style="min-width:0;flex:1"><div class="strong small ellipsis">' + esc(u.nombre) + '</div><div class="tiny dim ellipsis">' + esc(u.email) + '</div></div>' +
    '<button class="btn ghost xs" title="Salir" data-act="logout">' + ic("logout", 15) + '</button></div>' +
    (isSup() ? '<button class="btn ghost sm" style="width:100%;margin-top:8px;justify-content:flex-start" data-nav="profile">' + ic("user", 14) + ' Mi perfil</button>' : "") + '</div></aside>' +
    '<div class="main"><header class="top"><button class="btn ghost sm burger" data-act="side">' + ic("menu", 18) + '</button><h1>' + title + '</h1><div class="sp"></div>' +
    '<div id="clock-slot">' + clockWidget() + '</div>' +
    '<button class="btn ghost sm hide-m" title="Actualizar" data-act="refresh">' + ic("refresh", 15) + '</button></header>' +
    '<div class="content"><div class="wrap" id="view">' + content + '</div></div></div></div>';
}
function clockWidget() {
  var r = attToday(me().id);
  if (!r) return '<button class="btn ok sm" data-act="checkin">' + ic("in", 15) + ' Registrar entrada</button>';
  if (!r.salida) {
    var mins = (Date.now() - new Date(r.entrada).getTime()) / 60000;
    return '<div class="clock"><span class="dot" style="background:var(--green);box-shadow:0 0 0 3px rgba(34,201,126,.2)"></span><span class="small"><span class="hide-m muted">En turno desde ' + fTime(r.entrada) + ' · </span><b class="mono" id="shift-t">' + fHours(mins) + '</b></span>' +
      '<button class="btn sm" data-act="checkout">' + ic("out", 14) + ' Salida</button></div>';
  }
  return '<div class="clock" style="padding-right:12px"><span class="dot" style="background:var(--blue)"></span><span class="small muted">Jornada cerrada · <b class="mono" style="color:var(--text)">' + fHours(r.minutos) + '</b></span></div>';
}
function renderChrome() {
  var slot = $("#clock-slot"); if (slot) slot.innerHTML = clockWidget();
}

// ─────────────────────────────────────────────────────────────────────
// Vista: Panel supervisor
// ─────────────────────────────────────────────────────────────────────
function viewSupHome() {
  var t = today(), ag = agentsList();
  var tActs = actsOf(null, t);
  var calls = countType(tActs, "Llamada"), mails = emailsCount(tActs);
  var metaCalls = ag.reduce(function (s, u) { return s + metaL(u); }, 0), metaMails = ag.reduce(function (s, u) { return s + metaC(u); }, 0);
  var weekStart = addDays(t, -6);
  var citas = S.d.activity.filter(function (a) { return a.tipo === "Etapa" && /→ Cita agendada$/.test(a.resultado) && dayOfIso(a.fecha) >= weekStart; }).length +
    S.d.activity.filter(function (a) { return a.tipo === "Llamada" && a.resultado === "Cita agendada" && dayOfIso(a.fecha) >= weekStart; }).length;
  var open = S.d.leads.filter(openLead);
  var pipeVal = open.reduce(function (s, l) { return s + (Number(l.valor) || 0); }, 0);
  var present = ag.filter(function (u) { var r = attToday(u.id); return r && !r.salida; }).length;

  var rows = ag.map(function (u) {
    var a = actsOf(u.id, t), c = countType(a, "Llamada"), m = emailsCount(a), r = attToday(u.id), la = lastActivity(u.id);
    var status = onLeave(u.id, t) ? '<span class="badge purple">Permiso</span>' : !r ? '<span class="badge">Sin entrada</span>' : r.salida ? '<span class="badge blue">Salió ' + fTime(r.salida) + '</span>' : '<span class="badge green"><span class="dot" style="background:var(--green)"></span>En turno</span>';
    var pc = pct(c, metaL(u)), pm = pct(m, metaC(u));
    var citasHoy = a.filter(function (x) { return x.resultado === "Cita agendada" || /→ Cita agendada$/.test(x.resultado); }).length;
    return '<tr class="click" data-act="agent-detail" data-id="' + esc(u.id) + '"><td><div class="row" style="flex-wrap:nowrap">' + avatar(u) + '<div><div class="strong">' + esc(u.nombre) + '</div><div class="tiny dim">' + (la ? "Última actividad " + ago(la.fecha) : "Sin actividad") + '</div></div></div></td>' +
      '<td>' + status + '</td><td class="nowrap">' + (r ? fTime(r.entrada) + (r.retardo ? ' <span class="badge red">Retardo</span>' : "") : '<span class="dim">—</span>') + '</td>' +
      '<td style="min-width:150px"><div class="row small" style="justify-content:space-between;margin-bottom:5px"><b>' + c + '</b><span class="dim">/ ' + metaL(u) + '</span></div><div class="bar" style="--c:' + semaforo(pc) + '"><i style="width:' + pc + '%"></i></div></td>' +
      '<td style="min-width:120px"><div class="row small" style="justify-content:space-between;margin-bottom:5px"><b>' + m + '</b><span class="dim">/ ' + metaC(u) + '</span></div><div class="bar" style="--c:' + semaforo(pm) + '"><i style="width:' + pm + '%"></i></div></td>' +
      '<td class="center"><b>' + citasHoy + '</b></td></tr>';
  }).join("");

  var feed = S.d.activity.slice().sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; })
    .filter(function (a) { return a.tipo !== "Sistema"; }).slice(0, 14).map(feedItem).join("");

  return '<div class="grid g5" style="margin-bottom:16px">' +
    kpi("Llamadas hoy", calls, "meta equipo " + metaCalls + " · " + pct(calls, metaCalls) + "%", "var(--blue)") +
    kpi("Correos hoy", mails, "meta equipo " + metaMails + " · " + pct(mails, metaMails) + "%", "var(--amber)") +
    kpi("En turno", present + '<span class="dim" style="font-size:18px"> / ' + ag.length + '</span>', "agentes con entrada abierta", "var(--green)") +
    kpi("Citas 7 días", citas, "agendadas por el equipo", "var(--purple)") +
    kpi("Pipeline abierto", money(pipeVal), open.length + " leads activos", "var(--red)") + '</div>' +
    '<div class="grid g-main"><div class="stack"><div class="card" style="padding:0"><div class="row" style="padding:16px 18px 6px"><h3 style="margin:0">' + ic("team", 15) + ' Equipo en vivo</h3><div class="sp"></div><span class="tiny dim">Se actualiza cada ' + (REFRESH / 1000) + ' s</span></div>' +
    '<div style="overflow-x:auto"><table><thead><tr><th>Agente</th><th>Estado</th><th>Entrada</th><th>Llamadas</th><th>Correos</th><th class="center">Citas</th></tr></thead><tbody>' +
    (rows || '<tr><td colspan="6"><div class="empty"><b>Aún no tienes agentes</b>Dalos de alta en Equipo.</div></td></tr>') + '</tbody></table></div></div>' +
    '<div class="card"><h3>' + ic("chart", 15) + ' Funnel de ventas<span class="sp"></span><button class="btn ghost xs" data-nav="rep">Ver reportes ' + ic("arrow", 12) + '</button></h3>' + funnel(S.d.leads) + '</div></div>' +
    '<div class="stack"><div class="card"><h3>' + ic("flag", 15) + ' Pendientes de supervisión</h3>' + supPending() + '</div>' +
    '<div class="card"><h3>' + ic("refresh", 15) + ' Actividad reciente</h3><div class="feed">' + (feed || '<div class="empty">Sin actividad todavía.</div>') + '</div></div></div></div>';
}
function supPending() {
  var t = today();
  var perms = pendingPerms();
  var unassigned = S.d.leads.filter(function (l) { return !l.asignadoA && openLead(l); }).length;
  var overdue = S.d.leads.filter(function (l) { return openLead(l) && l.proximaAccion && l.proximaAccion < t; }).length;
  var late = agentsList().filter(function (u) { var r = attToday(u.id); return r && r.retardo; }).length;
  var missing = agentsList().filter(function (u) { return !attToday(u.id) && !onLeave(u.id, t); }).length;
  var items = [
    [perms, "solicitudes de permiso por revisar", "perm", "amber"],
    [unassigned, "leads sin asignar", "leads-unassigned", "red"],
    [overdue, "seguimientos vencidos del equipo", "agenda", "red"],
    [late, "retardos hoy", "att", "amber"],
    [missing, "agentes sin registrar entrada", "att", "blue"]
  ].filter(function (x) { return x[0] > 0; });
  if (!items.length) return '<div class="empty" style="padding:18px"><b>Todo en orden</b>No hay pendientes.</div>';
  return '<div class="stack" style="gap:8px">' + items.map(function (x) {
    return '<button class="btn" style="justify-content:flex-start;width:100%" data-nav="' + x[2] + '"><span class="badge ' + x[3] + '">' + x[0] + '</span><span class="small" style="font-weight:600">' + x[1] + '</span><span class="sp" style="flex:1"></span>' + ic("arrow", 13) + '</button>';
  }).join("") + '</div>';
}
function kpi(l, v, s, c) {
  return '<div class="kpi" style="--c:' + c + '"><div class="l">' + l + '</div><div class="v">' + v + '</div><div class="s">' + s + '</div></div>';
}
function feedItem(a) {
  var u = U(a.userId), l = a.leadId ? lead(a.leadId) : null, col = TYPE_COLOR[a.tipo] || "#94a3b8";
  var what = a.tipo === "Llamada" ? "llamó" + (l ? " a <b>" + esc(l.empresa || l.contacto) + "</b>" : "") + ' <span class="badge" style="margin-left:2px">' + esc(a.resultado) + '</span>' :
    a.tipo === "Etapa" ? "movió " + (l ? "<b>" + esc(l.empresa) + "</b> " : "") + '<span class="dim">' + esc(a.resultado) + '</span>' :
    a.tipo === "Importación" ? esc(a.resultado) :
    a.tipo === "Asignación" ? esc(a.resultado) + (l ? " · <b>" + esc(l.empresa) + "</b>" : "") :
    esc(a.tipo.toLowerCase()) + (l ? " · <b>" + esc(l.empresa || l.contacto) + "</b>" : "") + (a.resultado ? ' <span class="dim">' + esc(a.resultado) + '</span>' : "");
  return '<div class="feed-i"><span class="tl-ic" style="color:' + col + '">' + ic(TYPE_ICON[a.tipo] || "note", 13) + '</span><div style="min-width:0;flex:1"><div class="small"><b style="color:' + esc(u ? u.color : "#fff") + '">' + esc(u ? u.nombre.split(" ")[0] : "—") + '</b> ' + what + '</div><div class="tiny dim">' + ago(a.fecha) + (a.duracionSeg > 0 ? " · " + fDur(a.duracionSeg) : "") + '</div></div></div>';
}
function funnel(leads) {
  var stages = S.d.stages.filter(function (s) { return s !== "Perdido"; });
  var idx = {}; S.d.stages.forEach(function (s, i) { idx[s] = i; });
  // Leads que alcanzaron al menos cada etapa (Perdido cuenta como etapa previa no definida → solo en "Nuevo")
  var reached = stages.map(function (s) {
    return leads.filter(function (l) { return l.etapa !== "Perdido" ? idx[l.etapa] >= idx[s] : s === "Nuevo"; }).length;
  });
  var max = reached[0] || 1;
  var html = '<div class="fun">' + stages.map(function (s, i) {
    var n = reached[i], w = Math.max(4, Math.round(n / max * 100));
    var conv = i === 0 ? "100%" : (reached[i - 1] ? Math.round(n / reached[i - 1] * 100) + "%" : "—");
    var cur = leads.filter(function (l) { return l.etapa === s; }).length;
    return '<div class="fun-r"><span class="small strong">' + s + '</span><div class="fun-b" style="--c:' + STAGE_COLOR[s] + '"><i style="width:' + w + '%"></i><span>' + n + '</span></div><span class="tiny muted right">' + (i ? "conv. " + conv : "total") + ' · <span title="Actualmente en esta etapa">' + cur + ' hoy</span></span></div>';
  }).join("") + '</div>';
  var lost = leads.filter(function (l) { return l.etapa === "Perdido"; }).length;
  var won = leads.filter(function (l) { return l.etapa === "Ganado"; });
  html += '<div class="row tiny muted" style="margin-top:12px;gap:16px"><span>Ganados: <b style="color:var(--green)">' + won.length + '</b> · ' + money(won.reduce(function (s, l) { return s + (Number(l.valor) || 0); }, 0)) + '</span><span>Perdidos: <b style="color:#ff8a82">' + lost + '</b></span><span>Tasa de cierre: <b class="strong">' + (leads.length ? Math.round(won.length / leads.length * 1000) / 10 : 0) + '%</b></span></div>';
  return html;
}

// ─────────────────────────────────────────────────────────────────────
// Vista: Inicio agente
// ─────────────────────────────────────────────────────────────────────
function viewAgentHome() {
  var u = me(), t = today(), a = actsOf(u.id, t);
  var c = countType(a, "Llamada"), m = emailsCount(a), mL = metaL(u), mC = metaC(u);
  var mine = myLeads(), open = mine.filter(openLead);
  var due = open.filter(function (l) { return l.proximaAccion && l.proximaAccion <= t; })
    .sort(function (x, y) { return x.proximaAccion < y.proximaAccion ? -1 : 1; });
  var talk = a.filter(function (x) { return x.tipo === "Llamada"; }).reduce(function (s, x) { return s + Number(x.duracionSeg || 0); }, 0);
  var contact = a.filter(function (x) { return x.tipo === "Llamada" && (x.resultado === "Contactado" || x.resultado === "Cita agendada"); }).length;
  var r = attToday(u.id);
  var week = [];
  for (var i = 6; i >= 0; i--) { var dd = addDays(t, -i); week.push({ d: dd, n: countType(actsOf(u.id, dd), "Llamada") }); }
  var mx = Math.max.apply(null, week.map(function (w) { return w.n; }).concat([mL]));

  return (!r ? '<div class="card" style="margin-bottom:16px;border-color:rgba(34,201,126,.35);background:linear-gradient(90deg,rgba(34,201,126,.09),transparent)"><div class="row"><span style="color:var(--green)">' + ic("clock", 22) + '</span><div><div class="strong">Aún no registras tu entrada</div><div class="small muted">Horario: ' + esc(S.d.config.horaEntrada) + ' a ' + esc(S.d.config.horaSalida) + ' · tolerancia ' + esc(S.d.config.toleranciaMin) + ' min</div></div><div class="sp"></div><button class="btn ok" data-act="checkin">' + ic("in", 15) + ' Registrar entrada</button></div></div>' : "") +
    '<div class="grid g4" style="margin-bottom:16px">' + goalCard("Llamadas", c, mL, "var(--blue)", "phone") + goalCard("Correos", m, mC, "var(--amber)", "mail") +
    kpi("Contactos efectivos", contact, (c ? Math.round(contact / c * 100) : 0) + "% de tus llamadas", "var(--green)") +
    kpi("Tiempo en llamada", fHours(talk / 60), "hoy", "var(--purple)") + '</div>' +
    '<div class="grid g-main"><div class="stack"><div class="card"><h3>' + ic("calendar", 15) + ' Seguimientos para hoy<span class="sp"></span><span class="badge ' + (due.length ? "red" : "") + '">' + due.length + '</span></h3>' +
    (due.length ? '<div class="stack" style="gap:7px">' + due.slice(0, 8).map(function (l) {
      var late = l.proximaAccion < t;
      return '<div class="row lc" style="cursor:pointer" data-act="open-lead" data-id="' + esc(l.id) + '"><span class="tl-ic" style="color:' + (late ? "var(--red)" : "var(--amber)") + '">' + ic(TYPE_ICON[l.proximaTipo] || "phone", 13) + '</span><div style="flex:1;min-width:0"><b class="ellipsis">' + esc(l.empresa || l.contacto) + '</b><div class="tiny muted ellipsis">' + esc(l.contacto) + ' · ' + esc(l.proximaTipo || "Seguimiento") + '</div></div>' + (late ? '<span class="badge red">Vencido ' + fDate(l.proximaAccion) + '</span>' : '<span class="badge amber">Hoy</span>') + '<span class="hide-m">' + stageBadge(l.etapa) + '</span></div>';
    }).join("") + '</div>' + (due.length > 8 ? '<button class="btn ghost sm" style="margin-top:8px" data-nav="agenda">Ver los ' + due.length + ' ' + ic("arrow", 12) + '</button>' : "") :
      '<div class="empty"><b>Sin seguimientos pendientes</b>Ve a Control de llamadas para trabajar tus leads nuevos.</div>') +
    '<div class="row" style="margin-top:14px"><button class="btn pri" data-nav="dial">' + ic("phone", 15) + ' Empezar a llamar</button><button class="btn" data-act="new-lead">' + ic("plus", 15) + ' Nuevo lead</button></div></div>' +
    '<div class="card"><h3>' + ic("chart", 15) + ' Mis llamadas · últimos 7 días</h3><div class="cols">' + week.map(function (w) {
      var wk = [0, 6].indexOf(new Date(w.d + "T12:00:00Z").getUTCDay()) >= 0;
      return '<div class="c"><em>' + w.n + '</em><i style="height:' + Math.round(w.n / (mx || 1) * 100) + '%;--c:' + (wk && !w.n ? "var(--line2)" : semaforo(pct(w.n, mL))) + '"></i><small>' + DIAS[new Date(w.d + "T12:00:00Z").getUTCDay()] + '</small></div>';
    }).join("") + '</div><div class="tiny dim" style="margin-top:6px">Meta diaria: ' + mL + ' llamadas</div></div></div>' +
    '<div class="stack"><div class="card"><h3>' + ic("kanban", 15) + ' Mi pipeline</h3>' + funnel(mine) + '</div>' +
    '<div class="card"><h3>' + ic("refresh", 15) + ' Mi actividad de hoy</h3><div class="feed">' + (a.slice().reverse().filter(function (x) { return x.tipo !== "Sistema"; }).slice(0, 8).map(feedItem).join("") || '<div class="empty">Aún no registras actividad hoy.</div>') + '</div></div></div></div>';
}
function goalCard(label, n, meta, color, icon) {
  var p = pct(n, meta);
  return '<div class="kpi" style="--c:' + color + '"><div class="row" style="justify-content:space-between"><div class="l">' + label + ' hoy</div><span style="color:' + color + '">' + ic(icon, 16) + '</span></div><div class="v">' + n + '<span class="dim" style="font-size:16px;font-weight:700"> / ' + meta + '</span></div>' +
    '<div class="bar" style="margin-top:8px;--c:' + semaforo(p) + '"><i style="width:' + p + '%"></i></div><div class="s" style="margin-top:6px">' + p + '% de la meta' + (n < meta ? " · faltan " + (meta - n) : " · ¡cumplida!") + '</div></div>';
}

// ─────────────────────────────────────────────────────────────────────
// Vista: Leads
// ─────────────────────────────────────────────────────────────────────
function filteredLeads() {
  var f = S.f, q = f.q.toLowerCase().trim();
  var list = myLeads().filter(function (l) {
    if (f.etapa && l.etapa !== f.etapa) return false;
    if (isSup() && f.agente && String(l.asignadoA) !== f.agente) return false;
    if (f.sinAsignar && l.asignadoA) return false;
    if (f.fuente && l.fuente !== f.fuente) return false;
    if (q && [l.empresa, l.contacto, l.email, l.telefono, l.giro, l.ciudad, l.cargo].join(" ").toLowerCase().indexOf(q) < 0) return false;
    return true;
  });
  var k = f.sort;
  list.sort(function (a, b) {
    if (k === "empresa") return String(a.empresa).localeCompare(String(b.empresa));
    if (k === "valor") return (Number(b.valor) || 0) - (Number(a.valor) || 0);
    if (k === "proxima") return (a.proximaAccion || "9999") < (b.proximaAccion || "9999") ? -1 : 1;
    return String(a.actualizado) < String(b.actualizado) ? 1 : -1;
  });
  return list;
}
var PAGE = 50;
function viewLeads() {
  var sup = isSup(), list = filteredLeads(), t = today();
  var fuentes = {}; myLeads().forEach(function (l) { if (l.fuente) fuentes[l.fuente] = 1; });
  var pages = Math.max(1, Math.ceil(list.length / PAGE)); if (S.page > pages) S.page = pages;
  var slice = list.slice((S.page - 1) * PAGE, S.page * PAGE);
  var selN = Object.keys(S.sel).filter(function (k) { return S.sel[k]; }).length;
  var tools = '<div class="row" style="margin-bottom:14px">' +
    '<div style="position:relative;flex:1;min-width:220px;max-width:360px"><span style="position:absolute;left:11px;top:9px" class="dim">' + ic("search", 15) + '</span><input class="in" style="padding-left:34px" placeholder="Buscar empresa, contacto, correo, teléfono…" data-filter="q" value="' + esc(S.f.q) + '"></div>' +
    '<select class="in" style="width:auto" data-filter="etapa"><option value="">Todas las etapas</option>' + S.d.stages.map(function (s) { return '<option ' + (S.f.etapa === s ? "selected" : "") + '>' + s + '</option>'; }).join("") + '</select>' +
    (sup ? '<select class="in" style="width:auto" data-filter="agente"><option value="">Todos los agentes</option>' + teamList().map(function (u) { return '<option value="' + esc(u.id) + '" ' + (S.f.agente === String(u.id) ? "selected" : "") + '>' + esc(u.nombre) + '</option>'; }).join("") + '</select>' : "") +
    '<select class="in" style="width:auto" data-filter="fuente"><option value="">Todas las fuentes</option>' + Object.keys(fuentes).sort().map(function (s) { return '<option ' + (S.f.fuente === s ? "selected" : "") + '>' + esc(s) + '</option>'; }).join("") + '</select>' +
    '<select class="in" style="width:auto" data-filter="sort">' + [["actualizado", "Más recientes"], ["proxima", "Próxima acción"], ["valor", "Mayor valor"], ["empresa", "Empresa A-Z"]].map(function (o) { return '<option value="' + o[0] + '" ' + (S.f.sort === o[0] ? "selected" : "") + '>' + o[1] + '</option>'; }).join("") + '</select>' +
    (sup ? '<label class="check small"><input type="checkbox" data-filter="sinAsignar" ' + (S.f.sinAsignar ? "checked" : "") + '> Sin asignar</label>' : "") +
    '<div class="sp"></div>' +
    (sup && S.d.sheetUrl ? '<a class="btn" href="' + esc(S.d.sheetUrl) + '" target="_blank" rel="noopener">' + ic("sheet", 15) + ' Abrir Sheet</a>' : "") +
    (sup ? '<button class="btn" data-act="import">' + ic("upload", 15) + ' Importar</button><button class="btn" data-act="export-leads">' + ic("download", 15) + ' Exportar</button>' : "") +
    '<button class="btn pri" data-act="new-lead">' + ic("plus", 15) + ' Nuevo lead</button></div>';
  var bulk = sup && selN ? '<div class="card row" style="margin-bottom:12px;padding:10px 14px;border-color:rgba(230,51,41,.4)"><b class="small">' + selN + ' seleccionados</b><div class="sp"></div>' +
    '<select class="in sm" style="width:auto" id="bulk-agent"><option value="">— Quitar asignación —</option>' + agentsList().map(function (u) { return '<option value="' + esc(u.id) + '">' + esc(u.nombre) + '</option>'; }).join("") + '</select>' +
    '<button class="btn sm pri" data-act="bulk-assign">' + ic("team", 14) + ' Asignar</button><button class="btn sm danger" data-act="bulk-delete">' + ic("trash", 14) + ' Eliminar</button><button class="btn sm ghost" data-act="bulk-clear">Limpiar</button></div>' : "";
  var allSel = slice.length && slice.every(function (l) { return S.sel[l.id]; });
  var rows = slice.map(function (l) {
    var late = openLead(l) && l.proximaAccion && l.proximaAccion < t, isT = l.proximaAccion === t;
    var u = U(l.asignadoA);
    return '<tr class="click ' + (S.sel[l.id] ? "sel" : "") + '" data-act="open-lead" data-id="' + esc(l.id) + '">' +
      (sup ? '<td style="width:34px" data-stop><input type="checkbox" class="check" style="accent-color:var(--red);width:16px;height:16px" data-sel="' + esc(l.id) + '" ' + (S.sel[l.id] ? "checked" : "") + '></td>' : "") +
      '<td><div class="strong ellipsis" style="max-width:240px">' + esc(l.empresa || "—") + '</div><div class="tiny muted ellipsis" style="max-width:240px">' + esc(l.contacto) + (l.cargo ? " · " + esc(l.cargo) : "") + '</div></td>' +
      '<td>' + stageBadge(l.etapa) + '</td>' +
      (sup ? '<td class="nowrap">' + (u ? '<span class="row" style="gap:7px;flex-wrap:nowrap"><span class="dot" style="background:' + esc(u.color) + '"></span>' + esc(u.nombre) + '</span>' : '<span class="badge red">Sin asignar</span>') + '</td>' : "") +
      '<td class="hide-m"><div class="small">' + esc(l.telefono || "—") + '</div><div class="tiny dim ellipsis" style="max-width:200px">' + esc(l.email) + '</div></td>' +
      '<td class="nowrap">' + (l.proximaAccion ? '<span class="badge ' + (late ? "red" : isT ? "amber" : "") + '">' + ic(TYPE_ICON[l.proximaTipo] || "calendar", 11) + ' ' + fDate(l.proximaAccion) + '</span>' : '<span class="dim small">—</span>') + '</td>' +
      '<td class="right nowrap hide-m"><b>' + (l.valor ? money(l.valor) : '<span class="dim">—</span>') + '</b></td>' +
      '<td class="tiny dim nowrap hide-m">' + ago(l.actualizado) + '</td></tr>';
  }).join("");
  return tools + bulk + '<div class="tw"><table><thead><tr>' + (sup ? '<th><input type="checkbox" style="accent-color:var(--red);width:16px;height:16px" data-act="sel-page" ' + (allSel ? "checked" : "") + '></th>' : "") +
    '<th>Empresa / contacto</th><th>Etapa</th>' + (sup ? "<th>Asignado</th>" : "") + '<th class="hide-m">Contacto</th><th>Próxima acción</th><th class="right hide-m">Valor</th><th class="hide-m">Actualizado</th></tr></thead><tbody>' +
    (rows || '<tr><td colspan="8"><div class="empty"><b>No hay leads con estos filtros</b>' + (sup ? "Importa tu base desde Excel con el botón Importar." : "Pídele a tu supervisor que te asigne leads o crea uno nuevo.") + '</div></td></tr>') + '</tbody></table></div>' +
    '<div class="row small muted" style="margin-top:10px"><span>' + list.length + ' leads · valor ' + moneyFull(list.reduce(function (s, l) { return s + (Number(l.valor) || 0); }, 0)) + '</span><div class="sp"></div>' +
    (pages > 1 ? '<button class="btn xs" data-act="page" data-p="' + (S.page - 1) + '" ' + (S.page <= 1 ? "disabled" : "") + '>Anterior</button><span>Página ' + S.page + ' de ' + pages + '</span><button class="btn xs" data-act="page" data-p="' + (S.page + 1) + '" ' + (S.page >= pages ? "disabled" : "") + '>Siguiente</button>' : "") + '</div>';
}

// ─────────────────────────────────────────────────────────────────────
// Vista: Pipeline (kanban con arrastrar y soltar)
// ─────────────────────────────────────────────────────────────────────
function viewPipeline() {
  var sup = isSup(), t = today();
  var leads = myLeads().filter(function (l) { return !sup || !S.pipeAgent || String(l.asignadoA) === S.pipeAgent; });
  var head = '<div class="row" style="margin-bottom:14px">' + (sup ? '<select class="in" style="width:auto" data-act-change="pipe-agent"><option value="">Todo el equipo</option>' + teamList().map(function (u) { return '<option value="' + esc(u.id) + '" ' + (S.pipeAgent === String(u.id) ? "selected" : "") + '>' + esc(u.nombre) + '</option>'; }).join("") + '</select>' : "") +
    '<span class="small muted">Arrastra las tarjetas para cambiar de etapa. Toca una tarjeta para ver el detalle.</span><div class="sp"></div><button class="btn pri sm" data-act="new-lead">' + ic("plus", 14) + ' Nuevo lead</button></div>';
  var cols = S.d.stages.map(function (s) {
    var items = leads.filter(function (l) { return l.etapa === s; }).sort(function (a, b) { return (a.proximaAccion || "9") < (b.proximaAccion || "9") ? -1 : 1; });
    var val = items.reduce(function (x, l) { return x + (Number(l.valor) || 0); }, 0);
    return '<div class="col" data-stage="' + esc(s) + '"><div class="col-h" style="--c:' + STAGE_COLOR[s] + '"><div class="row" style="justify-content:space-between"><b>' + s + '</b><span class="badge">' + items.length + '</span></div><div class="tiny dim" style="margin-top:3px">' + moneyFull(val) + '</div></div>' +
      '<div class="col-b">' + items.slice(0, 120).map(function (l) {
        var u = U(l.asignadoA), late = openLead(l) && l.proximaAccion && l.proximaAccion < t;
        return '<div class="lc" draggable="true" data-lead="' + esc(l.id) + '" data-act="open-lead" data-id="' + esc(l.id) + '"><b class="ellipsis">' + esc(l.empresa || l.contacto) + '</b><div class="tiny muted ellipsis">' + esc(l.contacto) + '</div>' +
          '<div class="row" style="margin-top:8px;gap:6px">' + (l.valor ? '<span class="tiny strong">' + money(l.valor) + '</span>' : "") + '<span class="sp" style="flex:1"></span>' +
          (l.proximaAccion ? '<span class="badge ' + (late ? "red" : l.proximaAccion === t ? "amber" : "") + '" style="font-size:10px">' + fDate(l.proximaAccion) + '</span>' : "") +
          (sup && u ? '<span class="av" style="width:20px;height:20px;font-size:9px;border-radius:6px;background:' + esc(u.color) + '" title="' + esc(u.nombre) + '">' + esc(initials(u.nombre)) + '</span>' : "") + '</div></div>';
      }).join("") + (items.length > 120 ? '<div class="tiny dim center">+' + (items.length - 120) + ' más · usa la vista Leads</div>' : "") + '</div></div>';
  }).join("");
  return head + '<div class="kanban">' + cols + '</div>';
}

// ─────────────────────────────────────────────────────────────────────
// Vista: Agenda (programación de seguimientos)
// ─────────────────────────────────────────────────────────────────────
function viewAgenda() {
  var t = today(), sup = isSup();
  var list = myLeads().filter(function (l) { return openLead(l) && l.proximaAccion && (!sup || !S.pipeAgent || String(l.asignadoA) === S.pipeAgent); });
  var weekEnd = addDays(t, 7);
  var groups = [
    ["Vencidos", function (d) { return d < t; }, "red"],
    ["Hoy", function (d) { return d === t; }, "amber"],
    ["Mañana", function (d) { return d === addDays(t, 1); }, "blue"],
    ["Próximos 7 días", function (d) { return d > addDays(t, 1) && d <= weekEnd; }, "purple"],
    ["Más adelante", function (d) { return d > weekEnd; }, ""]
  ];
  var noDate = myLeads().filter(function (l) { return openLead(l) && !l.proximaAccion && (!sup || !S.pipeAgent || String(l.asignadoA) === S.pipeAgent); }).length;
  var head = '<div class="row" style="margin-bottom:14px">' + (sup ? '<select class="in" style="width:auto" data-act-change="pipe-agent"><option value="">Todo el equipo</option>' + teamList().map(function (u) { return '<option value="' + esc(u.id) + '" ' + (S.pipeAgent === String(u.id) ? "selected" : "") + '>' + esc(u.nombre) + '</option>'; }).join("") + '</select>' : "") +
    '<span class="small muted">' + noDate + ' leads abiertos sin próxima acción programada.</span></div>';
  return head + '<div class="grid g2">' + groups.map(function (g) {
    var items = list.filter(function (l) { return g[1](l.proximaAccion); }).sort(function (a, b) { return a.proximaAccion < b.proximaAccion ? -1 : 1; });
    return '<div class="card"><h3>' + (g[2] ? '<span class="dot" style="background:var(--' + g[2] + ')"></span>' : "") + g[0] + '<span class="sp"></span><span class="badge ' + g[2] + '">' + items.length + '</span></h3>' +
      (items.length ? '<div class="stack" style="gap:6px;max-height:340px;overflow-y:auto">' + items.map(function (l) {
        var u = U(l.asignadoA);
        return '<div class="row lc" style="cursor:pointer;flex-wrap:nowrap" data-act="open-lead" data-id="' + esc(l.id) + '"><span class="tl-ic" style="color:' + (TYPE_COLOR[l.proximaTipo] || "var(--muted)") + '">' + ic(TYPE_ICON[l.proximaTipo] || "calendar", 13) + '</span><div style="flex:1;min-width:0"><b class="ellipsis">' + esc(l.empresa || l.contacto) + '</b><div class="tiny muted ellipsis">' + esc(l.proximaTipo || "Seguimiento") + ' · ' + fDay(l.proximaAccion) + (sup && u ? " · " + esc(u.nombre) : "") + '</div></div>' + stageBadge(l.etapa) + '</div>';
      }).join("") + '</div>' : '<div class="empty" style="padding:16px">Nada aquí.</div>') + '</div>';
  }).join("") + '</div>';
}

// ─────────────────────────────────────────────────────────────────────
// Vista: Control de llamadas
// ─────────────────────────────────────────────────────────────────────
function callQueue() {
  var t = today(), uid = me().id;
  var mine = S.d.leads.filter(function (l) { return String(l.asignadoA) === String(uid) && openLead(l); });
  function score(l) {
    if (l.proximaAccion && l.proximaAccion < t) return 0;
    if (l.proximaAccion === t) return 1;
    if (l.etapa === "Nuevo" && !l.proximaAccion) return 2;
    if (!l.proximaAccion) return 3;
    return 4;
  }
  return mine.filter(function (l) { return score(l) < 4; })
    .sort(function (a, b) { return score(a) - score(b) || ((a.proximaAccion || "") < (b.proximaAccion || "") ? -1 : 1); });
}
function viewDial() {
  var q = callQueue(), u = me(), t = today();
  if (!S.dial || !lead(S.dial.leadId) || !openLead(lead(S.dial.leadId))) {
    S.dial = q.length ? { leadId: q[0].id, start: 0, acc: 0, running: false, result: "", tipo: "Llamada" } : null;
  }
  var a = actsOf(u.id, t), calls = a.filter(function (x) { return x.tipo === "Llamada"; });
  var c = calls.length, mL = metaL(u), p = pct(c, mL);
  var talk = calls.reduce(function (s, x) { return s + Number(x.duracionSeg || 0); }, 0);
  var left = '<div class="card" style="padding:0;display:flex;flex-direction:column;max-height:calc(100vh - 210px)"><div style="padding:14px 16px;border-bottom:1px solid var(--line)"><div class="row"><b class="strong">Cola de llamadas</b><div class="sp"></div><span class="badge">' + q.length + '</span></div><div class="tiny dim" style="margin-top:3px">Vencidos → hoy → nuevos sin contactar</div></div>' +
    '<div style="overflow-y:auto;padding:8px;display:flex;flex-direction:column;gap:5px">' + (q.map(function (l) {
      var on = S.dial && S.dial.leadId === l.id, late = l.proximaAccion && l.proximaAccion < t;
      return '<div class="lc" style="cursor:pointer;' + (on ? "border-color:var(--red);background:#22161a" : "") + '" data-act="dial-pick" data-id="' + esc(l.id) + '"><div class="row" style="flex-wrap:nowrap"><b class="ellipsis" style="flex:1">' + esc(l.empresa || l.contacto) + '</b>' + (late ? '<span class="badge red" style="font-size:10px">Vencido</span>' : l.proximaAccion === t ? '<span class="badge amber" style="font-size:10px">Hoy</span>' : '<span class="badge" style="font-size:10px">Nuevo</span>') + '</div><div class="tiny muted ellipsis">' + esc(l.contacto) + ' · ' + esc(l.telefono || "sin teléfono") + '</div></div>';
    }).join("") || '<div class="empty"><b>Cola vacía</b>No tienes llamadas pendientes. ¡Buen trabajo!</div>') + '</div></div>';

  var center;
  if (!S.dial) {
    center = '<div class="card"><div class="empty"><b>No hay leads en tu cola</b>Cuando tu supervisor te asigne leads o programes seguimientos, aparecerán aquí.</div></div>';
  } else {
    var l = lead(S.dial.leadId), d = S.dial;
    var el = d.acc + (d.running ? (Date.now() - d.start) / 1000 : 0);
    var hist = S.d.activity.filter(function (x) { return x.leadId === l.id; }).sort(function (x, y) { return x.fecha < y.fecha ? 1 : -1; }).slice(0, 4);
    center = '<div class="card" style="border-color:' + (d.running ? "rgba(230,51,41,.5)" : "var(--line)") + '"><div class="row" style="align-items:flex-start"><div style="flex:1;min-width:0"><div class="tiny dim strong" style="text-transform:uppercase;letter-spacing:.06em">' + esc(l.giro || "Lead") + (l.ciudad ? " · " + esc(l.ciudad) : "") + '</div><div style="font-size:22px;font-weight:800;color:var(--strong);letter-spacing:-.5px" class="ellipsis">' + esc(l.empresa || l.contacto) + '</div><div class="muted">' + esc(l.contacto) + (l.cargo ? " · " + esc(l.cargo) : "") + '</div></div>' + stageBadge(l.etapa) + '</div>' +
      '<div class="row" style="margin:16px 0;gap:8px">' + (l.telefono ? '<a class="btn" href="tel:' + esc(digits(l.telefono)) + '">' + ic("phone", 15) + ' ' + esc(l.telefono) + '</a>' : '<span class="badge red">Sin teléfono</span>') +
      (l.telefono ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(waLink(l.telefono)) + '">' + ic("chat", 15) + ' WhatsApp</a>' : "") + (l.email ? '<a class="btn" href="mailto:' + esc(l.email) + '">' + ic("mail", 15) + ' Correo</a>' : "") +
      '<button class="btn ghost" data-act="open-lead" data-id="' + esc(l.id) + '">' + ic("edit", 14) + ' Ficha</button></div>' +
      '<div class="row" style="padding:14px;background:var(--panel2);border-radius:12px;border:1px solid var(--line2)"><div><div class="tiny dim strong">DURACIÓN</div><div class="timer" id="dial-timer">' + fDur(el) + '</div></div><div class="sp"></div>' +
      (d.running ? '<button class="btn pri" style="padding:12px 18px" data-act="dial-stop">' + ic("stop", 15) + ' Terminar llamada</button>' : '<button class="btn ok" style="padding:12px 18px" data-act="dial-start">' + ic("play", 15) + (el ? " Continuar" : " Iniciar llamada") + '</button>') + '</div>' +
      '<div class="f" style="margin-top:16px"><label>Resultado</label><div class="res-grid">' + S.d.callResults.map(function (r) { return '<button type="button" class="' + (d.result === r ? "on" : "") + '" data-act="dial-res" data-r="' + esc(r) + '">' + esc(r) + '</button>'; }).join("") + '</div></div>' +
      '<div class="fg" style="margin-top:14px"><div class="f full"><label>Notas de la llamada</label><textarea class="in" id="dial-notes" placeholder="Qué se habló, objeciones, siguiente paso…">' + esc(d.notes || "") + '</textarea></div>' +
      '<div class="f"><label>Próximo seguimiento</label><div class="row" style="gap:5px">' + [["1", "Mañana"], ["3", "+3 días"], ["7", "+1 semana"]].map(function (x) { return '<button type="button" class="btn xs" data-act="dial-next" data-n="' + x[0] + '">' + x[1] + '</button>'; }).join("") + '</div><input class="in" type="date" id="dial-date" value="' + esc(d.next || "") + '"></div>' +
      '<div class="f"><label>Tipo / mover etapa</label><select class="in" id="dial-ntype">' + ["Llamada", "Correo", "WhatsApp", "Reunión"].map(function (x) { return '<option ' + ((d.ntype || "Llamada") === x ? "selected" : "") + '>' + x + '</option>'; }).join("") + '</select><select class="in" id="dial-stage"><option value="">Mantener: ' + esc(l.etapa) + '</option>' + S.d.stages.filter(function (s) { return s !== l.etapa; }).map(function (s) { return '<option ' + (d.stage === s ? "selected" : "") + '>' + s + '</option>'; }).join("") + '</select></div></div>' +
      '<div class="row" style="margin-top:16px"><button class="btn ghost" data-act="dial-skip">Saltar</button><div class="sp"></div><button class="btn" data-act="dial-save" data-next="0">Guardar</button><button class="btn pri" data-act="dial-save" data-next="1">Guardar y siguiente ' + ic("arrow", 15) + '</button></div>' +
      (hist.length ? '<div class="hr"></div><div class="tiny dim strong" style="margin-bottom:8px">HISTORIAL RECIENTE</div>' + hist.map(function (h) { return '<div class="small" style="padding:4px 0"><span class="dim">' + fDate(dayOfIso(h.fecha)) + ' ' + fTime(h.fecha) + '</span> · ' + esc(h.tipo) + (h.resultado ? " · <b>" + esc(h.resultado) + "</b>" : "") + (h.notas ? ' <span class="muted">— ' + esc(h.notas) + '</span>' : "") + '</div>'; }).join("") : "") + '</div>';
  }
  var log = '<div class="card" style="margin-top:16px"><h3>' + ic("phone", 15) + ' Mis llamadas de hoy<span class="sp"></span><span class="tiny dim">' + c + ' llamadas · ' + fHours(talk / 60) + ' al teléfono</span></h3>' +
    (calls.length ? '<div style="max-height:260px;overflow-y:auto"><table><thead><tr><th>Hora</th><th>Lead</th><th>Resultado</th><th class="right">Duración</th></tr></thead><tbody>' + calls.slice().reverse().map(function (x) { var l = lead(x.leadId); return '<tr><td class="mono">' + fTime(x.fecha) + '</td><td>' + esc(l ? (l.empresa || l.contacto) : "—") + '</td><td><span class="badge">' + esc(x.resultado) + '</span></td><td class="right mono">' + fDur(x.duracionSeg) + '</td></tr>'; }).join("") + '</tbody></table></div>' : '<div class="empty">Todavía no registras llamadas hoy.</div>') + '</div>';
  return '<div class="grid g3" style="margin-bottom:16px">' + goalCard("Llamadas", c, mL, "var(--blue)", "phone") +
    kpi("Contactos efectivos", calls.filter(function (x) { return x.resultado === "Contactado" || x.resultado === "Cita agendada"; }).length, "de " + c + " llamadas", "var(--green)") +
    kpi("Citas agendadas hoy", calls.filter(function (x) { return x.resultado === "Cita agendada"; }).length, "desde llamadas", "var(--purple)") + '</div>' +
    '<div class="dial">' + center + '<div>' + left + '</div></div>' + log;
}

// ─────────────────────────────────────────────────────────────────────
// Vista: Equipo
// ─────────────────────────────────────────────────────────────────────
function viewTeam() {
  var t = today(), from = addDays(t, -29);
  var users = (S.d.users || []).slice().sort(function (a, b) { return (b.activo - a.activo) || (a.rol === b.rol ? a.nombre.localeCompare(b.nombre) : a.rol === "supervisor" ? -1 : 1); });
  return '<div class="row" style="margin-bottom:14px"><span class="small muted">' + users.filter(function (u) { return u.activo; }).length + ' usuarios activos. Cada persona entra con su correo.</span><div class="sp"></div><button class="btn pri" data-act="new-user">' + ic("plus", 15) + ' Dar de alta</button></div>' +
    '<div class="tw"><table><thead><tr><th>Persona</th><th>Rol</th><th class="hide-m">Teléfono</th><th class="hide-m">Ingreso</th><th>Metas diarias</th><th class="hide-m">Llamadas 30d</th><th class="hide-m">Asistencias 30d</th><th>Estado</th><th></th></tr></thead><tbody>' +
    users.map(function (u) {
      var calls = S.d.activity.filter(function (a) { return a.userId === u.id && a.tipo === "Llamada" && dayOfIso(a.fecha) >= from; }).length;
      var att = S.d.attendance.filter(function (a) { return a.userId === u.id && a.fecha >= from; });
      var late = att.filter(function (a) { return a.retardo === true || a.retardo === "TRUE" || a.retardo === "true"; }).length;
      return '<tr class="click" data-act="agent-detail" data-id="' + esc(u.id) + '" style="' + (u.activo ? "" : "opacity:.5") + '"><td><div class="row" style="flex-wrap:nowrap">' + avatar(u) + '<div style="min-width:0"><div class="strong">' + esc(u.nombre) + '</div><div class="tiny dim">' + esc(u.email) + '</div></div></div></td>' +
        '<td>' + (u.rol === "supervisor" ? '<span class="badge red">Supervisor</span>' : '<span class="badge blue">Agente</span>') + '<div class="tiny dim" style="margin-top:3px">' + esc(u.puesto || "") + '</div></td>' +
        '<td class="hide-m small">' + esc(u.telefono || "—") + '</td><td class="hide-m small">' + fDate(u.fechaIngreso) + '</td>' +
        '<td class="small nowrap">' + (u.rol === "agente" ? metaL(u) + " llam · " + metaC(u) + " corr" : '<span class="dim">—</span>') + '</td>' +
        '<td class="hide-m"><b>' + calls + '</b></td><td class="hide-m small">' + att.length + ' días' + (late ? ' · <span style="color:#ff8a82">' + late + ' retardos</span>' : "") + '</td>' +
        '<td>' + (u.activo ? '<span class="badge green">Activo</span>' : '<span class="badge">Inactivo</span>') + (u.debeCambiarPass ? '<div class="tiny dim" style="margin-top:3px">Pass temporal</div>' : "") + '</td>' +
        '<td data-stop><button class="btn xs" data-act="edit-user" data-id="' + esc(u.id) + '">' + ic("edit", 12) + ' Editar</button></td></tr>';
    }).join("") + '</tbody></table></div>';
}

// ─────────────────────────────────────────────────────────────────────
// Vista: Asistencia
// ─────────────────────────────────────────────────────────────────────
function isTrue(v) { return v === true || v === "TRUE" || v === "true"; }
function viewAttendance() {
  var sup = isSup(), t = today();
  if (!S.attDate) S.attDate = t;
  var from = addDays(t, -29);
  var people = sup ? teamList() : [me()];
  var summary = '<div class="tw" style="margin-top:16px"><table><thead><tr><th>' + (sup ? "Persona" : "Resumen") + ' · últimos 30 días</th><th>Días asistidos</th><th>Retardos</th><th>Horas promedio</th><th>Entrada promedio</th><th>Permisos</th></tr></thead><tbody>' +
    people.map(function (u) {
      var rs = S.d.attendance.filter(function (a) { return a.userId === u.id && a.fecha >= from; });
      var closed = rs.filter(function (a) { return a.salida; });
      var avgMin = closed.length ? closed.reduce(function (s, a) { return s + Number(a.minutos || 0); }, 0) / closed.length : 0;
      var avgIn = rs.length ? rs.reduce(function (s, a) { var d = new Date(a.entrada); return s + ((d.getUTCHours() - 6 + 24) % 24) * 60 + d.getUTCMinutes(); }, 0) / rs.length : 0;
      var perms = S.d.permisos.filter(function (p) { return p.userId === u.id && p.estatus === "Aprobado" && p.hasta >= from && p.desde <= t; }).length;
      var late = rs.filter(function (a) { return isTrue(a.retardo); }).length;
      return '<tr><td><div class="row" style="flex-wrap:nowrap">' + avatar(u) + '<b>' + esc(u.nombre) + '</b></div></td><td>' + rs.length + '</td><td>' + (late ? '<span class="badge red">' + late + '</span>' : '<span class="badge green">0</span>') + '</td><td class="mono">' + (closed.length ? fHours(avgMin) : "—") + '</td><td class="mono">' + (rs.length ? Math.floor(avgIn / 60) + ":" + ("0" + Math.round(avgIn % 60)).slice(-2) : "—") + '</td><td>' + perms + '</td></tr>';
    }).join("") + '</tbody></table></div>';

  if (sup) {
    var d = S.attDate;
    var rows = teamList().map(function (u) {
      var r = null; S.d.attendance.forEach(function (a) { if (a.userId === u.id && a.fecha === d) r = a; });
      var leave = onLeave(u.id, d);
      var st = r ? (r.salida ? '<span class="badge blue">Completa</span>' : '<span class="badge green">En turno</span>') : leave ? '<span class="badge purple">Con permiso</span>' : (d < t ? '<span class="badge red">Falta</span>' : '<span class="badge">Sin entrada</span>');
      return '<tr><td><div class="row" style="flex-wrap:nowrap">' + avatar(u) + '<div><b>' + esc(u.nombre) + '</b><div class="tiny dim">' + esc(u.puesto || "") + '</div></div></div></td><td>' + st + '</td>' +
        '<td class="mono">' + (r ? fTime(r.entrada) : "—") + (r && isTrue(r.retardo) ? ' <span class="badge red">Retardo</span>' : "") + '</td><td class="mono">' + (r && r.salida ? fTime(r.salida) : "—") + '</td>' +
        '<td class="mono">' + (r ? (r.salida ? fHours(r.minutos) : fHours((Date.now() - new Date(r.entrada)) / 60000) + " ⋯") : "—") + '</td><td class="small muted">' + esc([r && r.notaEntrada, r && r.notaSalida].filter(Boolean).join(" · ")) + '</td></tr>';
    }).join("");
    return '<div class="row" style="margin-bottom:14px"><button class="btn sm" data-act="att-day" data-n="-1">‹</button><input type="date" class="in" style="width:auto" data-act-change="att-date" value="' + esc(d) + '"><button class="btn sm" data-act="att-day" data-n="1">›</button><b class="strong">' + fDay(d) + '</b><span class="small muted">· Horario ' + esc(S.d.config.horaEntrada) + '–' + esc(S.d.config.horaSalida) + ', tolerancia ' + esc(S.d.config.toleranciaMin) + ' min</span><div class="sp"></div><button class="btn" data-act="export-att">' + ic("download", 15) + ' Exportar asistencia</button></div>' +
      '<div class="tw"><table><thead><tr><th>Persona</th><th>Estado</th><th>Entrada</th><th>Salida</th><th>Horas</th><th>Notas</th></tr></thead><tbody>' + rows + '</tbody></table></div>' + summary;
  }
  var mine = S.d.attendance.filter(function (a) { return a.userId === me().id; }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; }).slice(0, 40);
  return '<div class="card row" style="margin-bottom:16px"><span class="muted">' + ic("clock", 20) + '</span><div><div class="strong">Tu horario: ' + esc(S.d.config.horaEntrada) + ' a ' + esc(S.d.config.horaSalida) + '</div><div class="small muted">Tolerancia de ' + esc(S.d.config.toleranciaMin) + ' minutos. Registra tu entrada y salida con el botón de arriba.</div></div></div>' +
    '<div class="tw"><table><thead><tr><th>Día</th><th>Entrada</th><th>Salida</th><th>Horas</th><th>Estado</th></tr></thead><tbody>' +
    (mine.map(function (r) { return '<tr><td><b>' + fDay(r.fecha) + '</b></td><td class="mono">' + fTime(r.entrada) + '</td><td class="mono">' + (r.salida ? fTime(r.salida) : "—") + '</td><td class="mono">' + (r.salida ? fHours(r.minutos) : "en curso") + '</td><td>' + (isTrue(r.retardo) ? '<span class="badge red">Retardo</span>' : '<span class="badge green">A tiempo</span>') + '</td></tr>'; }).join("") || '<tr><td colspan="5"><div class="empty">Aún no tienes registros.</div></td></tr>') + '</tbody></table></div>' + summary;
}

// ─────────────────────────────────────────────────────────────────────
// Vista: Permisos
// ─────────────────────────────────────────────────────────────────────
function permBadge(s) {
  return '<span class="badge ' + ({ Pendiente: "amber", Aprobado: "green", Rechazado: "red", Cancelado: "" }[s] || "") + '">' + esc(s) + '</span>';
}
function fileLink(p) {
  if (!p.archivoUrl) return '<span class="dim small">—</span>';
  var isData = /^data:/.test(p.archivoUrl);
  return '<a class="btn xs" href="' + esc(p.archivoUrl) + '" target="_blank" rel="noopener" ' + (isData ? 'download="' + esc(p.archivoNombre || "archivo") + '"' : "") + '>' + ic("paper", 12) + ' ' + esc((p.archivoNombre || "Archivo").slice(0, 22)) + '</a>';
}
function viewPermisos() {
  var sup = isSup();
  var list = S.d.permisos.slice().sort(function (a, b) { return a.creado < b.creado ? 1 : -1; });
  if (sup && S.permTab === "Pendientes") list = list.filter(function (p) { return p.estatus === "Pendiente"; });
  var head = '<div class="row" style="margin-bottom:14px">' + (sup ? '<div class="seg">' + ["Pendientes", "Todas"].map(function (x) { return '<button class="' + (S.permTab === x ? "on" : "") + '" data-act="perm-tab" data-t="' + x + '">' + x + (x === "Pendientes" && pendingPerms() ? " (" + pendingPerms() + ")" : "") + '</button>'; }).join("") + '</div>' : '<span class="small muted">Solicita vacaciones, incapacidades o permisos y adjunta tu comprobante.</span>') +
    '<div class="sp"></div><button class="btn pri" data-act="new-perm">' + ic("plus", 15) + ' Nueva solicitud</button></div>';
  if (!list.length) return head + '<div class="card"><div class="empty"><b>' + (sup && S.permTab === "Pendientes" ? "No hay solicitudes pendientes" : "Sin solicitudes") + '</b></div></div>';
  return head + '<div class="tw"><table><thead><tr>' + (sup ? "<th>Persona</th>" : "") + '<th>Tipo</th><th>Fechas</th><th>Motivo</th><th>Comprobante</th><th>Estatus</th><th></th></tr></thead><tbody>' +
    list.map(function (p) {
      var u = U(p.userId);
      return '<tr>' + (sup ? '<td><div class="row" style="flex-wrap:nowrap">' + avatar(u) + '<b>' + esc(u ? u.nombre : "—") + '</b></div></td>' : "") +
        '<td><b>' + esc(p.tipo) + '</b><div class="tiny dim">' + ago(p.creado) + '</div></td><td class="nowrap small">' + fDate(p.desde) + (p.hasta !== p.desde ? " → " + fDate(p.hasta) : "") + '<div class="tiny dim">' + p.dias + ' día' + (Number(p.dias) === 1 ? "" : "s") + '</div></td>' +
        '<td class="small" style="max-width:280px">' + esc(p.motivo) + (p.comentario ? '<div class="tiny" style="margin-top:4px;color:var(--amber)">' + ic("chat", 11) + ' ' + esc(p.comentario) + '</div>' : "") + '</td>' +
        '<td>' + fileLink(p) + '</td><td>' + permBadge(p.estatus) + (p.revisadoPor ? '<div class="tiny dim" style="margin-top:3px">' + esc(uname(p.revisadoPor)) + '</div>' : "") + '</td>' +
        '<td class="nowrap">' + (sup && p.estatus === "Pendiente" ? '<button class="btn xs ok" data-act="review-perm" data-id="' + esc(p.id) + '" data-s="Aprobado">' + ic("check", 12) + ' Aprobar</button> <button class="btn xs danger" data-act="review-perm" data-id="' + esc(p.id) + '" data-s="Rechazado">Rechazar</button>' :
          (!sup && p.estatus === "Pendiente" ? '<button class="btn xs ghost" data-act="cancel-perm" data-id="' + esc(p.id) + '">Cancelar</button>' : "")) + '</td></tr>';
    }).join("") + '</tbody></table></div>';
}

// ─────────────────────────────────────────────────────────────────────
// Vista: Reportes
// ─────────────────────────────────────────────────────────────────────
function viewReports() {
  var t = today(), days = S.repDays, from = addDays(t, -(days - 1));
  var acts = S.d.activity.filter(function (a) { return dayOfIso(a.fecha) >= from; });
  var calls = acts.filter(function (a) { return a.tipo === "Llamada"; });
  var series = [], n = Math.min(days, 30);
  for (var i = n - 1; i >= 0; i--) {
    var d = addDays(t, -i);
    series.push({ d: d, c: calls.filter(function (a) { return dayOfIso(a.fecha) === d; }).length });
  }
  var mx = Math.max.apply(null, series.map(function (s) { return s.c; }).concat([1]));
  var results = {}; calls.forEach(function (c) { results[c.resultado || "—"] = (results[c.resultado || "—"] || 0) + 1; });
  var resKeys = Object.keys(results).sort(function (a, b) { return results[b] - results[a]; });
  var rmx = resKeys.length ? results[resKeys[0]] : 1;
  var stageMoves = acts.filter(function (a) { return a.tipo === "Etapa"; });
  var agentRows = agentsList(true).map(function (u) {
    var my = acts.filter(function (a) { return a.userId === u.id; });
    var mc = my.filter(function (a) { return a.tipo === "Llamada"; });
    var eff = mc.filter(function (a) { return a.resultado === "Contactado" || a.resultado === "Cita agendada"; }).length;
    var citas = mc.filter(function (a) { return a.resultado === "Cita agendada"; }).length + stageMoves.filter(function (a) { return a.userId === u.id && /→ Cita agendada$/.test(a.resultado); }).length;
    var ld = S.d.leads.filter(function (l) { return l.asignadoA === u.id; });
    var won = ld.filter(function (l) { return l.etapa === "Ganado"; });
    var workdays = {}; mc.forEach(function (a) { workdays[dayOfIso(a.fecha)] = 1; });
    var wd = Object.keys(workdays).length || 1;
    return { u: u, calls: mc.length, avg: Math.round(mc.length / wd), eff: eff, effP: mc.length ? Math.round(eff / mc.length * 100) : 0, mails: emailsCount(my), citas: citas,
      leads: ld.length, open: ld.filter(openLead).length, won: won.length, wonV: won.reduce(function (s, l) { return s + (Number(l.valor) || 0); }, 0),
      talk: mc.reduce(function (s, a) { return s + Number(a.duracionSeg || 0); }, 0) };
  });
  return '<div class="row" style="margin-bottom:16px"><div class="seg">' + [7, 30, 90].map(function (x) { return '<button class="' + (S.repDays === x ? "on" : "") + '" data-act="rep-days" data-n="' + x + '">' + x + ' días</button>'; }).join("") + '</div><div class="sp"></div>' +
    '<button class="btn" data-act="export-acts">' + ic("download", 15) + ' Exportar actividad</button>' + (S.d.sheetUrl ? '<a class="btn" href="' + esc(S.d.sheetUrl) + '" target="_blank" rel="noopener">' + ic("sheet", 15) + ' Abrir Sheet</a>' : "") + '</div>' +
    '<div class="grid g4" style="margin-bottom:16px">' + kpi("Llamadas", calls.length, "en " + days + " días", "var(--blue)") +
    kpi("Contacto efectivo", (calls.length ? Math.round(calls.filter(function (a) { return a.resultado === "Contactado" || a.resultado === "Cita agendada"; }).length / calls.length * 100) : 0) + "%", "llamadas con conversación", "var(--green)") +
    kpi("Citas", agentRows.reduce(function (s, r) { return s + r.citas; }, 0), "agendadas en el periodo", "var(--purple)") +
    kpi("Correos", emailsCount(acts), "enviados", "var(--amber)") + '</div>' +
    '<div class="grid g2" style="margin-bottom:16px"><div class="card"><h3>' + ic("chart", 15) + ' Funnel de ventas (pipeline actual)</h3>' + funnel(S.d.leads) + '</div>' +
    '<div class="card"><h3>' + ic("phone", 15) + ' Llamadas por día' + (days > 30 ? " · últimos 30" : "") + '</h3><div class="cols">' + series.map(function (s) { return '<div class="c" title="' + fDay(s.d) + ': ' + s.c + '"><i style="height:' + Math.round(s.c / mx * 100) + '%"></i>' + (n <= 14 ? '<small>' + parseInt(s.d.slice(8), 10) + '</small>' : "") + '</div>'; }).join("") + '</div>' +
    '<div class="hr"></div><div class="tiny dim strong" style="margin-bottom:8px">RESULTADOS DE LLAMADAS</div><div class="stack" style="gap:6px">' + resKeys.map(function (k) { return '<div class="fun-r" style="grid-template-columns:120px 1fr 50px"><span class="small">' + esc(k) + '</span><div class="bar" style="height:10px;--c:var(--blue)"><i style="width:' + Math.round(results[k] / rmx * 100) + '%"></i></div><span class="small right strong">' + results[k] + '</span></div>'; }).join("") + '</div></div></div>' +
    '<div class="tw"><table><thead><tr><th>Agente</th><th class="right">Llamadas</th><th class="right">Prom./día</th><th class="right">Efectivas</th><th class="right">Correos</th><th class="right">Citas</th><th class="right">Leads abiertos</th><th class="right">Ganados</th><th class="right">Tiempo al tel.</th></tr></thead><tbody>' +
    agentRows.map(function (r) { return '<tr><td><div class="row" style="flex-wrap:nowrap">' + avatar(r.u) + '<b>' + esc(r.u.nombre) + '</b></div></td><td class="right strong">' + r.calls + '</td><td class="right"><span style="color:' + semaforo(pct(r.avg, metaL(r.u))) + ';font-weight:700">' + r.avg + '</span><span class="dim tiny"> / ' + metaL(r.u) + '</span></td><td class="right">' + r.eff + ' <span class="dim tiny">' + r.effP + '%</span></td><td class="right">' + r.mails + '</td><td class="right strong">' + r.citas + '</td><td class="right">' + r.open + '</td><td class="right"><b style="color:var(--green)">' + r.won + '</b> <span class="dim tiny">' + money(r.wonV) + '</span></td><td class="right mono">' + fHours(r.talk / 60) + '</td></tr>'; }).join("") + '</tbody></table></div>';
}

// ─────────────────────────────────────────────────────────────────────
// Vista: Configuración y perfil
// ─────────────────────────────────────────────────────────────────────
function viewConfig() {
  var c = S.d.config;
  return '<div class="grid g2"><form class="card" data-form="config"><h3>' + ic("cog", 15) + ' Operación</h3><div class="fg">' +
    '<div class="f full"><label>Nombre del equipo / empresa</label><input class="in" name="empresa" value="' + esc(c.empresa) + '"></div>' +
    '<div class="f"><label>Meta diaria de llamadas</label><input class="in" type="number" min="0" name="metaLlamadas" value="' + esc(c.metaLlamadas) + '"></div>' +
    '<div class="f"><label>Meta diaria de correos</label><input class="in" type="number" min="0" name="metaCorreos" value="' + esc(c.metaCorreos) + '"></div>' +
    '<div class="f"><label>Hora de entrada</label><input class="in" type="time" name="horaEntrada" value="' + esc(c.horaEntrada) + '"></div>' +
    '<div class="f"><label>Hora de salida</label><input class="in" type="time" name="horaSalida" value="' + esc(c.horaSalida) + '"></div>' +
    '<div class="f"><label>Tolerancia de retardo (min)</label><input class="in" type="number" min="0" name="toleranciaMin" value="' + esc(c.toleranciaMin) + '"></div>' +
    '<div class="f"><label>Duración de sesión (horas)</label><input class="in" type="number" min="1" name="sesionHoras" value="' + esc(c.sesionHoras) + '"></div></div>' +
    '<p class="tiny dim" style="margin-top:10px">Las metas individuales de cada agente (en Equipo) tienen prioridad sobre estas.</p><div class="row" style="margin-top:14px"><div class="sp"></div><button class="btn pri">Guardar cambios</button></div></form>' +
    '<div class="stack"><div class="card"><h3>' + ic("sheet", 15) + ' Conexión de datos</h3>' +
    (DEMO ? '<p class="small muted">Estás en <b class="strong">modo demo</b>: los datos viven solo en este navegador. Para usarlo en real, publica el Apps Script de tu Google Sheet y pega la URL en <span class="mono">config.js</span> (instrucciones en el README).</p><button class="btn danger sm" style="margin-top:12px" data-act="demo-reset">' + ic("refresh", 13) + ' Reiniciar datos de ejemplo</button>' :
      '<p class="small muted">Conectado a Google Sheets vía Apps Script. Cada pestaña del Sheet es una tabla: Usuarios, Leads, Actividad, Asistencia, Permisos y Config. Los comprobantes se guardan en una carpeta de Google Drive.</p>' + (S.d.sheetUrl ? '<a class="btn" style="margin-top:12px" href="' + esc(S.d.sheetUrl) + '" target="_blank" rel="noopener">' + ic("sheet", 15) + ' Abrir Google Sheet</a>' : "")) + '</div>' +
    '<div class="card"><h3>' + ic("download", 15) + ' Exportaciones</h3><div class="stack" style="gap:8px"><button class="btn" style="justify-content:flex-start" data-act="export-leads">' + ic("leads", 15) + ' Leads (Excel)</button><button class="btn" style="justify-content:flex-start" data-act="export-acts">' + ic("phone", 15) + ' Actividad y llamadas (Excel)</button><button class="btn" style="justify-content:flex-start" data-act="export-att">' + ic("clock", 15) + ' Asistencia (Excel)</button><button class="btn" style="justify-content:flex-start" data-act="export-all">' + ic("sheet", 15) + ' Respaldo completo (Excel, todas las tablas)</button></div></div>' +
    '<div class="card tiny dim">KronoGrid v' + KG.VERSION + ' · ' + (DEMO ? "modo demo" : "modo Google Sheets") + '</div></div></div>';
}
function viewProfile() {
  var u = me(), t = today(), from = addDays(t, -29);
  var calls = S.d.activity.filter(function (a) { return a.userId === u.id && a.tipo === "Llamada" && dayOfIso(a.fecha) >= from; }).length;
  var att = S.d.attendance.filter(function (a) { return a.userId === u.id && a.fecha >= from; });
  return '<div class="grid g-main"><form class="card" data-form="profile"><div class="row" style="margin-bottom:18px">' + avatar(u, "lg") + '<div><div style="font-size:19px;font-weight:800;color:var(--strong)">' + esc(u.nombre) + '</div><div class="small muted">' + esc(u.puesto || "") + ' · ' + (u.rol === "supervisor" ? "Supervisor" : "Agente") + '</div><div class="tiny dim">' + esc(u.email) + ' · desde ' + fDate(u.fechaIngreso) + '</div></div></div>' +
    '<h3>' + ic("user", 15) + ' Información personal</h3><div class="fg">' +
    '<div class="f full"><label>Nombre completo</label><input class="in" name="nombre" value="' + esc(u.nombre) + '" required></div>' +
    '<div class="f"><label>Teléfono</label><input class="in" name="telefono" value="' + esc(u.telefono) + '"></div>' +
    '<div class="f"><label>Fecha de nacimiento</label><input class="in" type="date" name="fechaNacimiento" value="' + esc(u.fechaNacimiento) + '"></div>' +
    '<div class="f full"><label>Dirección</label><input class="in" name="direccion" value="' + esc(u.direccion) + '"></div>' +
    '<div class="f"><label>Contacto de emergencia</label><input class="in" name="contactoEmergencia" value="' + esc(u.contactoEmergencia) + '"></div>' +
    '<div class="f"><label>Teléfono de emergencia</label><input class="in" name="telEmergencia" value="' + esc(u.telEmergencia) + '"></div></div>' +
    '<div class="row" style="margin-top:16px"><div class="sp"></div><button class="btn pri">Guardar perfil</button></div></form>' +
    '<div class="stack"><div class="grid g2">' + kpi("Llamadas 30d", calls, "registradas", "var(--blue)") + kpi("Asistencias 30d", att.length, att.filter(function (a) { return isTrue(a.retardo); }).length + " retardos", "var(--green)") + '</div>' +
    '<form class="card" data-form="password"><h3>' + ic("cog", 15) + ' Cambiar contraseña</h3><div class="stack" style="gap:12px"><div class="f"><label>Contraseña actual</label><input class="in" type="password" name="actual" required></div><div class="f"><label>Nueva (mínimo 8)</label><input class="in" type="password" name="nueva" minlength="8" required></div><div class="f"><label>Repite la nueva</label><input class="in" type="password" name="nueva2" minlength="8" required></div></div><div class="row" style="margin-top:14px"><div class="sp"></div><button class="btn">Actualizar contraseña</button></div></form></div></div>';
}

// ─────────────────────────────────────────────────────────────────────
// Drawer: ficha del lead
// ─────────────────────────────────────────────────────────────────────
function openLeadDrawer(id) {
  var l = lead(id); if (!l) return;
  S.drawer = id;
  var sup = isSup(), t = today();
  var hist = S.d.activity.filter(function (a) { return a.leadId === id; }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
  var u = U(l.asignadoA);
  $("#layer").innerHTML = '<div class="drawer-ov" data-act="close"></div><aside class="drawer"><div class="mh"><div style="flex:1;min-width:0"><div class="tiny dim strong" style="text-transform:uppercase;letter-spacing:.06em">' + esc(l.fuente || "Lead") + ' · creado ' + fDate(dayOfIso(l.creado)) + '</div><h2 class="ellipsis" style="font-size:18px">' + esc(l.empresa || l.contacto) + '</h2></div>' + stageBadge(l.etapa) + '<button class="btn ghost sm" data-act="close">' + ic("x") + '</button></div>' +
    '<div class="mb" style="flex:1">' +
    '<div class="row" style="gap:7px;margin-bottom:16px">' + (l.telefono ? '<a class="btn sm" href="tel:' + esc(digits(l.telefono)) + '">' + ic("phone", 14) + ' Llamar</a><a class="btn sm" target="_blank" rel="noopener" href="' + esc(waLink(l.telefono)) + '">' + ic("chat", 14) + ' WhatsApp</a>' : "") + (l.email ? '<a class="btn sm" href="mailto:' + esc(l.email) + '">' + ic("mail", 14) + ' Correo</a>' : "") +
    (String(l.asignadoA) === String(me().id) && openLead(l) ? '<button class="btn sm pri" data-act="dial-this" data-id="' + esc(l.id) + '">' + ic("play", 13) + ' Control de llamada</button>' : "") + '</div>' +
    '<div class="card" style="padding:14px;margin-bottom:14px"><div class="fg"><div class="f"><label>Etapa</label><select class="in" data-lead-field="etapa">' + S.d.stages.map(function (s) { return '<option ' + (l.etapa === s ? "selected" : "") + '>' + s + '</option>'; }).join("") + '</select></div>' +
    (sup ? '<div class="f"><label>Asignado a</label><select class="in" data-lead-field="asignadoA"><option value="">Sin asignar</option>' + teamList().map(function (x) { return '<option value="' + esc(x.id) + '" ' + (String(l.asignadoA) === String(x.id) ? "selected" : "") + '>' + esc(x.nombre) + '</option>'; }).join("") + '</select></div>' : '<div class="f"><label>Asignado a</label><div class="in" style="opacity:.7">' + esc(u ? u.nombre : "—") + '</div></div>') +
    '<div class="f"><label>Próxima acción</label><input class="in" type="date" data-lead-field="proximaAccion" value="' + esc(l.proximaAccion) + '"></div>' +
    '<div class="f"><label>Tipo de acción</label><select class="in" data-lead-field="proximaTipo"><option value="">—</option>' + ["Llamada", "Correo", "WhatsApp", "Reunión", "LinkedIn"].map(function (x) { return '<option ' + (l.proximaTipo === x ? "selected" : "") + '>' + x + '</option>'; }).join("") + '</select></div>' +
    (l.etapa === "Perdido" ? '<div class="f full"><label>Motivo de pérdida</label><input class="in" data-lead-field="motivoPerdida" value="' + esc(l.motivoPerdida) + '" placeholder="Sin presupuesto, ya tiene proveedor…"></div>' : "") + '</div>' +
    (l.proximaAccion && l.proximaAccion < t && openLead(l) ? '<div class="small" style="color:#ff8a82;margin-top:10px">' + ic("alert", 13) + ' Seguimiento vencido desde ' + fDate(l.proximaAccion) + '</div>' : "") + '</div>' +
    '<form class="card" style="padding:14px;margin-bottom:14px" data-form="quick-act" data-id="' + esc(l.id) + '"><h3 style="margin-bottom:10px">' + ic("plus", 14) + ' Registrar actividad</h3><div class="fg"><div class="f"><label>Tipo</label><select class="in" name="tipo" data-act-change="qa-type">' + S.d.activityTypes.map(function (x) { return '<option>' + x + '</option>'; }).join("") + '</select></div>' +
    '<div class="f"><label>Resultado</label><select class="in" name="resultado" id="qa-res">' + S.d.callResults.map(function (x) { return '<option>' + x + '</option>'; }).join("") + '</select></div>' +
    '<div class="f full"><textarea class="in" name="notas" placeholder="Notas…" style="min-height:60px"></textarea></div></div><div class="row" style="margin-top:10px"><div class="sp"></div><button class="btn sm pri">Registrar</button></div></form>' +
    '<form class="card" style="padding:14px;margin-bottom:14px" data-form="lead-edit" data-id="' + esc(l.id) + '"><h3 style="margin-bottom:10px">' + ic("edit", 14) + ' Datos del lead</h3>' + leadFields(l) + '<div class="row" style="margin-top:12px">' + (sup ? '<button type="button" class="btn sm danger" data-act="delete-lead" data-id="' + esc(l.id) + '">' + ic("trash", 13) + ' Eliminar</button>' : "") + '<div class="sp"></div><button class="btn sm">Guardar datos</button></div></form>' +
    '<h3 class="strong small" style="margin:6px 0 12px">Historial (' + hist.length + ')</h3><div class="tl">' + (hist.map(function (a) {
      var who = U(a.userId), col = TYPE_COLOR[a.tipo] || "#94a3b8";
      return '<div class="tl-i"><span class="tl-ic" style="color:' + col + '">' + ic(TYPE_ICON[a.tipo] || "note", 13) + '</span><div><div class="small"><b>' + esc(a.tipo) + '</b>' + (a.resultado ? ' · ' + esc(a.resultado) : "") + (a.duracionSeg > 0 ? ' <span class="mono dim">' + fDur(a.duracionSeg) + '</span>' : "") + '</div>' + (a.notas ? '<div class="small muted" style="margin-top:2px;white-space:pre-wrap">' + esc(a.notas) + '</div>' : "") + '<div class="tiny dim">' + esc(who ? who.nombre : "") + ' · ' + fDate(dayOfIso(a.fecha)) + ' ' + fTime(a.fecha) + '</div></div></div>';
    }).join("") || '<div class="empty" style="padding:14px">Sin actividad registrada.</div>') + '</div></div></aside>';
}
function leadFields(l) {
  l = l || {};
  function f(name, label, type, full, ph) {
    return '<div class="f ' + (full ? "full" : "") + '"><label>' + label + '</label><input class="in" name="' + name + '" type="' + (type || "text") + '" value="' + esc(l[name]) + '" placeholder="' + esc(ph || "") + '"></div>';
  }
  return '<div class="fg">' + f("empresa", "Empresa") + f("contacto", "Contacto (tomador de decisión)") + f("cargo", "Cargo") + f("telefono", "Teléfono", "tel") +
    f("email", "Correo", "email", true) + f("giro", "Giro / industria") + f("ciudad", "Ciudad") + f("empleados", "Empleados", "text", false, "Ej. 100-250") + f("valor", "Valor estimado (MXN)", "number") +
    f("fuente", "Fuente", "text", false, "LinkedIn, referido, base…") + '<div class="f full"><label>Notas</label><textarea class="in" name="notas">' + esc(l.notas) + '</textarea></div></div>';
}
function newLeadModal() {
  var sup = isSup();
  modal("Nuevo lead", '<form data-form="lead-new" id="f-lead-new">' + leadFields({}) +
    '<div class="fg" style="margin-top:14px"><div class="f"><label>Etapa</label><select class="in" name="etapa">' + S.d.stages.map(function (s) { return "<option>" + s + "</option>"; }).join("") + '</select></div>' +
    (sup ? '<div class="f"><label>Asignar a</label><select class="in" name="asignadoA"><option value="">Sin asignar</option>' + teamList().map(function (u) { return '<option value="' + esc(u.id) + '">' + esc(u.nombre) + '</option>'; }).join("") + '</select></div>' : "") +
    '<div class="f"><label>Próxima acción</label><input class="in" type="date" name="proximaAccion"></div><div class="f"><label>Tipo</label><select class="in" name="proximaTipo"><option value="">—</option><option>Llamada</option><option>Correo</option><option>WhatsApp</option><option>Reunión</option></select></div></div></form>',
    '<button class="btn ghost" data-act="close">Cancelar</button><button class="btn pri" data-submit="f-lead-new">Crear lead</button>');
}

// ─────────────────────────────────────────────────────────────────────
// Modales: usuarios
// ─────────────────────────────────────────────────────────────────────
function userModal(id) {
  var u = id ? U(id) : null, pass = randPass();
  var body = '<form id="f-user" data-form="' + (u ? "user-edit" : "user-new") + '" data-id="' + esc(id || "") + '"><div class="fg">' +
    '<div class="f full"><label>Nombre completo</label><input class="in" name="nombre" value="' + esc(u && u.nombre) + '" required></div>' +
    '<div class="f full"><label>Correo (con el que entrará)</label><input class="in" type="email" name="email" value="' + esc(u && u.email) + '" required></div>' +
    '<div class="f"><label>Rol</label><select class="in" name="rol"><option value="agente">Agente</option><option value="supervisor" ' + (u && u.rol === "supervisor" ? "selected" : "") + '>Supervisor</option></select></div>' +
    '<div class="f"><label>Puesto</label><input class="in" name="puesto" value="' + esc(u ? u.puesto : "Ejecutivo comercial (SDR)") + '"></div>' +
    '<div class="f"><label>Teléfono</label><input class="in" name="telefono" value="' + esc(u && u.telefono) + '"></div>' +
    '<div class="f"><label>Fecha de ingreso</label><input class="in" type="date" name="fechaIngreso" value="' + esc(u ? u.fechaIngreso : today()) + '"></div>' +
    '<div class="f"><label>Meta llamadas/día</label><input class="in" type="number" min="0" name="metaLlamadas" value="' + esc(u && u.metaLlamadas) + '" placeholder="General: ' + esc(S.d.config.metaLlamadas) + '"></div>' +
    '<div class="f"><label>Meta correos/día</label><input class="in" type="number" min="0" name="metaCorreos" value="' + esc(u && u.metaCorreos) + '" placeholder="General: ' + esc(S.d.config.metaCorreos) + '"></div>' +
    (u ? '<div class="f full"><label class="check" style="text-transform:none;letter-spacing:0;font-size:13px;color:var(--text)"><input type="checkbox" name="activo" ' + (u.activo ? "checked" : "") + '> Usuario activo (puede entrar)</label></div>' +
      '<div class="f full"><label>Restablecer contraseña (opcional)</label><div class="row"><input class="in" name="newPassword" placeholder="Deja vacío para no cambiarla" style="flex:1"><button type="button" class="btn sm" data-act="gen-pass">Generar</button></div></div>' :
      '<div class="f full"><label>Contraseña temporal</label><div class="row"><input class="in mono" name="password" value="' + pass + '" style="flex:1" required minlength="8"><button type="button" class="btn sm" data-act="gen-pass">Otra</button></div><div class="tiny dim">Compártela con la persona; el sistema le pedirá cambiarla al primer ingreso.</div></div>') +
    '</div></form>';
  if (u) {
    body += '<div class="hr"></div><div class="tiny dim strong" style="margin-bottom:8px">INFORMACIÓN PERSONAL (la captura el usuario)</div><div class="grid g2 small">' +
      [["Nacimiento", fDate(u.fechaNacimiento)], ["Dirección", u.direccion || "—"], ["Contacto emergencia", u.contactoEmergencia || "—"], ["Tel. emergencia", u.telEmergencia || "—"], ["Último acceso", u.ultimoAcceso ? ago(u.ultimoAcceso) : "Nunca"]]
        .map(function (x) { return '<div><span class="dim">' + x[0] + ':</span> ' + esc(x[1]) + '</div>'; }).join("") + '</div>';
  }
  modal(u ? "Editar a " + esc(u.nombre) : "Dar de alta a una persona", body, '<button class="btn ghost" data-act="close">Cancelar</button><button class="btn pri" data-submit="f-user">' + (u ? "Guardar" : "Crear usuario") + '</button>');
}
function agentDetail(id) {
  var u = U(id); if (!u) return;
  var t = today(), a = actsOf(id, t), r = attToday(id);
  var ld = S.d.leads.filter(function (l) { return l.asignadoA === id; });
  var body = '<div class="row" style="margin-bottom:16px">' + avatar(u, "lg") + '<div style="flex:1"><div style="font-size:18px;font-weight:800;color:var(--strong)">' + esc(u.nombre) + '</div><div class="small muted">' + esc(u.puesto) + ' · ' + esc(u.email) + '</div><div class="tiny dim">' + esc(u.telefono || "") + '</div></div><button class="btn sm" data-act="edit-user" data-id="' + esc(id) + '">' + ic("edit", 13) + ' Editar</button></div>' +
    '<div class="grid g4" style="margin-bottom:14px">' + kpi("Llamadas hoy", countType(a, "Llamada") + '<span class="dim" style="font-size:15px"> / ' + metaL(u) + '</span>', "", "var(--blue)") + kpi("Correos hoy", emailsCount(a), "", "var(--amber)") +
    kpi("Entrada", r ? fTime(r.entrada) : "—", r && isTrue(r.retardo) ? "con retardo" : r ? "a tiempo" : "sin registro", "var(--green)") + kpi("Leads abiertos", ld.filter(openLead).length, ld.length + " asignados", "var(--purple)") + '</div>' +
    '<div class="card"><h3>Pipeline de ' + esc(u.nombre.split(" ")[0]) + '</h3>' + funnel(ld) + '</div>' +
    '<div class="card" style="margin-top:14px"><h3>Actividad de hoy</h3><div class="feed" style="max-height:260px;overflow-y:auto">' + (a.slice().reverse().filter(function (x) { return x.tipo !== "Sistema"; }).map(feedItem).join("") || '<div class="empty">Sin actividad hoy.</div>') + '</div></div>';
  modal("Detalle del agente", body, "", true);
}

// ─────────────────────────────────────────────────────────────────────
// Modales: permisos
// ─────────────────────────────────────────────────────────────────────
function permModal() {
  modal("Nueva solicitud de permiso", '<form id="f-perm" data-form="perm-new"><div class="fg"><div class="f full"><label>Tipo</label><select class="in" name="tipo">' + S.d.permisoTipos.map(function (x) { return "<option>" + x + "</option>"; }).join("") + '</select></div>' +
    '<div class="f"><label>Desde</label><input class="in" type="date" name="desde" value="' + today() + '" required></div><div class="f"><label>Hasta</label><input class="in" type="date" name="hasta" value="' + today() + '" required></div>' +
    '<div class="f full"><label>Motivo</label><textarea class="in" name="motivo" required placeholder="Explica brevemente el motivo"></textarea></div>' +
    '<div class="f full"><label>Comprobante (opcional · PDF o imagen, máx. 5 MB)</label><input class="in" type="file" name="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.heic,.doc,.docx"></div></div></form>',
    '<button class="btn ghost" data-act="close">Cancelar</button><button class="btn pri" data-submit="f-perm">Enviar solicitud</button>');
}
function readFile(file) {
  return new Promise(function (res, rej) {
    if (!file) return res(null);
    if (file.size > 5 * 1024 * 1024) return rej(new Error("El archivo pesa más de 5 MB."));
    var r = new FileReader();
    r.onload = function () { res({ name: file.name, mime: file.type || "application/octet-stream", data: String(r.result).split(",")[1] }); };
    r.onerror = function () { rej(new Error("No se pudo leer el archivo.")); };
    r.readAsDataURL(file);
  });
}

// ─────────────────────────────────────────────────────────────────────
// Importación de leads (Excel / CSV)
// ─────────────────────────────────────────────────────────────────────
var IMPORT_FIELDS = [
  ["empresa", "Empresa", ["empresa", "company", "razon social", "razón social", "compania", "compañia", "compañía", "cuenta", "organizacion", "organización", "nombre empresa", "nombre de la empresa"]],
  ["contacto", "Contacto", ["contacto", "nombre", "nombre contacto", "nombre del contacto", "tomador de decision", "tomador de decisión", "decisor", "name", "full name", "persona"]],
  ["cargo", "Cargo", ["cargo", "puesto", "title", "job title", "posicion", "posición"]],
  ["email", "Correo", ["email", "correo", "e-mail", "mail", "correo electronico", "correo electrónico"]],
  ["telefono", "Teléfono", ["telefono", "teléfono", "tel", "phone", "celular", "movil", "móvil", "whatsapp", "numero", "número"]],
  ["giro", "Giro", ["giro", "industria", "industry", "sector", "actividad"]],
  ["ciudad", "Ciudad", ["ciudad", "city", "estado", "ubicacion", "ubicación", "localidad", "plaza"]],
  ["empleados", "Empleados", ["empleados", "tamaño", "tamano", "employees", "personal", "no. empleados"]],
  ["valor", "Valor", ["valor", "monto", "ticket", "importe", "value", "deal value"]],
  ["fuente", "Fuente", ["fuente", "origen", "source", "campaña", "campana"]],
  ["notas", "Notas", ["notas", "comentarios", "observaciones", "notes", "comentario"]],
  ["etapa", "Etapa", ["etapa", "estatus", "status", "stage", "fase"]]
];
function normH(s) { return String(s || "").toLowerCase().trim().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[_\-.]+/g, " ").replace(/\s+/g, " "); }
function autoMap(headers) {
  var map = {}, used = {};
  IMPORT_FIELDS.forEach(function (f) {
    var syn = f[2].map(normH);
    for (var i = 0; i < headers.length; i++) {
      if (used[i]) continue;
      if (syn.indexOf(normH(headers[i])) >= 0) { map[f[0]] = i; used[i] = 1; return; }
    }
    for (var j = 0; j < headers.length; j++) {
      if (used[j]) continue;
      var h = normH(headers[j]);
      if (h && syn.some(function (s) { return s.length > 3 && h.indexOf(s) >= 0; })) { map[f[0]] = j; used[j] = 1; return; }
    }
  });
  return map;
}
function parseCSV(text) {
  var sep = (text.split("\n")[0].match(/;/g) || []).length > (text.split("\n")[0].match(/,/g) || []).length ? ";" : ",";
  var rows = [], row = [], cell = "", q = false;
  for (var i = 0; i < text.length; i++) {
    var ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(function (r) { return r.some(function (c) { return String(c).trim(); }); });
}
function readSpreadsheet(file) {
  return new Promise(function (res, rej) {
    var name = file.name.toLowerCase();
    var r = new FileReader();
    if (/\.csv$|\.txt$/.test(name)) {
      r.onload = function () { res(parseCSV(String(r.result).replace(/^﻿/, ""))); };
      r.readAsText(file, "UTF-8");
    } else {
      if (!window.XLSX) return rej(new Error("No se pudo cargar el lector de Excel (revisa tu internet) o guarda el archivo como CSV."));
      r.onload = function () {
        try {
          var wb = XLSX.read(new Uint8Array(r.result), { type: "array" });
          var ws = wb.Sheets[wb.SheetNames[0]];
          res(XLSX.utils.sheet_to_json(ws, { header: 1, defval: "", raw: false }).filter(function (x) { return x.some(function (c) { return String(c).trim(); }); }));
        } catch (e) { rej(new Error("No pude leer el archivo: " + e.message)); }
      };
      r.readAsArrayBuffer(file);
    }
    r.onerror = function () { rej(new Error("No se pudo leer el archivo.")); };
  });
}
function importModal() {
  S.imp = S.imp || { step: 1, mode: "roundrobin", agentId: "", skipDup: true, fuente: "Importación" };
  var im = S.imp, body, foot;
  if (im.step === 1) {
    body = '<div class="card" style="border-style:dashed;border-width:2px;text-align:center;padding:34px" id="drop"><div style="color:var(--red)">' + ic("upload", 34) + '</div><div class="strong" style="margin:10px 0 4px;font-size:15px">Arrastra tu archivo aquí o selecciónalo</div><div class="small muted">Excel (.xlsx, .xls) o CSV. La primera fila debe traer los encabezados.</div>' +
      '<label class="btn pri" style="margin-top:16px">' + ic("file", 15) + ' Elegir archivo<input type="file" id="imp-file" accept=".xlsx,.xls,.csv,.txt" style="display:none"></label></div>' +
      '<div class="row small muted" style="margin-top:14px"><span>Reconozco columnas como Empresa, Contacto, Cargo, Correo, Teléfono, Giro, Ciudad, Valor, Fuente y Notas.</span><div class="sp"></div><button class="btn sm" data-act="imp-template">' + ic("download", 13) + ' Descargar plantilla</button></div>';
    foot = '<button class="btn ghost" data-act="close">Cancelar</button>';
  } else if (im.step === 2) {
    var opts = function (sel) { return '<option value="">— No importar —</option>' + im.headers.map(function (h, i) { return '<option value="' + i + '" ' + (sel === i ? "selected" : "") + '>' + esc(h || "Columna " + (i + 1)) + '</option>'; }).join(""); };
    var prev = im.rows.slice(0, 5);
    var mapped = IMPORT_FIELDS.filter(function (f) { return im.map[f[0]] !== undefined; });
    body = '<div class="row" style="margin-bottom:14px"><span class="badge green">' + ic("check", 11) + ' ' + esc(im.fileName) + '</span><span class="small muted">' + im.rows.length + ' filas detectadas</span><div class="sp"></div><button class="btn xs ghost" data-act="imp-back">Cambiar archivo</button></div>' +
      '<div class="tiny dim strong" style="margin-bottom:8px">1 · RELACIONA LAS COLUMNAS</div><div class="grid g3" style="gap:10px;margin-bottom:18px">' + IMPORT_FIELDS.map(function (f) {
        return '<div class="f"><label>' + f[1] + '</label><select class="in sm" data-imp-map="' + f[0] + '">' + opts(im.map[f[0]]) + '</select></div>';
      }).join("") + '</div>' +
      '<div class="tiny dim strong" style="margin-bottom:8px">2 · VISTA PREVIA</div><div class="tw" style="margin-bottom:18px"><table><thead><tr>' + mapped.map(function (f) { return "<th>" + f[1] + "</th>"; }).join("") + '</tr></thead><tbody>' +
      prev.map(function (r) { return "<tr>" + mapped.map(function (f) { return '<td class="small ellipsis" style="max-width:160px">' + esc(r[im.map[f[0]]]) + "</td>"; }).join("") + "</tr>"; }).join("") + '</tbody></table></div>' +
      '<div class="tiny dim strong" style="margin-bottom:8px">3 · ASIGNACIÓN</div><div class="fg"><div class="f full"><div class="seg">' + [["roundrobin", "Repartir en partes iguales"], ["agent", "A un agente"], ["none", "Dejar sin asignar"]].map(function (m) { return '<button type="button" class="' + (im.mode === m[0] ? "on" : "") + '" data-act="imp-mode" data-m="' + m[0] + '">' + m[1] + '</button>'; }).join("") + '</div></div>' +
      (im.mode === "agent" ? '<div class="f"><label>Agente</label><select class="in" data-imp-opt="agentId"><option value="">Elige…</option>' + agentsList().map(function (u) { return '<option value="' + esc(u.id) + '" ' + (im.agentId === u.id ? "selected" : "") + '>' + esc(u.nombre) + '</option>'; }).join("") + '</select></div>' : "") +
      (im.mode === "roundrobin" ? '<div class="f full small muted">Se repartirán entre ' + agentsList().length + ' agentes activos (≈' + Math.ceil(im.rows.length / Math.max(1, agentsList().length)) + ' cada uno).</div>' : "") +
      '<div class="f"><label>Fuente (si el archivo no la trae)</label><input class="in" data-imp-opt="fuente" value="' + esc(im.fuente) + '"></div>' +
      '<div class="f full"><label class="check" style="text-transform:none;letter-spacing:0;font-size:13px;color:var(--text)"><input type="checkbox" data-imp-opt="skipDup" ' + (im.skipDup ? "checked" : "") + '> Omitir duplicados (mismo correo, o misma empresa + contacto)</label></div></div>';
    foot = '<button class="btn ghost" data-act="close">Cancelar</button><button class="btn pri" data-act="imp-run" ' + (im.map.empresa === undefined && im.map.contacto === undefined ? "disabled" : "") + '>' + ic("upload", 15) + ' Importar ' + im.rows.length + ' filas</button>';
  } else {
    body = '<div class="center" style="padding:24px"><div style="color:var(--green)">' + ic("check", 44) + '</div><div style="font-size:20px;font-weight:800;color:var(--strong);margin:8px 0">' + im.result.imported + ' leads importados</div><div class="muted">' + (im.result.skipped ? im.result.skipped + " filas omitidas (vacías o duplicadas)." : "Sin filas omitidas.") + '</div></div>';
    foot = '<button class="btn pri" data-act="close">Listo</button>';
  }
  modal("Importar leads", body, foot, im.step === 2);
}
function handleImportFile(file) {
  if (!file) return;
  readSpreadsheet(file).then(function (rows) {
    if (rows.length < 2) throw new Error("El archivo no tiene filas de datos debajo de los encabezados.");
    var headers = rows[0].map(function (h) { return String(h || "").trim(); });
    S.imp.headers = headers; S.imp.rows = rows.slice(1); S.imp.fileName = file.name; S.imp.map = autoMap(headers); S.imp.step = 2;
    importModal();
  }).catch(function (e) { toast(e.message, true); });
}
function runImport(btn) {
  var im = S.imp;
  if (im.mode === "agent" && !im.agentId) return toast("Elige el agente.", true);
  var rows = im.rows.map(function (r) {
    var o = {};
    Object.keys(im.map).forEach(function (k) { if (im.map[k] !== undefined) o[k] = r[im.map[k]]; });
    return o;
  });
  busy(btn, true);
  var chunks = [], size = 800;
  for (var i = 0; i < rows.length; i += size) chunks.push(rows.slice(i, i + size));
  var total = { imported: 0, skipped: 0 };
  var seq = Promise.resolve();
  chunks.forEach(function (ch, idx) {
    seq = seq.then(function () {
      btn.innerHTML = "Importando " + Math.min((idx + 1) * size, rows.length) + " / " + rows.length + "…";
      return api("importLeads", { rows: ch, mode: im.mode, agentId: im.agentId, skipDuplicates: im.skipDup, fuente: im.fuente, fileName: im.fileName })
        .then(function (r) { total.imported += r.imported; total.skipped += r.skipped; });
    });
  });
  seq.then(function () { im.step = 3; im.result = total; importModal(); return refresh(true); })
    .catch(function (e) { busy(btn, false); toast(e.message, true); });
}
function downloadTemplate() {
  exportBook("plantilla_leads_kronogrid", [{ name: "Leads", rows: [
    { Empresa: "Grupo Ejemplo SA de CV", Contacto: "Laura Gómez", Cargo: "Directora de Finanzas", Correo: "laura@ejemplo.com", "Teléfono": "55 1234 5678", Giro: "Manufactura", Ciudad: "CDMX", Empleados: "100-250", Valor: 50000, Fuente: "Base propia", Notas: "" },
    { Empresa: "Logística Demo", Contacto: "Jorge Torres", Cargo: "Contralor", Correo: "jorge@demo.mx", "Teléfono": "81 8765 4321", Giro: "Logística", Ciudad: "Monterrey", Empleados: "250-500", Valor: 80000, Fuente: "LinkedIn", Notas: "Pidió llamar después de las 4" }
  ] }]);
}

// ─────────────────────────────────────────────────────────────────────
// Exportaciones
// ─────────────────────────────────────────────────────────────────────
function exportBook(filename, sheets) {
  if (window.XLSX) {
    var wb = XLSX.utils.book_new();
    sheets.forEach(function (s) {
      var ws = XLSX.utils.json_to_sheet(s.rows.length ? s.rows : [{ "Sin datos": "" }]);
      var keys = Object.keys(s.rows[0] || { "Sin datos": "" });
      ws["!cols"] = keys.map(function (k) { return { wch: Math.min(40, Math.max(10, k.length + 2, ...s.rows.slice(0, 200).map(function (r) { return String(r[k] == null ? "" : r[k]).length + 1; }))) }; });
      XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
    });
    XLSX.writeFile(wb, filename + ".xlsx");
  } else {
    var s = sheets[0], keys = Object.keys(s.rows[0] || {});
    var csv = "﻿" + [keys.join(",")].concat(s.rows.map(function (r) { return keys.map(function (k) { var v = String(r[k] == null ? "" : r[k]); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(","); })).join("\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = filename + ".csv"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  toast("Archivo descargado");
}
function leadRows(list) {
  return list.map(function (l) {
    return { Empresa: l.empresa, Contacto: l.contacto, Cargo: l.cargo, Correo: l.email, "Teléfono": l.telefono, Giro: l.giro, Ciudad: l.ciudad,
      Empleados: l.empleados, Valor: Number(l.valor) || 0, Etapa: l.etapa, "Asignado a": uname(l.asignadoA), "Próxima acción": l.proximaAccion,
      "Tipo acción": l.proximaTipo, Fuente: l.fuente, Notas: l.notas, "Motivo pérdida": l.motivoPerdida, Creado: dayOfIso(l.creado), Actualizado: dayOfIso(l.actualizado), ID: l.id };
  });
}
function actRows() {
  return S.d.activity.slice().sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; }).map(function (a) {
    var l = a.leadId ? lead(a.leadId) : null;
    return { Fecha: dayOfIso(a.fecha), Hora: fTime(a.fecha), Agente: uname(a.userId), Tipo: a.tipo, Resultado: a.resultado,
      "Duración (seg)": Number(a.duracionSeg) || 0, Lead: l ? (l.empresa || l.contacto) : "", Notas: a.notas };
  });
}
function attRows() {
  return S.d.attendance.slice().sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; }).map(function (a) {
    return { Fecha: a.fecha, Persona: uname(a.userId), Entrada: fTime(a.entrada), Salida: a.salida ? fTime(a.salida) : "", Horas: a.salida ? Math.round(Number(a.minutos) / 6) / 10 : "",
      Retardo: isTrue(a.retardo) ? "Sí" : "No", "Nota entrada": a.notaEntrada, "Nota salida": a.notaSalida };
  });
}
function permRows() {
  return S.d.permisos.map(function (p) {
    return { Persona: uname(p.userId), Tipo: p.tipo, Desde: p.desde, Hasta: p.hasta, "Días": p.dias, Motivo: p.motivo, Estatus: p.estatus,
      "Revisó": uname(p.revisadoPor), Comentario: p.comentario, Comprobante: /^data:/.test(p.archivoUrl) ? p.archivoNombre : p.archivoUrl };
  });
}
function stamp() { return today(); }

// ─────────────────────────────────────────────────────────────────────
// Render
// ─────────────────────────────────────────────────────────────────────
function render() {
  var root = $("#root");
  if (S.loading) { root.innerHTML = '<div style="height:100vh;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:14px">' + logo(46) + '<div class="muted small">Cargando KronoGrid…</div></div>'; return; }
  if (S.needsSetup) { root.innerHTML = viewSetup(); return; }
  if (!S.token || !S.d) { root.innerHTML = viewLogin(); return; }
  if (S.d.user.debeCambiarPass) { root.innerHTML = viewForcePass(); return; }
  var sup = isSup(), v = S.view;
  var allowed = sup ? ["home", "leads", "pipeline", "agenda", "dial", "team", "att", "perm", "rep", "cfg", "profile"] : ["home", "dial", "leads", "pipeline", "agenda", "att", "perm", "profile"];
  if (allowed.indexOf(v) < 0) v = S.view = "home";
  var content = v === "home" ? (sup ? viewSupHome() : viewAgentHome()) : v === "leads" ? viewLeads() : v === "pipeline" ? viewPipeline() :
    v === "agenda" ? viewAgenda() : v === "dial" ? viewDial() : v === "team" ? viewTeam() : v === "att" ? viewAttendance() :
    v === "perm" ? viewPermisos() : v === "rep" ? viewReports() : v === "cfg" ? viewConfig() : viewProfile();
  var sc = $(".content"), top = sc ? sc.scrollTop : 0;
  root.innerHTML = shell(content);
  var nsc = $(".content"); if (nsc && S._keepScroll) nsc.scrollTop = top;
  S._keepScroll = false;
}
function go(view) { S.view = view; S.sideOpen = false; S.page = 1; render(); var c = $(".content"); if (c) c.scrollTop = 0; }
function rerender() { S._keepScroll = true; render(); }

// ─────────────────────────────────────────────────────────────────────
// Eventos
// ─────────────────────────────────────────────────────────────────────
document.addEventListener("click", function (e) {
  var stop = e.target.closest("[data-stop]");
  var navEl = e.target.closest("[data-nav]");
  if (navEl) {
    var nv = navEl.dataset.nav;
    closeLayer();
    if (nv === "leads-unassigned") { S.f = Object.assign(S.f, { sinAsignar: true, agente: "", etapa: "" }); nv = "leads"; }
    return go(nv);
  }
  if (e.target.matches("[data-close-ov]")) return closeLayer();
  var sub = e.target.closest("[data-submit]");
  if (sub) { var fm = document.getElementById(sub.dataset.submit); if (fm) submitForm(fm, sub); return; }
  var el = e.target.closest("[data-act]");
  if (!el) return;
  if (stop && el.tagName === "TR") return; // clic en checkbox o botón dentro de la fila
  var act = el.dataset.act, id = el.dataset.id;
  switch (act) {
    case "close": closeLayer(); break;
    case "side": S.sideOpen = !S.sideOpen; $(".side").classList.toggle("open", S.sideOpen); break;
    case "logout": api("logout").catch(function () {}); setToken(""); S.d = null; S.dial = null; closeLayer(); render(); break;
    case "refresh": refresh().then(function () { toast("Actualizado"); }); break;
    case "demo-login": var f = $("[data-form=login]"); f.email.value = el.dataset.email; f.password.value = "demo1234"; submitForm(f, f.querySelector("button")); break;
    case "demo-reset": ask({ title: "Reiniciar demo", text: "Se borran los cambios y vuelven los datos de ejemplo.", ok: "Reiniciar", danger: true }).then(function (ok) { if (ok) { Demo.reset(); setToken(""); S.d = null; closeLayer(); render(); toast("Datos de ejemplo restablecidos"); } }); break;
    case "checkin": checkInOut("checkIn", el); break;
    case "checkout": ask({ title: "Registrar salida", text: "¿Cierras tu jornada de hoy? Ya no podrás registrar otra entrada hasta mañana.", ok: "Registrar salida" }).then(function (ok) { if (ok) checkInOut("checkOut", el); }); break;
    case "open-lead": openLeadDrawer(id); break;
    case "new-lead": newLeadModal(); break;
    case "delete-lead": ask({ title: "Eliminar lead", text: "Se borra el lead. Su historial de actividad se conserva. No se puede deshacer.", ok: "Eliminar", danger: true }).then(function (ok) { if (ok) api("deleteLeads", { ids: [id] }).then(function () { closeLayer(); toast("Lead eliminado"); return refresh(); }).catch(function (er) { toast(er.message, true); }); }); break;
    case "sel-page": var list = filteredLeads().slice((S.page - 1) * PAGE, S.page * PAGE); list.forEach(function (l) { S.sel[l.id] = el.checked; }); rerender(); break;
    case "bulk-clear": S.sel = {}; rerender(); break;
    case "bulk-assign":
      var ids = Object.keys(S.sel).filter(function (k) { return S.sel[k]; }), ag = $("#bulk-agent").value;
      busy(el, true);
      api("assignLeads", { ids: ids, agentId: ag }).then(function () { S.sel = {}; toast(ids.length + " leads " + (ag ? "asignados a " + uname(ag) : "sin asignar")); return refresh(); }).catch(function (er) { busy(el, false); toast(er.message, true); });
      break;
    case "bulk-delete":
      var dids = Object.keys(S.sel).filter(function (k) { return S.sel[k]; });
      ask({ title: "Eliminar " + dids.length + " leads", text: "No se puede deshacer.", ok: "Eliminar", danger: true }).then(function (ok) { if (ok) api("deleteLeads", { ids: dids }).then(function () { S.sel = {}; toast("Leads eliminados"); return refresh(); }).catch(function (er) { toast(er.message, true); }); });
      break;
    case "page": S.page = Number(el.dataset.p); render(); break;
    case "import": S.imp = null; importModal(); break;
    case "imp-template": downloadTemplate(); break;
    case "imp-back": S.imp.step = 1; importModal(); break;
    case "imp-mode": S.imp.mode = el.dataset.m; importModal(); break;
    case "imp-run": runImport(el); break;
    case "export-leads": exportBook("kronogrid_leads_" + stamp(), [{ name: "Leads", rows: leadRows(S.view === "leads" ? filteredLeads() : S.d.leads) }]); break;
    case "export-acts": exportBook("kronogrid_actividad_" + stamp(), [{ name: "Actividad", rows: actRows() }]); break;
    case "export-att": exportBook("kronogrid_asistencia_" + stamp(), [{ name: "Asistencia", rows: attRows() }, { name: "Permisos", rows: permRows() }]); break;
    case "export-all": exportBook("kronogrid_respaldo_" + stamp(), [{ name: "Leads", rows: leadRows(S.d.leads) }, { name: "Actividad", rows: actRows() }, { name: "Asistencia", rows: attRows() }, { name: "Permisos", rows: permRows() },
      { name: "Equipo", rows: S.d.users.map(function (u) { return { Nombre: u.nombre, Correo: u.email, Rol: u.rol, Puesto: u.puesto, "Teléfono": u.telefono, Ingreso: u.fechaIngreso, Activo: u.activo ? "Sí" : "No" }; }) }]); break;
    case "new-user": userModal(); break;
    case "edit-user": userModal(id); break;
    case "agent-detail": agentDetail(id); break;
    case "gen-pass": var inp = el.parentNode.querySelector("input"); inp.value = randPass(); break;
    case "new-perm": permModal(); break;
    case "perm-tab": S.permTab = el.dataset.t; render(); break;
    case "review-perm":
      var st = el.dataset.s;
      ask(st === "Rechazado" ? { title: "Rechazar solicitud", text: "Escribe el motivo; lo verá la persona.", input: true, required: true, ok: "Rechazar", danger: true }
        : { title: "Aprobar solicitud", text: "Comentario opcional para la persona.", input: true, ok: "Aprobar" }).then(function (com) {
      if (com === null) return;
      api("reviewPermiso", { id: id, estatus: st, comentario: com }).then(function () { toast(st === "Aprobado" ? "Solicitud aprobada" : "Solicitud rechazada"); return refresh(); }).catch(function (er) { toast(er.message, true); });
      });
      break;
    case "cancel-perm": ask({ title: "Cancelar solicitud", text: "Tu supervisor ya no la verá como pendiente.", ok: "Cancelar solicitud", cancel: "Volver", danger: true }).then(function (ok) { if (ok) api("cancelPermiso", { id: id }).then(function () { toast("Solicitud cancelada"); return refresh(); }).catch(function (er) { toast(er.message, true); }); }); break;
    case "copy-cred":
      var txt = el.closest(".modal").querySelector(".card").innerText;
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { toast("Copiado"); }, function () { toast("Selecciona y copia el texto", true); });
      break;
    case "rep-days": S.repDays = Number(el.dataset.n); render(); break;
    case "att-day": S.attDate = addDays(S.attDate || today(), Number(el.dataset.n)); render(); break;
    // Control de llamadas
    case "dial-pick": case "dial-this":
      var pickLead = function () { S.dial = { leadId: id, start: 0, acc: 0, running: false, result: "" }; closeLayer(); if (S.view !== "dial") go("dial"); else rerender(); };
      if (S.dial && S.dial.running) ask({ title: "Llamada en curso", text: "Si cambias de lead se descarta la llamada que no has guardado.", ok: "Descartar y cambiar", danger: true }).then(function (ok) { if (ok) pickLead(); });
      else pickLead();
      break;
    case "dial-start": dialSync(); S.dial.running = true; S.dial.start = Date.now(); if (!S.dial.result) S.dial.result = ""; rerender(); break;
    case "dial-stop": dialSync(); S.dial.acc += (Date.now() - S.dial.start) / 1000; S.dial.running = false; rerender(); break;
    case "dial-res": dialSync(); S.dial.result = el.dataset.r; rerender(); break;
    case "dial-next": dialSync(); S.dial.next = addDays(today(), Number(el.dataset.n)); rerender(); break;
    case "dial-skip":
      var qq = callQueue(), ix = qq.findIndex(function (l) { return l.id === S.dial.leadId; });
      var nx = qq[(ix + 1) % qq.length]; S.dial = nx ? { leadId: nx.id, start: 0, acc: 0, running: false, result: "" } : null; rerender(); break;
    case "dial-save": saveDial(el, el.dataset.next === "1"); break;
  }
});
function dialSync() {
  if (!S.dial) return;
  var n = $("#dial-notes"), d = $("#dial-date"), t = $("#dial-ntype"), s = $("#dial-stage");
  if (n) S.dial.notes = n.value; if (d) S.dial.next = d.value; if (t) S.dial.ntype = t.value; if (s) S.dial.stage = s.value;
}
function saveDial(btn, next) {
  dialSync();
  var d = S.dial;
  if (!d.result) return toast("Elige el resultado de la llamada.", true);
  var dur = d.acc + (d.running ? (Date.now() - d.start) / 1000 : 0);
  var stage = d.stage || (d.result === "Cita agendada" ? "Cita agendada" : d.result === "No interesado" ? "" : "");
  busy(btn, true);
  var payload = { leadId: d.leadId, tipo: "Llamada", resultado: d.result, duracionSeg: Math.round(dur), notas: d.notes || "", etapa: stage };
  if (d.next) { payload.proximaAccion = d.next; payload.proximaTipo = d.ntype || "Llamada"; }
  else if (["Cita agendada", "No interesado"].indexOf(d.result) >= 0 || stage) { payload.proximaAccion = ""; payload.proximaTipo = ""; }
  var cur = d.leadId;
  api("logActivity", payload).then(function () {
    toast("Llamada registrada · " + fDur(dur));
    return api("bootstrap");
  }).then(function (data) {
    S.d = data;
    var q = callQueue();
    if (next) { var nx = q.filter(function (l) { return l.id !== cur; })[0]; S.dial = nx ? { leadId: nx.id, start: 0, acc: 0, running: false, result: "" } : null; }
    else S.dial = { leadId: cur, start: 0, acc: 0, running: false, result: "" };
    rerender();
  }).catch(function (e) { busy(btn, false); toast(e.message, true); });
}
function checkInOut(action, btn, nota) {
  if (nota === undefined && action === "checkIn") {
    var r = new Date(), cfg = S.d.config, lim = cfg.horaEntrada.split(":");
    var mins = Number(fTime(r.toISOString()).split(":")[0]) * 60 + Number(fTime(r.toISOString()).split(":")[1]);
    if (mins > Number(lim[0]) * 60 + Number(lim[1]) + Number(cfg.toleranciaMin)) {
      return ask({ title: "Entrada con retardo", text: "Ya pasó tu hora de entrada más la tolerancia. Puedes dejar una nota para tu supervisor (opcional).", input: true, placeholder: "Ej. tráfico en Periférico", ok: "Registrar entrada" })
        .then(function (n) { if (n !== null) checkInOut(action, btn, n); });
    }
  }
  nota = nota || "";
  busy(btn, true);
  api(action, { nota: nota }).then(function (res) {
    toast(action === "checkIn" ? (res.record.retardo ? "Entrada registrada con retardo" : "¡Entrada registrada! Buen día") : "Salida registrada · " + fHours(res.record.minutos));
    return refresh();
  }).catch(function (e) { busy(btn, false); toast(e.message, true); });
}

document.addEventListener("change", function (e) {
  var t = e.target;
  if (t.dataset.filter) {
    S.f[t.dataset.filter] = t.type === "checkbox" ? t.checked : t.value; S.page = 1;
    if (t.dataset.filter !== "q") rerender();
    return;
  }
  if (t.dataset.sel) { S.sel[t.dataset.sel] = t.checked; rerender(); return; }
  if (t.dataset.actChange === "pipe-agent") { S.pipeAgent = t.value; render(); return; }
  if (t.dataset.actChange === "att-date") { S.attDate = t.value || today(); render(); return; }
  if (t.dataset.actChange === "qa-type") {
    var sel = $("#qa-res");
    sel.innerHTML = (t.value === "Llamada" ? S.d.callResults : t.value === "Reunión" ? ["Realizada", "Reprogramada", "No se presentó"] : t.value === "Nota" ? ["—"] : ["Enviado", "Respondió", "Sin respuesta"]).map(function (x) { return "<option>" + x + "</option>"; }).join("");
    return;
  }
  if (t.dataset.leadField) {
    var id = S.drawer, patch = {}; patch[t.dataset.leadField] = t.value;
    if (t.dataset.leadField === "proximaAccion" && t.value) { var tp = $("[data-lead-field=proximaTipo]"); if (tp && !tp.value) { tp.value = "Llamada"; patch.proximaTipo = "Llamada"; } }
    api("updateLead", { id: id, patch: patch }).then(function () { toast("Guardado"); return api("bootstrap"); }).then(function (d) { S.d = d; openLeadDrawer(id); rerenderBehind(); }).catch(function (er) { toast(er.message, true); });
    return;
  }
  if (t.id === "imp-file") { handleImportFile(t.files[0]); return; }
  if (t.dataset.impMap) { var v = t.value; if (v === "") delete S.imp.map[t.dataset.impMap]; else S.imp.map[t.dataset.impMap] = Number(v); importModal(); return; }
  if (t.dataset.impOpt) { S.imp[t.dataset.impOpt] = t.type === "checkbox" ? t.checked : t.value; if (t.dataset.impOpt === "agentId") importModal(); return; }
});
var qTimer;
document.addEventListener("input", function (e) {
  var t = e.target;
  if (t.dataset.filter === "q") {
    S.f.q = t.value; S.page = 1; clearTimeout(qTimer);
    qTimer = setTimeout(function () {
      var pos = t.selectionStart; rerender();
      var ni = $("[data-filter=q]"); if (ni) { ni.focus(); try { ni.setSelectionRange(pos, pos); } catch (x) {} }
    }, 220);
  }
});
function rerenderBehind() { rerender(); } // la capa de modales vive fuera de #root

// Drag & drop del pipeline
var dragId = null;
document.addEventListener("dragstart", function (e) {
  var c = e.target.closest && e.target.closest("[data-lead]"); if (!c) return;
  dragId = c.dataset.lead; c.classList.add("drag");
  try { e.dataTransfer.setData("text/plain", dragId); e.dataTransfer.effectAllowed = "move"; } catch (x) {}
});
document.addEventListener("dragend", function (e) { var c = e.target.closest && e.target.closest("[data-lead]"); if (c) c.classList.remove("drag"); $$(".col.over").forEach(function (x) { x.classList.remove("over"); }); });
document.addEventListener("dragover", function (e) { var col = e.target.closest && e.target.closest(".col"); if (col && dragId) { e.preventDefault(); $$(".col.over").forEach(function (x) { if (x !== col) x.classList.remove("over"); }); col.classList.add("over"); } });
document.addEventListener("drop", function (e) {
  var col = e.target.closest && e.target.closest(".col"); if (!col || !dragId) return;
  e.preventDefault();
  var stage = col.dataset.stage, id = dragId; dragId = null;
  var l = lead(id); if (!l || l.etapa === stage) return rerender();
  var old = l.etapa; l.etapa = stage; rerender();
  var patch = { etapa: stage };
  var save = function () {
  api("updateLead", { id: id, patch: patch }).then(function () { toast((l.empresa || "Lead") + " → " + stage); return refresh(true); })
    .catch(function (er) { l.etapa = old; rerender(); toast(er.message, true); });
  };
  if (stage === "Perdido") ask({ title: "Marcar como perdido", text: "¿Por qué se perdió " + (l.empresa || "este lead") + "?", input: true, placeholder: "Sin presupuesto, ya tiene proveedor…", ok: "Guardar" })
    .then(function (m) { if (m === null) { l.etapa = old; return rerender(); } patch.motivoPerdida = m; save(); });
  else save();
});
// Arrastrar archivo al importador
document.addEventListener("dragover", function (e) { if (e.target.closest && e.target.closest("#drop")) { e.preventDefault(); $("#drop").style.borderColor = "var(--red)"; } });
document.addEventListener("drop", function (e) {
  var d = e.target.closest && e.target.closest("#drop"); if (!d) return;
  e.preventDefault(); if (e.dataTransfer.files[0]) handleImportFile(e.dataTransfer.files[0]);
});
document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !$("[data-dlg]") && $("#layer").children.length) closeLayer(); });

// ─────────────────────────────────────────────────────────────────────
// Formularios
// ─────────────────────────────────────────────────────────────────────
document.addEventListener("submit", function (e) {
  var f = e.target.closest("[data-form]"); if (!f) return;
  e.preventDefault(); submitForm(f, f.querySelector("button:not([type=button])"));
});
function submitForm(f, btn) {
  var kind = f.dataset.form, v = formData(f);
  if (f.reportValidity && !f.reportValidity()) return;
  var p;
  busy(btn, true);
  var done = function (msg) { busy(btn, false); if (msg) toast(msg); };
  var fail = function (er) { busy(btn, false); toast(er.message, true); };
  switch (kind) {
    case "login":
      p = api("login", { email: v.email, password: v.password }).then(function (r) { setToken(r.token); S.view = "home"; return refresh(); }).then(function () { done(); }); break;
    case "setup":
      p = api("setup", v).then(function (r) { setToken(r.token); S.needsSetup = false; return refresh(); }).then(function () { done("¡Listo! Ahora da de alta a tu equipo."); }); break;
    case "force-pass": case "password":
      if (v.nueva !== v.nueva2) { busy(btn, false); return toast("Las contraseñas nuevas no coinciden.", true); }
      p = api("changePassword", { actual: v.actual, nueva: v.nueva }).then(function () { return refresh(); }).then(function () { done("Contraseña actualizada"); }); break;
    case "profile":
      p = api("updateProfile", { patch: v }).then(function () { return refresh(); }).then(function () { done("Perfil guardado"); }); break;
    case "config":
      p = api("updateConfig", { patch: v }).then(function () { return refresh(); }).then(function () { done("Configuración guardada"); }); break;
    case "lead-new":
      p = api("createLead", { lead: v }).then(function () { closeLayer(); return refresh(); }).then(function () { done("Lead creado"); }); break;
    case "lead-edit":
      var lid = f.dataset.id;
      p = api("updateLead", { id: lid, patch: v }).then(function () { return api("bootstrap"); }).then(function (d) { S.d = d; done("Datos guardados"); openLeadDrawer(lid); rerenderBehind(); }); break;
    case "quick-act":
      var qid = f.dataset.id;
      p = api("logActivity", { leadId: qid, tipo: v.tipo, resultado: v.resultado === "—" ? "" : v.resultado, notas: v.notas }).then(function () { return api("bootstrap"); })
        .then(function (d) { S.d = d; done("Actividad registrada"); openLeadDrawer(qid); rerenderBehind(); }); break;
    case "user-new":
      p = api("createUser", v).then(function (r) {
        closeLayer(); refresh();
        modal("Usuario creado", '<p class="muted">Comparte estos datos con <b class="strong">' + esc(r.user.nombre) + '</b>. Al entrar, el sistema le pedirá crear su propia contraseña.</p><div class="card mono" style="margin-top:14px;line-height:1.9">' + (DEMO ? "" : "Liga: " + esc(location.href.split("#")[0]) + "<br>") + 'Correo: ' + esc(r.user.email) + '<br>Contraseña temporal: ' + esc(v.password) + '</div>',
          '<button class="btn" data-act="copy-cred">Copiar</button><button class="btn pri" data-act="close">Listo</button>');
        busy(btn, false);
      }); break;
    case "user-edit":
      var patch = { nombre: v.nombre, email: v.email, rol: v.rol, puesto: v.puesto, telefono: v.telefono, fechaIngreso: v.fechaIngreso, metaLlamadas: v.metaLlamadas, metaCorreos: v.metaCorreos, activo: !!v.activo };
      p = api("updateUser", { id: f.dataset.id, patch: patch, newPassword: v.newPassword || "" }).then(function () {
        closeLayer(); return refresh();
      }).then(function () { done(v.newPassword ? "Guardado · nueva contraseña temporal: " + v.newPassword : "Usuario actualizado"); }); break;
    case "perm-new":
      var fileIn = f.querySelector("[name=file]");
      p = readFile(fileIn.files[0]).then(function (file) {
        return api("requestPermiso", { tipo: v.tipo, desde: v.desde, hasta: v.hasta, motivo: v.motivo, file: file });
      }).then(function () { closeLayer(); return refresh(); }).then(function () { done("Solicitud enviada a tu supervisor"); }); break;
    default: busy(btn, false); return;
  }
  p.catch(fail);
}

// ─────────────────────────────────────────────────────────────────────
// Relojes y actualización automática
// ─────────────────────────────────────────────────────────────────────
setInterval(function () {
  if (S.dial && S.dial.running) {
    var el = $("#dial-timer"); if (el) el.textContent = fDur(S.dial.acc + (Date.now() - S.dial.start) / 1000);
  }
}, 500);
setInterval(function () {
  if (S.d) { var st = $("#shift-t"), r = attToday(me().id); if (st && r && !r.salida) st.textContent = fHours((Date.now() - new Date(r.entrada).getTime()) / 60000); }
}, 30000);
setInterval(function () { if (S.d && S.token && !document.hidden) refresh(true); }, REFRESH);
document.addEventListener("visibilitychange", function () { if (!document.hidden && S.d) refresh(true); });
window.addEventListener("beforeunload", function (e) { if (S.dial && S.dial.running) { e.preventDefault(); e.returnValue = ""; } });

// ─────────────────────────────────────────────────────────────────────
// Arranque
// ─────────────────────────────────────────────────────────────────────
render();
api("status").then(function (st) {
  S.needsSetup = !!st.needsSetup;
  if (S.token && !S.needsSetup) return api("bootstrap").then(function (d) { S.d = d; }).catch(function () { setToken(""); });
}).catch(function (e) {
  toast(e.message, true);
}).then(function () { S.loading = false; render(); });

window.KronoGrid = { state: S, demoReset: function () { Demo.reset(); } };
})();
