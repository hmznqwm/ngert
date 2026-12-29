import * as FileSystem from 'expo-file-system';
import * as Print from 'expo-print';
import { Platform } from 'react-native';
import { LocalTemplateDefinition, localLetterTemplates } from '../data/letterTemplates';
import { GeneratedLetter, GenerateLetterPayload } from '../types/letterTypes';
import { RtProfile } from '../types/profileTypes';
import {
  getLocalProfile,
  nextLocalLetterNumber,
  recordLocalLetter,
} from './localDatabase';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function interpolate(text: string, vars: Record<string, string>): string {
  let out = text;
  for (const [k, v] of Object.entries(vars)) {
    out = out.split(`{{${k}}}`).join(v);
  }
  return out;
}

export function formatTimeWithWib(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (lower.includes('wib') || lower.includes('selesai')) {
    return trimmed;
  }
  return `${trimmed} WIB`;
}

function buildLetterHtml(
  template: LocalTemplateDefinition,
  fields: Record<string, string>,
  profile: RtProfile,
  letterNumber: string
): string {
  const vars: Record<string, string> = {
    ...fields,
    rtNumber: profile.rtNumber,
    rwNumber: profile.rwNumber,
    villageName: profile.villageName,
    districtName: profile.districtName,
    cityName: profile.cityName,
    chairpersonName: profile.chairpersonName,
  };

  const letterDate = (fields.letterDate || '').trim() || '-';
  const cityDateLine = `${escapeHtml(profile.cityName)}, ${escapeHtml(letterDate)}`;

  const logoHtml = profile.logoBase64
    ? `<img src="${profile.logoBase64}" class="kop-logo" />`
    : '';

  const secretariatHtml = profile.secretariatAddress.trim()
    ? `<div class="kop-address">Sekretariat: ${escapeHtml(profile.secretariatAddress.trim())}</div>`
    : '';

  const kopHtml = `
    <table class="kop-table">
      <tr>
        <td class="kop-logo-cell">${logoHtml}</td>
        <td class="kop-text-cell">
          <div class="kop-line1">${escapeHtml(profile.cityName.toUpperCase())}</div>
          <div class="kop-line2">KECAMATAN ${escapeHtml(profile.districtName.toUpperCase())} - KELURAHAN/DESA ${escapeHtml(profile.villageName.toUpperCase())}</div>
          <div class="kop-line3">RUKUN TETANGGA ${escapeHtml(profile.rtNumber.toUpperCase())} / RUKUN WARGA ${escapeHtml(profile.rwNumber.toUpperCase())}</div>
          ${secretariatHtml}
        </td>
        <td class="kop-spacer-cell"></td>
      </tr>
    </table>
    <div class="kop-divider"></div>
  `;

  let bodyHtml = '';

  if (template.code === 'undanganRt') {
    const startWib = formatTimeWithWib(fields.startTime || '');
    const endWib = formatTimeWithWib(fields.endTime || '');
    bodyHtml = `
      <div class="undangan-meta">
        <div>
          <table>
            <tr><td class="u-lbl">Nomor</td><td>:</td><td>${escapeHtml(letterNumber)}</td></tr>
            <tr><td class="u-lbl">Perihal</td><td>:</td><td>Undangan</td></tr>
          </table>
        </div>
        <div class="u-right">
          <div>${cityDateLine}</div>
          <div style="margin-top:6px;">Kepada</div>
          <div>Yth. Bapak/Ibu/Saudara</div>
          <div style="margin-top:6px;">.....................................</div>
          <div>di Tempat</div>
        </div>
      </div>
      <div class="salam">Assalamu'alaikum Wr. Wb.</div>
      <p class="para">${escapeHtml(interpolate(template.introText, vars))}</p>
      <table class="detail-table">
        <tr><td class="d-lbl">Hari / Tanggal</td><td class="d-col">:</td><td>${escapeHtml(fields.eventDay || '')} / ${escapeHtml(fields.eventDate || '')}</td></tr>
        <tr><td class="d-lbl">Waktu</td><td class="d-col">:</td><td>${escapeHtml(startWib)} s.d. ${escapeHtml(endWib)}</td></tr>
        <tr><td class="d-lbl">Tempat</td><td class="d-col">:</td><td>${escapeHtml(fields.location || '')}</td></tr>
        <tr><td class="d-lbl">Acara</td><td class="d-col">:</td><td>${escapeHtml(fields.agenda || '')}</td></tr>
      </table>
      <p class="para">${escapeHtml(interpolate(template.closingText, vars))}</p>
      <div class="salam">Wassalamu'alaikum Wr. Wb.</div>
    `;
  } else if (template.code === 'suratEdaran') {
    const scheduleHtml = (fields.effectiveDate || '').trim()
      ? `<p class="para"><strong>Pelaksanaan:</strong> ${escapeHtml(fields.effectiveDate.trim())}</p>`
      : '';
    bodyHtml = `
      <div class="undangan-meta">
        <div>
          <div>Nomor : ${escapeHtml(letterNumber)}</div>
          <div>Perihal : ${escapeHtml(fields.subject || '')}</div>
        </div>
        <div class="u-right">${cityDateLine}</div>
      </div>
      <div class="doc-title">${escapeHtml(template.documentTitle)}</div>
      <div class="edaran-target">Kepada Yth. Seluruh Warga RT ${escapeHtml(profile.rtNumber)} / RW ${escapeHtml(profile.rwNumber)} Kelurahan/Desa ${escapeHtml(profile.villageName)}</div>
      <p class="para">${escapeHtml(interpolate(template.introText, vars))}</p>
      <p class="para" style="white-space: pre-line;">${escapeHtml(fields.announcementBody || '')}</p>
      ${scheduleHtml}
      <p class="para">${escapeHtml(interpolate(template.closingText, vars))}</p>
    `;
  } else {
    const rowsHtml = template.fields
      .filter((f) => f.key !== 'letterDate')
      .map((f) => {
        const val = (fields[f.key] || '').trim() || '-';
        return `<tr><td class="f-lbl">${escapeHtml(f.label)}</td><td class="f-col">:</td><td class="f-val">${escapeHtml(val)}</td></tr>`;
      })
      .join('');

    bodyHtml = `
      <div class="doc-title">${escapeHtml(template.documentTitle)}</div>
      <div class="doc-number">Nomor: ${escapeHtml(letterNumber)}</div>
      <p class="para">${escapeHtml(interpolate(template.introText, vars))}</p>
      <table class="detail-table">${rowsHtml}</table>
      <p class="para">${escapeHtml(interpolate(template.closingText, vars))}</p>
    `;
  }

  const showRw =
    profile.rwChairpersonName.trim().length > 0 &&
    template.code !== 'undanganRt' &&
    template.code !== 'suratEdaran';

  const rwBlockHtml = showRw
    ? `
      <div class="sig-left">
        <div>Mengetahui,</div>
        <div class="sig-role">Ketua RW ${escapeHtml(profile.rwNumber)}</div>
        <div class="sig-space"></div>
        <div class="sig-name">${escapeHtml(profile.rwChairpersonName.trim())}</div>
      </div>
    `
    : '<div></div>';

  const stampHtml = profile.stampBase64
    ? `<img src="${profile.stampBase64}" class="sig-stamp" />`
    : '';
  const signatureClass = profile.stampBase64 ? 'sig-image' : 'sig-image sig-image-only';
  const signatureHtml = profile.signatureBase64
    ? `<img src="${profile.signatureBase64}" class="${signatureClass}" />`
    : '';

  const footerHtml = `
    <div class="sig-row">
      ${rwBlockHtml}
      <div class="sig-right">
        <div>${cityDateLine}</div>
        <div class="sig-role">Ketua RT ${escapeHtml(profile.rtNumber)} / RW ${escapeHtml(profile.rwNumber)}</div>
        <div class="sig-assets">
          ${stampHtml}
          ${signatureHtml}
        </div>
        <div class="sig-name">${escapeHtml(profile.chairpersonName)}</div>
      </div>
    </div>
  `;

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <style>
        @page { size: A4; margin: 20mm 20mm 20mm 25mm; }
        body {
          font-family: 'Arial', 'Helvetica', sans-serif;
          color: #111111;
          font-size: 12pt;
          line-height: 1.45;
          background: #ffffff;
          margin: 0;
          padding: 0;
        }
        .kop-table {
          width: 100%;
          border-collapse: collapse;
        }
        .kop-logo-cell {
          width: 68px;
          vertical-align: middle;
          text-align: left;
          padding: 0;
        }
        .kop-text-cell {
          vertical-align: middle;
          text-align: center;
          padding: 0 6px;
        }
        .kop-spacer-cell {
          width: 68px;
          padding: 0;
        }
        .kop-logo {
          display: block;
          width: 60px;
          height: 60px;
          object-fit: contain;
        }
        .kop-line1 { font-size: 11.5pt; font-weight: bold; }
        .kop-line2 { font-size: 11.5pt; font-weight: bold; }
        .kop-line3 { font-size: 13.5pt; font-weight: bold; letter-spacing: 0.4px; margin-top: 1px; }
        .kop-address { font-size: 9.5pt; color: #333333; margin-top: 2px; }
        .kop-divider {
          border-top: 2.5px solid #111111;
          border-bottom: 0.75px solid #111111;
          height: 2px;
          margin: 10px 0 18px 0;
        }
        .doc-title {
          text-align: center;
          font-size: 13pt;
          font-weight: bold;
          text-decoration: underline;
          margin-top: 6px;
        }
        .doc-number {
          text-align: center;
          font-size: 11pt;
          margin-top: 3px;
          margin-bottom: 16px;
        }
        .edaran-target {
          font-weight: bold;
          margin: 14px 0 10px 0;
        }
        .undangan-meta {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 16px;
          font-size: 11pt;
        }
        .u-lbl { width: 64px; vertical-align: top; }
        .u-right { width: 210px; }
        .salam {
          text-align: left;
          font-weight: bold;
          margin: 12px 0;
        }
        .para {
          text-align: justify;
          text-indent: 24px;
          margin: 10px 0;
        }
        .detail-table {
          width: 100%;
          border-collapse: collapse;
          margin: 10px 0 12px 12px;
        }
        .detail-table td {
          padding: 3px 4px;
          vertical-align: top;
        }
        .d-lbl { width: 105px; }
        .d-col { width: 14px; }
        .f-lbl { width: 175px; }
        .f-col { width: 14px; }
        .f-val { font-weight: bold; }
        .sig-row {
          display: flex;
          justify-content: space-between;
          margin-top: 28px;
          font-size: 11pt;
          page-break-inside: avoid;
          break-inside: avoid;
        }
        .sig-left, .sig-right {
          width: 220px;
        }
        .sig-role { font-weight: bold; }
        .sig-space { height: 76px; }
        .sig-assets {
          position: relative;
          height: 76px;
          width: 210px;
          margin: 2px 0;
        }
        .sig-stamp {
          position: absolute;
          left: 0;
          top: 2px;
          width: 72px;
          height: 72px;
          object-fit: contain;
          mix-blend-mode: multiply;
          opacity: 0.9;
        }
        .sig-image {
          position: absolute;
          left: 32px;
          top: 6px;
          width: 148px;
          height: 64px;
          object-fit: contain;
          object-position: left center;
          mix-blend-mode: multiply;
        }
        .sig-image-only {
          left: 0;
          width: 164px;
        }
        .sig-name {
          font-weight: bold;
          text-decoration: underline;
        }
      </style>
    </head>
    <body>
      ${kopHtml}
      ${bodyHtml}
      ${footerHtml}
    </body>
    </html>
  `;
}

export async function generateLocalLetterPdf(
  payload: GenerateLetterPayload
): Promise<GeneratedLetter> {
  const template = localLetterTemplates.find((t) => t.code === payload.templateCode);
  if (!template) {
    throw new Error('Template surat tidak ditemukan');
  }

  const profile = await getLocalProfile();
  if (!profile) {
    throw new Error('Profil wilayah RT/RW belum diisi');
  }

  const { seq, letterNumber } = await nextLocalLetterNumber(profile.letterSeriesCode);
  const html = buildLetterHtml(template, payload.fields, profile, letterNumber);
  const pdfFilename = `surat${String(seq).padStart(4, '0')}.pdf`;

  let pdfPath = '';
  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    pdfPath = pdfFilename;
  } else {
    const result = await Print.printToFileAsync({
      html,
      width: 595,
      height: 842,
    });
    const pdfDir = `${FileSystem.documentDirectory}ngeRtPdfs/`;
    await FileSystem.makeDirectoryAsync(pdfDir, { intermediates: true });
    pdfPath = `${pdfDir}${pdfFilename}`;
    const existingPdf = await FileSystem.getInfoAsync(pdfPath);
    if (existingPdf.exists) {
      await FileSystem.deleteAsync(pdfPath, { idempotent: true });
    }
    await FileSystem.moveAsync({ from: result.uri, to: pdfPath });
  }

  const recipientName =
    (payload.fields.fullName || payload.fields.agenda || payload.fields.subject || 'Warga').trim();

  const id = await recordLocalLetter({
    templateCode: template.code,
    templateName: template.name,
    letterNumber,
    recipientName,
    pdfFilename,
    pdfPath,
  });

  return {
    id,
    templateCode: template.code,
    templateName: template.name,
    letterNumber,
    recipientName,
    pdfFilename,
    pdfUrl: pdfPath,
    createdAt: new Date().toISOString(),
  };
}
