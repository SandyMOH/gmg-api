process.env.STORAGE_MODE = 'sharepoint'; // read when storage.js loads

const test = require('node:test');
const assert = require('node:assert');
const { PDFDocument } = require('pdf-lib');
const { generateCertificatePdf, certificateFileName } = require('../lib/certificate');
const { uploadCertificate } = require('../lib/storage');

test('makes a one-page A4 landscape PDF, for any name', async () => {
  for (const name of ['Test Applicant', 'Łukasz Żółkiewski-Grzegorzewski de la Fontaine Ørsted the Third']) {
    const pdf = await generateCertificatePdf({
      name, company: '', certificateNumber: 'GMG-TXR-2026-0001', certificationDate: '2026-12-12',
    });
    const doc = await PDFDocument.load(pdf);
    assert.strictEqual(doc.getPageCount(), 1);
    assert.deepStrictEqual(doc.getPage(0).getSize(), { width: 842, height: 595 });
    assert.match(doc.getTitle(), /Łukasz|Test Applicant/);
  }
  assert.strictEqual(certificateFileName('GMG-TXR-2026-0001'), 'GMG-TXR-2026-0001-Certificate.pdf');
});

test('certificate storage falls back from SharePoint to R2', async () => {
  const target = (name, works) => ({
    configured: () => true,
    save: async () => { if (!works) throw new Error(`${name} is down`); return { url: `https://${name}/file.pdf` }; },
  });
  const pdf = Buffer.from('%PDF-');

  const fallback = await uploadCertificate(pdf, 'c.pdf', '42', { sharepoint: target('sharepoint', false), r2: target('r2', true) });
  assert.deepStrictEqual(fallback, { url: 'https://r2/file.pdf', storage: 'r2' });

  await assert.rejects(
    uploadCertificate(pdf, 'c.pdf', '42', { sharepoint: target('sharepoint', false), r2: target('r2', false) }),
    /sharepoint is down; r2: r2 is down/
  );
});
