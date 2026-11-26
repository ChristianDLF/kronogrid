/* =====================================================================
 * KronoGrid · Lógica de negocio compartida
 * ---------------------------------------------------------------------
 * Este archivo es la única fuente de reglas del sistema. Lo usan:
 *   - El navegador (modo demo, guarda en localStorage)
 *   - Google Apps Script (Handlers.gs, guarda en Google Sheets)
 * No usa DOM ni servicios de Google: todo entra por `db` y `env`.
 *
 * db  = { all(t), insert(t,o), insertMany(t,arr), update(t,id,patch), remove(t,id) }
 * env = { now(), uuid(), saveFile({name,mime,data}), sheetUrl() }
 * ===================================================================== */

var KG = (function () {
  "use strict";

  var VERSION = "1.0.0";

  // ── Esquema: cada tabla = una pestaña del Sheet; cada campo = una columna
  var SCHEMA = {
    Usuarios: ["id", "email", "nombre", "rol", "puesto", "telefono", "fechaIngreso",
      "fechaNacimiento", "direccion", "contactoEmergencia", "telEmergencia",
      "metaLlamadas", "metaCorreos", "color", "activo", "passHash", "salt",
      "debeCambiarPass", "creado", "ultimoAcceso"],
    Sesiones: ["token", "userId", "creado", "expira"],
    Leads: ["id", "empresa", "contacto", "cargo", "email", "telefono", "giro", "ciudad",
      "empleados", "fuente", "valor", "etapa", "asignadoA", "proximaAccion",
      "proximaTipo", "notas", "motivoPerdida", "creado", "actualizado", "creadoPor"],
    Actividad: ["id", "userId", "leadId", "tipo", "resultado", "duracionSeg", "notas",
      "fecha"],
    Asistencia: ["id", "userId", "fecha", "entrada", "salida", "minutos", "retardo",
      "notaEntrada", "notaSalida"],
    Permisos: ["id", "userId", "tipo", "desde", "hasta", "dias", "motivo", "archivoNombre",
      "archivoUrl", "estatus", "revisadoPor", "comentario", "creado", "revisado"],
    Config: ["clave", "valor"]
  };

  var STAGES = ["Nuevo", "Contactado", "Calificado", "Cita agendada", "Propuesta",
    "Negociación", "Ganado", "Perdido"];

  var ACTIVITY_TYPES = ["Llamada", "Correo", "WhatsApp", "LinkedIn", "Reunión", "Nota"];

  var CALL_RESULTS = ["Contactado", "No contesta", "Buzón", "Número equivocado",
    "Volver a llamar", "Cita agendada", "No interesado"];

  var PERMISO_TIPOS = ["Vacaciones", "Incapacidad médica", "Asunto personal",
    "Cita médica", "Trámite", "Home office", "Otro"];

  var DEFAULT_CONFIG = {
    empresa: "Mi equipo comercial",
    metaLlamadas: "40",
    metaCorreos: "6",
    horaEntrada: "09:00",
    horaSalida: "18:00",
    toleranciaMin: "10",
    sesionHoras: "72"
  };

  var AGENT_COLORS = ["#3b82f6", "#8B5CF6", "#22c97e", "#f5a623", "#06b6d4",
    "#ec4899", "#84cc16", "#f97316"];

  // ── Errores con mensaje para el usuario
  function fail(msg, code) {
    var e = new Error(msg);
    e.kg = true;
    e.code = code || "BAD_REQUEST";
    throw e;
  }

  // ── SHA-256 puro (mismo resultado en navegador y Apps Script)
  function sha256(ascii) {
    function rrot(v, n) { return (v >>> n) | (v << (32 - n)); }
    var maxWord = Math.pow(2, 32), result = "", words = [], i, j;
    var str = unescape(encodeURIComponent(ascii));
    var bitLen = str.length * 8;
    var hash = [], k = [], primeCounter = 0, isComposite = {};
    for (var cand = 2; primeCounter < 64; cand++) {
      if (!isComposite[cand]) {
        for (i = 0; i < 313; i += cand) isComposite[i] = cand;
        hash[primeCounter] = (Math.pow(cand, 0.5) * maxWord) | 0;
        k[primeCounter++] = (Math.pow(cand, 1 / 3) * maxWord) | 0;
      }
    }
    hash = hash.slice(0, 8);
    str += "\x80";
    while (str.length % 64 - 56) str += "\x00";
    for (i = 0; i < str.length; i++) {
      j = str.charCodeAt(i);
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words.length] = ((bitLen / maxWord) | 0);
    words[words.length] = (bitLen);
    for (j = 0; j < words.length;) {
      var w = words.slice(j, j += 16), oldHash = hash;
      hash = hash.slice(0, 8);
      for (i = 0; i < 64; i++) {
        var w15 = w[i - 15], w2 = w[i - 2], a = hash[0], e = hash[4];
        var temp1 = hash[7] + (rrot(e, 6) ^ rrot(e, 11) ^ rrot(e, 25)) +
          ((e & hash[5]) ^ ((~e) & hash[6])) + k[i] +
          (w[i] = (i < 16) ? w[i] : (w[i - 16] + (rrot(w15, 7) ^ rrot(w15, 18) ^ (w15 >>> 3)) +
            w[i - 7] + (rrot(w2, 17) ^ rrot(w2, 19) ^ (w2 >>> 10))) | 0);
        var temp2 = (rrot(a, 2) ^ rrot(a, 13) ^ rrot(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }
      for (i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        var b = (hash[i] >> (j * 8)) & 255;
        result += ((b < 16) ? 0 : "") + b.toString(16);
      }
    }
    return result;
  }

  function hashPass(pass, salt) {
    var h = salt + "|" + pass;
    for (var i = 0; i < 500; i++) h = sha256(salt + h);
    return h;
  }

  // ── Utilidades
  function iso(d) { return d.toISOString(); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  // Fecha local "YYYY-MM-DD" con zona horaria fija de México (UTC-6, sin horario de verano)
  var TZ_OFFSET_MIN = -360;
  function localDate(d) {
    var t = new Date(d.getTime() + TZ_OFFSET_MIN * 60000);
    return t.getUTCFullYear() + "-" + pad(t.getUTCMonth() + 1) + "-" + pad(t.getUTCDate());
  }
  function localMinutes(d) {
    var t = new Date(d.getTime() + TZ_OFFSET_MIN * 60000);
    return t.getUTCHours() * 60 + t.getUTCMinutes();
  }
  function hhmmToMin(s) {
    var p = String(s || "0:0").split(":");
    return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
  }
  function str(v) { return v === null || v === undefined ? "" : String(v).trim(); }
  function num(v) {
    if (v === "" || v === null || v === undefined) return 0;
    var n = Number(String(v).replace(/[^0-9.\-]/g, ""));
    return isNaN(n) ? 0 : n;
  }
  function normEmail(e) { return str(e).toLowerCase(); }
  function validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }
  function pick(obj, keys) {
    var o = {};
    keys.forEach(function (k) { if (obj && obj[k] !== undefined) o[k] = obj[k]; });
    return o;
  }
  function truthy(v) { return v === true || v === "TRUE" || v === "true" || v === 1 || v === "1"; }

  function publicUser(u) {
    var o = {};
    SCHEMA.Usuarios.forEach(function (k) {
      if (k !== "passHash" && k !== "salt") o[k] = u[k];
    });
    o.activo = truthy(u.activo);
    o.debeCambiarPass = truthy(u.debeCambiarPass);
    return o;
  }

  function getConfig(db) {
    var cfg = {};
    Object.keys(DEFAULT_CONFIG).forEach(function (k) { cfg[k] = DEFAULT_CONFIG[k]; });
    db.all("Config").forEach(function (r) { if (r.clave) cfg[r.clave] = str(r.valor); });
    return cfg;
  }

  function setConfigKey(db, clave, valor) {
    var rows = db.all("Config");
    var found = null;
    rows.forEach(function (r) { if (r.clave === clave) found = r; });
    if (found) db.update("Config", clave, { valor: String(valor) });
    else db.insert("Config", { clave: clave, valor: String(valor) });
  }

  function findUserByEmail(db, email) {
    var e = normEmail(email), u = null;
    db.all("Usuarios").forEach(function (r) { if (normEmail(r.email) === e) u = r; });
    return u;
  }
  function findById(db, table, id) {
    var o = null;
    db.all(table).forEach(function (r) { if (String(r.id) === String(id)) o = r; });
    return o;
  }

  function isSup(user) { return user.rol === "supervisor"; }
  function requireSup(user) { if (!isSup(user)) fail("Solo el supervisor puede hacer esto.", "FORBIDDEN"); }

  function newSalt(env) { return env.uuid().replace(/-/g, "").slice(0, 16); }

  function createSession(db, env, user) {
    var cfg = getConfig(db);
    var now = env.now();
    var exp = new Date(now.getTime() + num(cfg.sesionHoras || 72) * 3600000);
    var token = env.uuid() + env.uuid().replace(/-/g, "");
    db.insert("Sesiones", { token: token, userId: user.id, creado: iso(now), expira: iso(exp) });
    db.update("Usuarios", user.id, { ultimoAcceso: iso(now) });
    return token;
  }

  function auth(db, env, token) {
    if (!token) fail("Tu sesión expiró. Vuelve a entrar.", "AUTH");
    var s = null;
    db.all("Sesiones").forEach(function (r) { if (r.token === token) s = r; });
    if (!s || new Date(s.expira).getTime() < env.now().getTime()) fail("Tu sesión expiró. Vuelve a entrar.", "AUTH");
    var u = findById(db, "Usuarios", s.userId);
    if (!u || !truthy(u.activo)) fail("Usuario inactivo.", "AUTH");
    return u;
  }

  function leadVisible(user, lead) {
    return isSup(user) || String(lead.asignadoA) === String(user.id);
  }

  function logActivity(db, env, userId, leadId, tipo, resultado, notas, duracion) {
    var a = {
      id: env.uuid(), userId: userId, leadId: leadId || "", tipo: tipo,
      resultado: resultado || "", duracionSeg: duracion || 0, notas: notas || "",
      fecha: iso(env.now())
    };
    db.insert("Actividad", a);
    return a;
  }

  // ── Normalización de leads (import y alta manual)
  var LEAD_EDITABLE = ["empresa", "contacto", "cargo", "email", "telefono", "giro", "ciudad",
    "empleados", "fuente", "valor", "etapa", "asignadoA", "proximaAccion", "proximaTipo",
    "notas", "motivoPerdida"];

  function cleanLead(input) {
    var o = {};
    LEAD_EDITABLE.forEach(function (k) {
      if (input[k] !== undefined) o[k] = k === "valor" ? num(input[k]) : str(input[k]);
    });
    if (o.email !== undefined) o.email = o.email.toLowerCase();
    if (o.etapa !== undefined && STAGES.indexOf(o.etapa) < 0) o.etapa = "Nuevo";
    return o;
  }

  function daysBetween(a, b) {
    var d1 = new Date(a + "T00:00:00Z"), d2 = new Date(b + "T00:00:00Z");
    return Math.round((d2 - d1) / 86400000) + 1;
  }

  // ===================================================================
  // HANDLERS
  // ===================================================================
  var H = {};

  // ── Arranque
  H.status = function (db, env) {
    return { needsSetup: db.all("Usuarios").length === 0, version: VERSION };
  };

  H.setup = function (db, env, p) {
    if (db.all("Usuarios").length > 0) fail("El sistema ya tiene un supervisor.");
    var email = normEmail(p.email);
    if (!str(p.nombre)) fail("Escribe tu nombre.");
    if (!validEmail(email)) fail("Correo no válido.");
    if (str(p.password).length < 8) fail("La contraseña debe tener al menos 8 caracteres.");
    if (str(p.empresa)) setConfigKey(db, "empresa", str(p.empresa));
    var salt = newSalt(env);
    var u = {
      id: env.uuid(), email: email, nombre: str(p.nombre), rol: "supervisor",
      puesto: "Supervisor", activo: true, color: "#E63329", salt: salt,
      passHash: hashPass(p.password, salt), debeCambiarPass: false,
      creado: iso(env.now()), fechaIngreso: localDate(env.now())
    };
    db.insert("Usuarios", u);
    var token = createSession(db, env, u);
    return { token: token, user: publicUser(u) };
  };

  H.login = function (db, env, p) {
    var u = findUserByEmail(db, p.email);
    if (!u || hashPass(str(p.password), u.salt) !== u.passHash) fail("Correo o contraseña incorrectos.", "AUTH");
    if (!truthy(u.activo)) fail("Tu usuario está desactivado. Habla con tu supervisor.", "AUTH");
    var token = createSession(db, env, u);
    return { token: token, user: publicUser(findById(db, "Usuarios", u.id)) };
  };

  H.logout = function (db, env, p) {
    db.all("Sesiones").forEach(function (s) { if (s.token === p.token) db.remove("Sesiones", s.token); });
    return { ok: true };
  };

  // ── Carga completa según rol
  H.bootstrap = function (db, env, p, user) {
    var sup = isSup(user);
    var cfg = getConfig(db);
    var users = db.all("Usuarios").map(publicUser);
    var leads = db.all("Leads").filter(function (l) { return leadVisible(user, l); });
    var cutoff = new Date(env.now().getTime() - 90 * 86400000).toISOString();
    var acts = db.all("Actividad").filter(function (a) {
      return a.fecha >= cutoff && (sup || String(a.userId) === String(user.id));
    });
    var att = db.all("Asistencia").filter(function (a) {
      return a.fecha >= cutoff.slice(0, 10) && (sup || String(a.userId) === String(user.id));
    });
    var perms = db.all("Permisos").filter(function (r) { return sup || String(r.userId) === String(user.id); });
    if (!sup) {
      users = users.map(function (u) {
        return String(u.id) === String(user.id) ? u : pick(u, ["id", "nombre", "rol", "color", "activo", "puesto"]);
      });
    }
    return {
      user: publicUser(user), config: cfg, users: users, leads: leads, activity: acts,
      attendance: att, permisos: perms, stages: STAGES, activityTypes: ACTIVITY_TYPES,
      callResults: CALL_RESULTS, permisoTipos: PERMISO_TIPOS,
      sheetUrl: sup && env.sheetUrl ? env.sheetUrl() : "", serverTime: iso(env.now()),
      today: localDate(env.now())
    };
  };

  // ── Perfil
  H.updateProfile = function (db, env, p, user) {
    var patch = pick(p.patch || {}, ["nombre", "telefono", "fechaNacimiento", "direccion",
      "contactoEmergencia", "telEmergencia"]);
    Object.keys(patch).forEach(function (k) { patch[k] = str(patch[k]); });
    if (patch.nombre === "") fail("El nombre no puede ir vacío.");
    return { user: publicUser(db.update("Usuarios", user.id, patch)) };
  };

  H.changePassword = function (db, env, p, user) {
    if (hashPass(str(p.actual), user.salt) !== user.passHash) fail("La contraseña actual no coincide.");
    if (str(p.nueva).length < 8) fail("La nueva contraseña debe tener al menos 8 caracteres.");
    var salt = newSalt(env);
    var u = db.update("Usuarios", user.id, { salt: salt, passHash: hashPass(p.nueva, salt), debeCambiarPass: false });
    return { user: publicUser(u) };
  };

  // ── Equipo (supervisor)
  H.createUser = function (db, env, p, user) {
    requireSup(user);
    var email = normEmail(p.email);
    if (!str(p.nombre)) fail("Escribe el nombre.");
    if (!validEmail(email)) fail("Correo no válido.");
    if (findUserByEmail(db, email)) fail("Ya existe un usuario con ese correo.");
    if (str(p.password).length < 8) fail("La contraseña temporal debe tener al menos 8 caracteres.");
    var rol = p.rol === "supervisor" ? "supervisor" : "agente";
    var count = db.all("Usuarios").length;
    var salt = newSalt(env);
    var u = {
      id: env.uuid(), email: email, nombre: str(p.nombre), rol: rol,
      puesto: str(p.puesto) || (rol === "supervisor" ? "Supervisor" : "Ejecutivo comercial"),
      telefono: str(p.telefono), fechaIngreso: str(p.fechaIngreso) || localDate(env.now()),
      metaLlamadas: str(p.metaLlamadas), metaCorreos: str(p.metaCorreos),
      color: AGENT_COLORS[count % AGENT_COLORS.length], activo: true,
      salt: salt, passHash: hashPass(p.password, salt), debeCambiarPass: true,
      creado: iso(env.now())
    };
    db.insert("Usuarios", u);
    return { user: publicUser(u) };
  };

  H.updateUser = function (db, env, p, user) {
    requireSup(user);
    var target = findById(db, "Usuarios", p.id);
    if (!target) fail("Usuario no encontrado.");
    var patch = pick(p.patch || {}, ["nombre", "rol", "puesto", "telefono", "fechaIngreso",
      "metaLlamadas", "metaCorreos", "activo", "color"]);
    if (patch.rol && patch.rol !== "supervisor") patch.rol = "agente";
    if (String(target.id) === String(user.id) && (patch.activo === false || patch.rol === "agente")) {
      fail("No puedes desactivarte ni quitarte el rol de supervisor a ti mismo.");
    }
    if (p.patch && p.patch.email !== undefined) {
      var e = normEmail(p.patch.email);
      if (!validEmail(e)) fail("Correo no válido.");
      var other = findUserByEmail(db, e);
      if (other && String(other.id) !== String(target.id)) fail("Ese correo ya está en uso.");
      patch.email = e;
    }
    if (p.newPassword) {
      if (str(p.newPassword).length < 8) fail("La contraseña debe tener al menos 8 caracteres.");
      patch.salt = newSalt(env);
      patch.passHash = hashPass(p.newPassword, patch.salt);
      patch.debeCambiarPass = true;
    }
    return { user: publicUser(db.update("Usuarios", target.id, patch)) };
  };

  // ── Leads
  H.createLead = function (db, env, p, user) {
    var l = cleanLead(p.lead || {});
    if (!l.empresa && !l.contacto) fail("Escribe al menos la empresa o el contacto.");
    if (!isSup(user)) l.asignadoA = user.id;
    var now = iso(env.now());
    l.id = env.uuid(); l.etapa = l.etapa || "Nuevo"; l.creado = now; l.actualizado = now;
    l.creadoPor = user.id; l.fuente = l.fuente || "Manual";
    db.insert("Leads", l);
    logActivity(db, env, user.id, l.id, "Sistema", "Lead creado", "", 0);
    return { lead: l };
  };

  H.updateLead = function (db, env, p, user) {
    var lead = findById(db, "Leads", p.id);
    if (!lead || !leadVisible(user, lead)) fail("Lead no encontrado.");
    var patch = cleanLead(p.patch || {});
    if (!isSup(user)) delete patch.asignadoA;
    patch.actualizado = iso(env.now());
    if (patch.etapa && patch.etapa !== lead.etapa) {
      logActivity(db, env, user.id, lead.id, "Etapa", lead.etapa + " → " + patch.etapa, patch.motivoPerdida || "", 0);
    }
    if (patch.asignadoA !== undefined && String(patch.asignadoA) !== String(lead.asignadoA)) {
      logActivity(db, env, user.id, lead.id, "Asignación", "Reasignado", "", 0);
    }
    return { lead: db.update("Leads", lead.id, patch) };
  };

  H.deleteLeads = function (db, env, p, user) {
    requireSup(user);
    var ids = p.ids || [];
    ids.forEach(function (id) { db.remove("Leads", id); });
    return { deleted: ids.length };
  };

  H.assignLeads = function (db, env, p, user) {
    requireSup(user);
    var ids = p.ids || [];
    var agentId = str(p.agentId);
    if (agentId && !findById(db, "Usuarios", agentId)) fail("Agente no encontrado.");
    var now = iso(env.now());
    ids.forEach(function (id) { db.update("Leads", id, { asignadoA: agentId, actualizado: now }); });
    logActivity(db, env, user.id, "", "Asignación", ids.length + " leads asignados", agentId, 0);
    return { updated: ids.length };
  };

  // rows: [{empresa, contacto, ...}], mode: "none" | "agent" | "roundrobin"
  H.importLeads = function (db, env, p, user) {
    requireSup(user);
    var rows = p.rows || [];
    if (!rows.length) fail("El archivo no trae filas.");
    if (rows.length > 5000) fail("Máximo 5,000 leads por importación.");
    var agents = (p.agentIds && p.agentIds.length ? p.agentIds : db.all("Usuarios")
      .filter(function (u) { return u.rol === "agente" && truthy(u.activo); })
      .map(function (u) { return u.id; }));
    var existing = {};
    if (p.skipDuplicates) {
      db.all("Leads").forEach(function (l) {
        if (l.email) existing["e:" + l.email] = 1;
        if (l.empresa) existing["c:" + l.empresa.toLowerCase() + "|" + str(l.contacto).toLowerCase()] = 1;
      });
    }
    var now = iso(env.now()), out = [], skipped = 0, rr = 0;
    rows.forEach(function (r) {
      var l = cleanLead(r);
      if (!l.empresa && !l.contacto && !l.email && !l.telefono) { skipped++; return; }
      var keyE = l.email ? "e:" + l.email : null;
      var keyC = l.empresa ? "c:" + l.empresa.toLowerCase() + "|" + str(l.contacto).toLowerCase() : null;
      if (p.skipDuplicates && ((keyE && existing[keyE]) || (keyC && existing[keyC]))) { skipped++; return; }
      if (keyE) existing[keyE] = 1;
      if (keyC) existing[keyC] = 1;
      if (p.mode === "agent") l.asignadoA = str(p.agentId);
      else if (p.mode === "roundrobin" && agents.length) { l.asignadoA = agents[rr % agents.length]; rr++; }
      else l.asignadoA = l.asignadoA || "";
      l.id = env.uuid(); l.etapa = l.etapa || "Nuevo"; l.fuente = l.fuente || str(p.fuente) || "Importación";
      l.creado = now; l.actualizado = now; l.creadoPor = user.id;
      out.push(l);
    });
    if (out.length) db.insertMany("Leads", out);
    logActivity(db, env, user.id, "", "Importación", out.length + " leads importados", str(p.fileName), 0);
    return { imported: out.length, skipped: skipped };
  };

  // ── Actividad / control de llamadas
  H.logActivity = function (db, env, p, user) {
    var tipo = ACTIVITY_TYPES.indexOf(p.tipo) >= 0 ? p.tipo : "Nota";
    var lead = null;
    if (p.leadId) {
      lead = findById(db, "Leads", p.leadId);
      if (!lead || !leadVisible(user, lead)) fail("Lead no encontrado.");
    }
    var a = logActivity(db, env, user.id, p.leadId, tipo, str(p.resultado), str(p.notas),
      Math.max(0, Math.round(num(p.duracionSeg))));
    var updatedLead = null;
    if (lead) {
      var patch = { actualizado: iso(env.now()) };
      if (p.etapa && STAGES.indexOf(p.etapa) >= 0 && p.etapa !== lead.etapa) {
        logActivity(db, env, user.id, lead.id, "Etapa", lead.etapa + " → " + p.etapa, "", 0);
        patch.etapa = p.etapa;
      } else if (lead.etapa === "Nuevo" && (tipo === "Llamada" && p.resultado === "Contactado")) {
        patch.etapa = "Contactado";
      }
      if (p.proximaAccion !== undefined) { patch.proximaAccion = str(p.proximaAccion); patch.proximaTipo = str(p.proximaTipo); }
      updatedLead = db.update("Leads", lead.id, patch);
    }
    return { activity: a, lead: updatedLead };
  };

  // ── Asistencia (entradas y salidas)
  H.checkIn = function (db, env, p, user) {
    var now = env.now(), today = localDate(now), cfg = getConfig(db);
    var open = null;
    db.all("Asistencia").forEach(function (r) {
      if (String(r.userId) === String(user.id) && r.fecha === today) open = r;
    });
    if (open) fail("Ya registraste tu entrada hoy.");
    var retardo = localMinutes(now) > hhmmToMin(cfg.horaEntrada) + num(cfg.toleranciaMin);
    var r = { id: env.uuid(), userId: user.id, fecha: today, entrada: iso(now), salida: "",
      minutos: 0, retardo: retardo, notaEntrada: str(p.nota), notaSalida: "" };
    db.insert("Asistencia", r);
    return { record: r };
  };

  H.checkOut = function (db, env, p, user) {
    var now = env.now(), today = localDate(now), open = null;
    db.all("Asistencia").forEach(function (r) {
      if (String(r.userId) === String(user.id) && r.fecha === today && !r.salida) open = r;
    });
    if (!open) fail("No tienes una entrada abierta hoy.");
    var mins = Math.round((now.getTime() - new Date(open.entrada).getTime()) / 60000);
    return { record: db.update("Asistencia", open.id, { salida: iso(now), minutos: mins, notaSalida: str(p.nota) }) };
  };

  // ── Permisos e incidencias
  H.requestPermiso = function (db, env, p, user) {
    var tipo = PERMISO_TIPOS.indexOf(p.tipo) >= 0 ? p.tipo : "Otro";
    var desde = str(p.desde), hasta = str(p.hasta) || desde;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(desde)) fail("Elige la fecha de inicio.");
    if (hasta < desde) fail("La fecha final no puede ser antes de la inicial.");
    if (!str(p.motivo)) fail("Escribe el motivo.");
    var url = "", nombre = "";
    if (p.file && p.file.data) {
      if (p.file.data.length > 7000000) fail("El archivo es muy grande (máximo 5 MB).");
      nombre = str(p.file.name);
      url = env.saveFile({ name: nombre, mime: p.file.mime, data: p.file.data, userName: user.nombre });
    }
    var r = { id: env.uuid(), userId: user.id, tipo: tipo, desde: desde, hasta: hasta,
      dias: daysBetween(desde, hasta), motivo: str(p.motivo), archivoNombre: nombre, archivoUrl: url,
      estatus: "Pendiente", revisadoPor: "", comentario: "", creado: iso(env.now()), revisado: "" };
    db.insert("Permisos", r);
    return { permiso: r };
  };

  H.reviewPermiso = function (db, env, p, user) {
    requireSup(user);
    var r = findById(db, "Permisos", p.id);
    if (!r) fail("Solicitud no encontrada.");
    if (["Aprobado", "Rechazado"].indexOf(p.estatus) < 0) fail("Estatus no válido.");
    return { permiso: db.update("Permisos", r.id, { estatus: p.estatus, comentario: str(p.comentario),
      revisadoPor: user.id, revisado: iso(env.now()) }) };
  };

  H.cancelPermiso = function (db, env, p, user) {
    var r = findById(db, "Permisos", p.id);
    if (!r || String(r.userId) !== String(user.id)) fail("Solicitud no encontrada.");
    if (r.estatus !== "Pendiente") fail("Solo puedes cancelar solicitudes pendientes.");
    return { permiso: db.update("Permisos", r.id, { estatus: "Cancelado", revisado: iso(env.now()) }) };
  };

  // ── Configuración
  H.updateConfig = function (db, env, p, user) {
    requireSup(user);
    var patch = pick(p.patch || {}, ["empresa", "metaLlamadas", "metaCorreos", "horaEntrada",
      "horaSalida", "toleranciaMin", "sesionHoras"]);
    Object.keys(patch).forEach(function (k) { setConfigKey(db, k, str(patch[k])); });
    return { config: getConfig(db) };
  };

  // ── Despachador único
  var PUBLIC = { status: 1, setup: 1, login: 1, logout: 1 };

  function dispatch(db, env, payload) {
    try {
      var action = payload && payload.action;
      if (!action || !H[action]) fail("Acción desconocida: " + action);
      var user = PUBLIC[action] ? null : auth(db, env, payload.token);
      if (user && truthy(user.debeCambiarPass) && ["changePassword", "bootstrap"].indexOf(action) < 0) {
        fail("Primero cambia tu contraseña temporal.", "CHANGE_PASS");
      }
      var data = H[action](db, env, payload, user);
      return { ok: true, data: data };
    } catch (e) {
      return { ok: false, error: e.kg ? e.message : ("Error interno: " + (e && e.message)), code: e.code || "ERROR" };
    }
  }

  return {
    VERSION: VERSION, SCHEMA: SCHEMA, STAGES: STAGES, ACTIVITY_TYPES: ACTIVITY_TYPES,
    CALL_RESULTS: CALL_RESULTS, PERMISO_TIPOS: PERMISO_TIPOS, DEFAULT_CONFIG: DEFAULT_CONFIG,
    AGENT_COLORS: AGENT_COLORS, dispatch: dispatch, sha256: sha256, hashPass: hashPass,
    localDate: localDate, handlers: H
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = KG;
