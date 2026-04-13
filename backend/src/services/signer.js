// Servicio de firma digital de DTEs usando xml-crypto y certificados .pfx
const fs = require('fs');
const path = require('path');
const forge = require('node-forge');
const { SignedXml } = require('xml-crypto');

// Cache del certificado cargado
let cacheCert = null;

/**
 * Carga el certificado desde un archivo .pfx y retorna PEM del certificado y la clave privada.
 * Utiliza CERT_PFX_PATH y CERT_PFX_PASSWORD desde variables de entorno.
 */
function cargarCertificado() {
  if (cacheCert) return cacheCert;

  const pfxPath = process.env.CERT_PFX_PATH;
  const pfxPassword = process.env.CERT_PFX_PASSWORD || '';

  if (!pfxPath) {
    throw new Error('CERT_PFX_PATH no configurado en variables de entorno');
  }

  const absPath = path.isAbsolute(pfxPath)
    ? pfxPath
    : path.resolve(__dirname, '..', '..', pfxPath);

  if (!fs.existsSync(absPath)) {
    throw new Error(`Archivo de certificado no encontrado en: ${absPath}`);
  }

  const pfxBuffer = fs.readFileSync(absPath);
  const p12Der = forge.util.createBuffer(pfxBuffer.toString('binary'));
  const p12Asn1 = forge.asn1.fromDer(p12Der);
  const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, pfxPassword);

  let privateKey = null;
  let certificate = null;

  // Extraer clave privada
  const keyBags = p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag });
  const keyBag = keyBags[forge.pki.oids.pkcs8ShroudedKeyBag];
  if (keyBag && keyBag.length > 0) {
    privateKey = keyBag[0].key;
  } else {
    const kBags = p12.getBags({ bagType: forge.pki.oids.keyBag });
    if (kBags[forge.pki.oids.keyBag] && kBags[forge.pki.oids.keyBag].length > 0) {
      privateKey = kBags[forge.pki.oids.keyBag][0].key;
    }
  }

  // Extraer certificado
  const certBags = p12.getBags({ bagType: forge.pki.oids.certBag });
  const certBag = certBags[forge.pki.oids.certBag];
  if (certBag && certBag.length > 0) {
    certificate = certBag[0].cert;
  }

  if (!privateKey || !certificate) {
    throw new Error('No se pudo extraer clave privada o certificado del archivo .pfx');
  }

  const privateKeyPem = forge.pki.privateKeyToPem(privateKey);
  const certPem = forge.pki.certificateToPem(certificate);

  // Extraer bytes base64 del certificado para el elemento X509Certificate
  const certBase64 = certPem
    .replace(/-----BEGIN CERTIFICATE-----/g, '')
    .replace(/-----END CERTIFICATE-----/g, '')
    .replace(/\s+/g, '');

  // Extraer modulus y exponent publicos para KeyInfo/KeyValue
  const publicKey = forge.pki.setRsaPublicKey(privateKey.n, privateKey.e);
  const modulusBase64 = Buffer.from(publicKey.n.toByteArray()).toString('base64');
  const exponentBase64 = Buffer.from(publicKey.e.toByteArray()).toString('base64');

  cacheCert = {
    privateKeyPem,
    certPem,
    certBase64,
    modulusBase64,
    exponentBase64
  };
  return cacheCert;
}

/**
 * Firma un nodo XML (el nodo <DTE> o el nodo <Documento>) usando xmldsig enveloped.
 * Retorna el XML firmado como string.
 *
 * @param {string} xml - XML completo
 * @param {string} referenceUri - URI de referencia (ej. "#F33T1")
 * @param {string} xpath - XPath del nodo donde se inserta la firma
 */
function firmarXml(xml, referenceUri, xpath) {
  const cert = cargarCertificado();

  const sig = new SignedXml({
    privateKey: cert.privateKeyPem,
    publicCert: cert.certPem,
    signatureAlgorithm: 'http://www.w3.org/2000/09/xmldsig#rsa-sha1',
    canonicalizationAlgorithm: 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315'
  });

  sig.addReference({
    xpath: xpath || `//*[@ID='${referenceUri.replace('#', '')}']`,
    digestAlgorithm: 'http://www.w3.org/2000/09/xmldsig#sha1',
    transforms: ['http://www.w3.org/TR/2001/REC-xml-c14n-20010315'],
    uri: referenceUri
  });

  // KeyInfo con KeyValue + X509Certificate (formato esperado por el SII)
  sig.getKeyInfoContent = () => {
    return `<KeyValue><RSAKeyValue><Modulus>${cert.modulusBase64}</Modulus><Exponent>${cert.exponentBase64}</Exponent></RSAKeyValue></KeyValue><X509Data><X509Certificate>${cert.certBase64}</X509Certificate></X509Data>`;
  };

  sig.computeSignature(xml, {
    location: {
      reference: xpath || `//*[local-name(.)='Documento']`,
      action: 'after'
    }
  });

  return sig.getSignedXml();
}

/**
 * Firma el token de semilla devuelto por el SII para solicitar token de sesion.
 * La estructura XML del getToken del SII requiere firmar el bloque <getToken>.
 */
function firmarSemilla(semilla) {
  const xmlSemilla = `<getToken><item><Semilla>${semilla}</Semilla></item></getToken>`;
  return firmarXml(xmlSemilla, '', `//*[local-name(.)='getToken']`);
}

module.exports = {
  cargarCertificado,
  firmarXml,
  firmarSemilla
};
