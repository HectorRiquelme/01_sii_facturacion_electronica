// Capa de acceso a la base de datos SQLite usando better-sqlite3
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const DB_DIR = path.resolve(__dirname, '..', 'data');
const DB_PATH = path.join(DB_DIR, 'sii.db');

let db;

function init() {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS dtes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo INTEGER NOT NULL,
      folio INTEGER NOT NULL,
      rut_receptor TEXT NOT NULL,
      razon_social_receptor TEXT,
      monto_neto INTEGER NOT NULL DEFAULT 0,
      monto_iva INTEGER NOT NULL DEFAULT 0,
      monto_total INTEGER NOT NULL,
      estado TEXT NOT NULL DEFAULT 'GENERADO',
      track_id TEXT,
      xml TEXT NOT NULL,
      detalle TEXT,
      fecha_emision TEXT NOT NULL,
      fecha_creacion TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(tipo, folio)
    );

    CREATE TABLE IF NOT EXISTS folios (
      tipo INTEGER PRIMARY KEY,
      ultimo_folio INTEGER NOT NULL DEFAULT 0
    );
  `);

  // Asegurar contadores iniciales para factura (33) y boleta (39)
  const ensureFolio = db.prepare('INSERT OR IGNORE INTO folios (tipo, ultimo_folio) VALUES (?, 0)');
  ensureFolio.run(33);
  ensureFolio.run(39);

  return db;
}

function getDb() {
  if (!db) init();
  return db;
}

function siguienteFolio(tipo) {
  const database = getDb();
  const tx = database.transaction((t) => {
    const row = database.prepare('SELECT ultimo_folio FROM folios WHERE tipo = ?').get(t);
    const siguiente = (row ? row.ultimo_folio : 0) + 1;
    database.prepare('UPDATE folios SET ultimo_folio = ? WHERE tipo = ?').run(siguiente, t);
    return siguiente;
  });
  return tx(tipo);
}

function insertarDte(dte) {
  const database = getDb();
  const stmt = database.prepare(`
    INSERT INTO dtes (tipo, folio, rut_receptor, razon_social_receptor, monto_neto, monto_iva, monto_total, estado, xml, detalle, fecha_emision)
    VALUES (@tipo, @folio, @rut_receptor, @razon_social_receptor, @monto_neto, @monto_iva, @monto_total, @estado, @xml, @detalle, @fecha_emision)
  `);
  const info = stmt.run(dte);
  return info.lastInsertRowid;
}

function listarDtes() {
  const database = getDb();
  return database.prepare(`
    SELECT id, tipo, folio, rut_receptor, razon_social_receptor, monto_neto, monto_iva, monto_total, estado, track_id, fecha_emision, fecha_creacion
    FROM dtes
    ORDER BY fecha_creacion DESC
  `).all();
}

function obtenerDte(id) {
  const database = getDb();
  return database.prepare('SELECT * FROM dtes WHERE id = ?').get(id);
}

function actualizarEstado(id, estado, trackId) {
  const database = getDb();
  return database.prepare('UPDATE dtes SET estado = ?, track_id = COALESCE(?, track_id) WHERE id = ?')
    .run(estado, trackId || null, id);
}

module.exports = {
  init,
  getDb,
  siguienteFolio,
  insertarDte,
  listarDtes,
  obtenerDte,
  actualizarEstado
};
