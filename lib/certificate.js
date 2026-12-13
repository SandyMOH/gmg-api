/**
 * certificate.js
 *
 * Builds the official "Certified THERMAL-XR® Applicator" certificate as a one-page PDF.
 * Uses pdf-lib (plain JavaScript): no browser to install on the server.
 */

const fs = require('fs');
const path = require('path');
const { PDFDocument, rgb } = require('pdf-lib');
const fontkit = require('@pdf-lib/fontkit');

const ASSETS = path.join(__dirname, '..', 'assets');

// Loaded once: they never change while the server runs
let assets;
function loadAssets() {
  assets ??= {
    regular: fs.readFileSync(path.join(ASSETS, 'fonts', 'Poppins-Regular.ttf')),
    semiBold: fs.readFileSync(path.join(ASSETS, 'fonts', 'Poppins-SemiBold.ttf')),
    logo: fs.readFileSync(path.join(ASSETS, 'gmg-logo.png')),
  };
  return assets;
}

const hex = (value) => rgb(...[1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16) / 255));
const DARK = hex('#1f2421');
const GREEN = hex('#8DC63F');
const GREY = hex('#555555');
const LIGHT_GREY = hex('#999999');

// A4 landscape, in points
const WIDTH = 842;
const HEIGHT = 595;

// "12 December 2026". certificationDate is YYYY-MM-DD
function formatCertificateDate(certificationDate) {
  return new Date(`${certificationDate}T00:00:00Z`).toLocaleDateString('en-AU', { dateStyle: 'long', timeZone: 'UTC' });
}

// File name for the PDF, e.g. GMG-TXR-2026-0001-Certificate.pdf
function certificateFileName(certificateNumber) {
  return `${certificateNumber}-Certificate.pdf`;
}

/**
 * @param {string} name
 * @param {string} [company]
 * @param {string} certificateNumber - e.g. GMG-TXR-2026-0001
 * @param {string} certificationDate - YYYY-MM-DD
 * @returns {Promise<Buffer>}
 */
async function generateCertificatePdf({ name, company, certificateNumber, certificationDate }) {
  const { regular, semiBold, logo } = loadAssets();

  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(`THERMAL-XR® Applicator Certificate – ${name}`);
  pdf.setAuthor('Graphene Manufacturing Group');
  pdf.setSubject(`Certificate ${certificateNumber}`);
  pdf.setCreator('GMG Spray Academy');

  // subset: only the letters used are embedded, which keeps the file small
  const fonts = {
    regular: await pdf.embedFont(regular, { subset: true }),
    semiBold: await pdf.embedFont(semiBold, { subset: true }),
  };
  const logoImage = await pdf.embedPng(logo);
  const page = pdf.addPage([WIDTH, HEIGHT]);

  // Draws text centred on the page, or at x with align 'left' / 'right'.
  // maxWidth: shrinks the text until it fits.
  const text = (value, { y, size, font = fonts.regular, color = DARK, x = WIDTH / 2, align = 'center', maxWidth, spacing = 0 }) => {
    let fontSize = size;
    const widthAt = (s) => font.widthOfTextAtSize(value, s) + spacing * (value.length - 1);
    while (maxWidth && widthAt(fontSize) > maxWidth && fontSize > 10) fontSize -= 1;
    const width = widthAt(fontSize);
    const left = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
    page.drawText(value, { x: left, y, size: fontSize, font, color, characterSpacing: spacing });
  };

  // Frame
  page.drawRectangle({ x: 18, y: 18, width: WIDTH - 36, height: HEIGHT - 36, borderColor: GREEN, borderWidth: 1.5 });

  // Dark header band, as in the emails
  page.drawRectangle({ x: 18, y: HEIGHT - 118, width: WIDTH - 36, height: 100, color: DARK });
  page.drawRectangle({ x: 18, y: HEIGHT - 122, width: WIDTH - 36, height: 4, color: GREEN });
  text('GMG SPRAY ACADEMY', { x: 50, y: HEIGHT - 76, size: 22, font: fonts.semiBold, color: rgb(1, 1, 1), align: 'left', spacing: 1 });
  text('THERMAL-XR®', { x: WIDTH - 50, y: HEIGHT - 76, size: 22, font: fonts.semiBold, color: GREEN, align: 'right', spacing: 1 });

  // Body
  text('CERTIFICATE', { y: 405, size: 13, font: fonts.semiBold, color: LIGHT_GREY, spacing: 4 });
  text('This is to certify that', { y: 372, size: 13, color: GREY });
  text(name, { y: 322, size: 36, font: fonts.semiBold, maxWidth: WIDTH - 160 });
  let y = 322;
  if (company) {
    y -= 28;
    text(company, { y, size: 15, color: GREY, maxWidth: WIDTH - 200 });
  }
  page.drawRectangle({ x: WIDTH / 2 - 60, y: y - 22, width: 120, height: 2, color: GREEN });
  text('is a', { y: y - 50, size: 13, color: GREY });
  text('Certified THERMAL-XR® Applicator', { y: y - 86, size: 26, font: fonts.semiBold, color: GREEN });
  text('having completed the GMG Spray Academy training and practical assessment.', { y: y - 112, size: 11, color: GREY });

  // Number and date, with the GMG logo between them
  const footerY = 78;
  text('CERTIFICATE NUMBER', { x: 60, y: footerY + 20, size: 8, font: fonts.semiBold, color: LIGHT_GREY, align: 'left', spacing: 1.5 });
  text(certificateNumber, { x: 60, y: footerY, size: 14, font: fonts.semiBold, align: 'left' });
  text('DATE OF CERTIFICATION', { x: WIDTH - 60, y: footerY + 20, size: 8, font: fonts.semiBold, color: LIGHT_GREY, align: 'right', spacing: 1.5 });
  text(formatCertificateDate(certificationDate), { x: WIDTH - 60, y: footerY, size: 14, font: fonts.semiBold, align: 'right' });

  const logoSize = logoImage.scaleToFit(140, 68);
  page.drawImage(logoImage, { x: WIDTH / 2 - logoSize.width / 2, y: footerY - 22, ...logoSize });
  text('Graphene Manufacturing Group  ·  www.thermal-xr.com', { y: 30, size: 8, color: LIGHT_GREY });

  return Buffer.from(await pdf.save());
}

module.exports = { generateCertificatePdf, certificateFileName, formatCertificateDate };
