// Servidor Express principal para el sistema de facturacion electronica SII
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const db = require('./db');
const dteRoutes = require('./routes/dte');
const authRoutes = require('./routes/auth');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Inicializar base de datos
db.init();

// Rutas
app.use('/api/dte', dteRoutes);
app.use('/api/auth', authRoutes);

// Ruta de salud
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    ambiente: process.env.SII_AMBIENTE || 'certificacion',
    rut_empresa: process.env.RUT_EMPRESA || 'no-configurado',
    razon_social: process.env.RAZON_SOCIAL || 'no-configurado'
  });
});

// Manejo global de errores
app.use((err, req, res, next) => {
  console.error('[ERROR]', err);
  res.status(err.status || 500).json({
    error: err.message || 'Error interno del servidor',
    detalle: err.detalle || undefined
  });
});

app.listen(PORT, () => {
  console.log(`Backend SII Facturacion Electronica escuchando en http://localhost:${PORT}`);
  console.log(`Ambiente: ${process.env.SII_AMBIENTE || 'certificacion'}`);
  console.log(`RUT Empresa: ${process.env.RUT_EMPRESA || 'no-configurado'}`);
});
