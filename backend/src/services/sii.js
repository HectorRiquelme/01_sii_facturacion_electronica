// Cliente del SII: solicitud de semilla, firma, obtencion de token, envio de DTE y consulta de estado.
const axios = require('axios');
const xml2js = require('xml2js');
const signer = require('./signer');

const BASE_URL = process.env.SII_URL_BASE || 'https://maullin.sii.cl/DTEWS';

const parser = new xml2js.Parser({ explicitArray: false, ignoreAttrs: false });

/**
 * Obtiene una semilla del SII (primer paso en la autenticacion).
 */
async function obtenerSemilla() {
  const url = `${BASE_URL}/CrSeed.jws`;
  const soapBody = `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:def="http://DefaultNamespace">
  <soapenv:Header/>
  <soapenv:Body>
    <def:getSeed/>
  </soapenv:Body>
</soapenv:Envelope>`;

  const resp = await axios.post(url, soapBody, {
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      'SOAPAction': ''
    },
    timeout: 30000
  });

  // La respuesta envuelve un XML con el bloque <SEMILLA>
  const match = resp.data.match(/<SEMILLA>(\d+)<\/SEMILLA>/);
  if (!match) {
    throw new Error('No se pudo obtener semilla del SII');
  }
  return match[1];
}

/**
 * Obtiene un token de sesion del SII firmando la semilla con el certificado.
 */
async function obtenerToken() {
  const semilla = await obtenerSemilla();
  const xmlFirmado = signer.firmarSemilla(semilla);

  const url = `${BASE_URL}/GetTokenFromSeed.jws`;
  const soapBody = `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:def="http://DefaultNamespace">
  <soapenv:Header/>
  <soapenv:Body>
    <def:getToken>
      <pszXml><![CDATA[${xmlFirmado}]]></pszXml>
    </def:getToken>
  </soapenv:Body>
</soapenv:Envelope>`;

  const resp = await axios.post(url, soapBody, {
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      'SOAPAction': ''
    },
    timeout: 30000
  });

  const match = resp.data.match(/<TOKEN>([^<]+)<\/TOKEN>/);
  if (!match) {
    throw new Error('No se pudo obtener token del SII');
  }
  return match[1];
}

/**
 * Envia un DTE (envolvente) al SII mediante upload multipart.
 * El SII retorna un TRACKID que identifica el envio.
 *
 * @param {string} xmlEnvio - XML del sobre DTE (EnvioDTE)
 * @param {string} rutEnvia - RUT del contribuyente que envia (sin digito)
 * @param {string} dvEnvia - Digito verificador
 * @param {string} rutEmpresa - RUT emisor del DTE (sin digito)
 * @param {string} dvEmpresa - Digito verificador del emisor
 */
async function enviarDte(xmlEnvio, rutEnvia, dvEnvia, rutEmpresa, dvEmpresa) {
  const token = await obtenerToken();
  const url = `${BASE_URL.replace('/DTEWS', '')}/cgi_dte/UPL/DTEUpload`;

  const boundary = '----SIIDTEBoundary' + Date.now();
  const body =
    `--${boundary}\r\n` +
    `Content-Disposition: form-data; name="rutSender"\r\n\r\n${rutEnvia}\r\n` +
    `--${boundary}\r\n` +
    `Content-Disposition: form-data; name="dvSender"\r\n\r\n${dvEnvia}\r\n` +
    `--${boundary}\r\n` +
    `Content-Disposition: form-data; name="rutCompany"\r\n\r\n${rutEmpresa}\r\n` +
    `--${boundary}\r\n` +
    `Content-Disposition: form-data; name="dvCompany"\r\n\r\n${dvEmpresa}\r\n` +
    `--${boundary}\r\n` +
    `Content-Disposition: form-data; name="archivo"; filename="envio.xml"\r\n` +
    `Content-Type: text/xml\r\n\r\n${xmlEnvio}\r\n` +
    `--${boundary}--\r\n`;

  const resp = await axios.post(url, body, {
    headers: {
      'User-Agent': 'Mozilla/4.0 (compatible; PROG 1.0; Windows NT)',
      'Accept': 'image/gif, image/x-xbitmap, image/jpeg, image/pjpeg, */*',
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Cookie': `TOKEN=${token}`
    },
    timeout: 60000,
    maxRedirects: 0,
    validateStatus: () => true
  });

  const parsed = await parser.parseStringPromise(resp.data).catch(() => null);
  const trackId = parsed?.RECEPCIONDTE?.TRACKID || resp.data.match(/<TRACKID>(\d+)<\/TRACKID>/)?.[1];
  const estado = parsed?.RECEPCIONDTE?.STATUS || resp.data.match(/<STATUS>([^<]+)<\/STATUS>/)?.[1];

  return {
    trackId: trackId || null,
    estado: estado || 'DESCONOCIDO',
    raw: resp.data
  };
}

/**
 * Consulta el estado de un envio DTE al SII usando el track id.
 */
async function consultarEstado(trackId, rutEmpresa, dvEmpresa) {
  const token = await obtenerToken();
  const url = `${BASE_URL}/QueryEstUp.jws`;

  const soapBody = `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:def="http://DefaultNamespace">
  <soapenv:Header/>
  <soapenv:Body>
    <def:getEstUp>
      <Rut>${rutEmpresa}</Rut>
      <Dv>${dvEmpresa}</Dv>
      <TrackId>${trackId}</TrackId>
      <Token>${token}</Token>
    </def:getEstUp>
  </soapenv:Body>
</soapenv:Envelope>`;

  const resp = await axios.post(url, soapBody, {
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      'SOAPAction': ''
    },
    timeout: 30000
  });

  const estadoMatch = resp.data.match(/<ESTADO>([^<]+)<\/ESTADO>/);
  const glosaMatch = resp.data.match(/<GLOSA>([^<]+)<\/GLOSA>/);
  return {
    estado: estadoMatch ? estadoMatch[1] : 'DESCONOCIDO',
    glosa: glosaMatch ? glosaMatch[1] : '',
    raw: resp.data
  };
}

module.exports = {
  obtenerSemilla,
  obtenerToken,
  enviarDte,
  consultarEstado
};
