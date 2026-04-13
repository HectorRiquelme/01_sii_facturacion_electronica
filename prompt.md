# Prompt 1 - Facturacion Electronica SII

**Stack:** Node.js, Express, XML, firma digital X.509, SQLite

---

Crea un sistema de facturacion electronica chilena conectado al ambiente de certificacion del SII. Node.js + Express. Usa la libreria "simple-factura" o implementacion propia con xml-crypto para firmar DTEs. Conecta con el WSDL de certificacion del SII (https://maullin.sii.cl/DTEWS/). Implementa: autenticacion con certificado digital .pfx, generacion de DTE tipo 33 (factura) y tipo 39 (boleta), envio al SII via SOAP, consulta de estado de DTE, descarga de PDF con timbre. Base de datos SQLite para registro de DTEs. Panel admin web con React para emitir y consultar documentos. Variables de entorno para RUT empresa, certificado .pfx y password. Incluir README con instrucciones para obtener certificado digital de prueba en el SII.

---

**IMPORTANTE:** No incluyas referencias a Claude, Claude Code, Anthropic ni ningun asistente IA en commits, README, package.json, comentarios de codigo ni en ningun archivo del proyecto. El unico autor debe ser "Hector Riquelme" con el email y usuario de GitHub "HectorRiquelme".
