const FORMAT_CONFIG = {
  PNG: { mime: 'image/png', ext: 'png', disabled: false, label: 'PNG' },
  JPG: { mime: 'image/jpeg', ext: 'jpg', disabled: false, label: 'JPG' },
  WEBP: { mime: 'image/webp', ext: 'webp', disabled: false, label: 'WEBP' },
  PDF: { mime: 'application/pdf', ext: 'pdf', disabled: false, label: 'PDF' },
  TXT: { mime: 'text/plain; charset=utf-8', ext: 'txt', disabled: false, label: 'TXT' },
  MD: { mime: 'text/markdown; charset=utf-8', ext: 'md', disabled: false, label: 'MD' },
  HTML: { mime: 'text/html; charset=utf-8', ext: 'html', disabled: false, label: 'HTML' },
  MP3: { mime: 'audio/mpeg', ext: 'mp3', disabled: false, label: 'MP3' },
  WAV: { mime: 'audio/wav', ext: 'wav', disabled: false, label: 'WAV' },
  OGG: { mime: 'audio/ogg', ext: 'ogg', disabled: false, label: 'OGG' },
  MP4: { mime: 'video/mp4', ext: 'mp4', disabled: false, label: 'MP4' },
  WEBM: { mime: 'video/webm', ext: 'webm', disabled: false, label: 'WEBM' },
  GIF: { mime: 'image/gif', ext: 'gif', disabled: false, label: 'GIF' },
};
const IMAGE_FORMATS = ['PNG', 'JPG', 'WEBP', 'PDF'];
const DOCUMENT_FORMATS = ['PDF', 'HTML', 'MD', 'TXT'];
const AUDIO_FORMATS = ['MP3', 'WAV', 'OGG'];
const VIDEO_FORMATS = ['MP4', 'WEBM', 'GIF', 'MP3', 'WAV'];
const PDF_TARGETS = ['PNG', 'JPG', 'WEBP', 'TXT', 'HTML', 'MD'];
const DOC_SOURCE_FORMATS = new Set(['DOCX', 'TXT', 'MD', 'HTML']);
const AUDIO_SOURCE_FORMATS = new Set(['MP3', 'WAV', 'OGG', 'AUDIO_OTHER']);
const VIDEO_SOURCE_FORMATS = new Set(['MP4', 'WEBM', 'VIDEO_OTHER']);
const SVG_NS = 'http://www.w3.org/2000/svg';
const CENTER = 260;
const OUTER_R = 246;
const INNER_R = 104;
const LABEL_R = (OUTER_R + INNER_R) / 2;
const EXPORT_QUALITY = 0.92;
const IMAGE_EXTENSIONS = new Set([
  'png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'tiff', 'tif', 'ico', 'avif', 'heic', 'heif',
]);
const DOC_EXTENSIONS = new Set(['txt', 'md', 'markdown', 'html', 'htm', 'docx']);
const AUDIO_EXTENSIONS = new Set(['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'opus', 'wma']);
const VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'mov', 'mkv', 'avi', 'm4v']);
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const idleView = document.getElementById('idle-view');
const rejectMessage = document.getElementById('reject-message');
const radialOverlay = document.getElementById('radial-overlay');
const radialSvg = document.getElementById('radial-svg');
const radialCenter = document.getElementById('radial-center');
const fileNameEl = document.getElementById('file-name');
const fileSizeEl = document.getElementById('file-size');
const statusBanner = document.getElementById('status-banner');

let activeFile = null;
let dragDepth = 0;
let pdfJsPromise = null;
let ffmpegPromise = null;

function polarToCartesian(cx, cy, radius, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function createAnnularSectorPath(startDeg, endDeg) {
  const outerStart = polarToCartesian(CENTER, CENTER, OUTER_R, startDeg);
  const outerEnd = polarToCartesian(CENTER, CENTER, OUTER_R, endDeg);
  const innerEnd = polarToCartesian(CENTER, CENTER, INNER_R, endDeg);
  const innerStart = polarToCartesian(CENTER, CENTER, INNER_R, startDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${OUTER_R} ${OUTER_R} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${INNER_R} ${INNER_R} 0 ${largeArc} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function getSourceFormat(file) {
  const type = (file.type || '').toLowerCase();
  const ext = (file.name.split('.').pop() || '').toLowerCase();

  if (type === 'image/png' || ext === 'png') return 'PNG';
  if (type === 'image/jpeg' || ext === 'jpg' || ext === 'jpeg') return 'JPG';
  if (type === 'image/webp' || ext === 'webp') return 'WEBP';
  if (type === 'application/pdf' || ext === 'pdf') return 'PDF';
  if (type === DOCX_MIME || ext === 'docx') return 'DOCX';
  if (type === 'text/markdown' || ext === 'md' || ext === 'markdown') return 'MD';
  if (type === 'text/html' || ext === 'html' || ext === 'htm') return 'HTML';
  if (type === 'text/plain' || ext === 'txt') return 'TXT';
  if (type === 'audio/mpeg' || ext === 'mp3') return 'MP3';
  if (type === 'audio/wav' || type === 'audio/x-wav' || ext === 'wav') return 'WAV';
  if (type === 'audio/ogg' || ext === 'ogg') return 'OGG';
  if (type.startsWith('audio/') || AUDIO_EXTENSIONS.has(ext)) return 'AUDIO_OTHER';
  if (type === 'video/mp4' || ext === 'mp4') return 'MP4';
  if (type === 'video/webm' || ext === 'webm') return 'WEBM';
  if (type.startsWith('video/') || VIDEO_EXTENSIONS.has(ext)) return 'VIDEO_OTHER';
  return 'OTHER';
}

function getTargetFormats(file) {
  const sourceFormat = getSourceFormat(file);
  if (sourceFormat === 'PDF') return PDF_TARGETS;
  if (DOC_SOURCE_FORMATS.has(sourceFormat)) {
    return DOCUMENT_FORMATS.filter((format) => format !== sourceFormat);
  }
  if (AUDIO_SOURCE_FORMATS.has(sourceFormat)) {
    return AUDIO_FORMATS.filter((format) => format !== sourceFormat);
  }
  if (VIDEO_SOURCE_FORMATS.has(sourceFormat)) {
    return VIDEO_FORMATS.filter((format) => format !== sourceFormat);
  }
  return IMAGE_FORMATS.filter((format) => format !== sourceFormat);
}

function buildRadialMenu(formats) {
  radialSvg.replaceChildren();
  const step = 360 / formats.length;
  const offset = -90 - step / 2;

  formats.forEach((format, index) => {
    const config = FORMAT_CONFIG[format];
    const startDeg = offset + index * step;
    const endDeg = startDeg + step;
    const midDeg = startDeg + step / 2;
    const labelPos = polarToCartesian(CENTER, CENTER, LABEL_R, midDeg);

    const group = document.createElementNS(SVG_NS, 'g');
    group.classList.add('segment-group');
    if (config.disabled) {
      group.classList.add('is-disabled');
      group.setAttribute('aria-disabled', 'true');
      group.setAttribute('tabindex', '-1');
    } else {
      group.setAttribute('role', 'button');
      group.setAttribute('tabindex', '0');
    }
    group.dataset.format = format;
    group.setAttribute('aria-label', config.disabled ? config.label : `Convert to ${format}`);

    const path = document.createElementNS(SVG_NS, 'path');
    path.classList.add('segment-path');
    path.setAttribute('d', createAnnularSectorPath(startDeg, endDeg));

    const label = document.createElementNS(SVG_NS, 'text');
    label.classList.add('segment-label');
    label.setAttribute('x', labelPos.x.toFixed(2));
    label.setAttribute('y', labelPos.y.toFixed(2));
    label.textContent = config.label;

    group.appendChild(path);
    group.appendChild(label);

    if (!config.disabled) {
      group.addEventListener('click', (event) => {
        event.stopPropagation();
        triggerConversion(format);
      });

      group.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          triggerConversion(format);
        }
      });

      group.addEventListener('dragover', (event) => {
        event.preventDefault();
        event.stopPropagation();
        group.classList.add('is-active');
      });

      group.addEventListener('dragleave', () => {
        group.classList.remove('is-active');
      });

      group.addEventListener('drop', (event) => {
        event.preventDefault();
        event.stopPropagation();
        group.classList.remove('is-active');
        dropZone.classList.remove('is-dragging');
        dragDepth = 0;

        const droppedFiles = event.dataTransfer && event.dataTransfer.files;
        if (droppedFiles && droppedFiles.length > 0) {
          const candidate = droppedFiles[0];
          if (!isSupportedFile(candidate)) {
            closeMenu();
            showRejectMessage(`"${candidate.name}" is not a supported image or document.`);
            return;
          }
          setActiveFile(candidate);
        }

        triggerConversion(format);
      });
    } else {
      group.addEventListener('dragover', (event) => {
        event.preventDefault();
        event.stopPropagation();
      });

      group.addEventListener('drop', (event) => {
        event.preventDefault();
        event.stopPropagation();
      });
    }

    radialSvg.appendChild(group);
  });
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
}

function isSupportedFile(file) {
  if (!file) return false;
  const type = (file.type || '').toLowerCase();
  if (
    type === 'application/pdf' ||
    type.startsWith('image/') ||
    type.startsWith('audio/') ||
    type.startsWith('video/') ||
    type === DOCX_MIME ||
    type === 'text/plain' ||
    type === 'text/markdown' ||
    type === 'text/html'
  ) {
    return true;
  }
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  return (
    ext === 'pdf' ||
    IMAGE_EXTENSIONS.has(ext) ||
    DOC_EXTENSIONS.has(ext) ||
    AUDIO_EXTENSIONS.has(ext) ||
    VIDEO_EXTENSIONS.has(ext)
  );
}

function setActiveFile(file) {
  activeFile = file;
  fileNameEl.textContent = file.name;
  fileNameEl.title = file.name;
  fileSizeEl.textContent = formatBytes(file.size);
}

function openMenu(file) {
  statusBanner.hidden = true;
  statusBanner.classList.remove('is-error');
  rejectMessage.hidden = true;
  setActiveFile(file);
  buildRadialMenu(getTargetFormats(file));
  idleView.hidden = true;
  radialOverlay.hidden = false;
  dropZone.classList.add('is-menu-open');
}

function closeMenu() {
  activeFile = null;
  statusBanner.hidden = true;
  statusBanner.classList.remove('is-error');
  radialOverlay.hidden = true;
  idleView.hidden = false;
  dropZone.classList.remove('is-menu-open');
  fileInput.value = '';
}

function showRejectMessage(text) {
  rejectMessage.textContent = text;
  rejectMessage.hidden = false;
}

function showBanner(text, isError = false) {
  statusBanner.textContent = text;
  statusBanner.classList.toggle('is-error', isError);
  statusBanner.hidden = false;
}

function buildOutputFilename(originalName, ext) {
  const dotIndex = originalName.lastIndexOf('.');
  const baseName = dotIndex > 0 ? originalName.slice(0, dotIndex) : originalName;
  return `${baseName}-converted.${ext}`;
}

function canvasToBlob(canvas, mime, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(`Browser could not encode ${mime}.`));
          return;
        }
        resolve(blob);
      },
      mime,
      quality,
    );
  });
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function decodeImage(file) {
  try {
    return await createImageBitmap(file);
  } catch (bitmapError) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(bitmapError);
        el.src = url;
      });
      if (!img.naturalWidth || !img.naturalHeight) {
        throw bitmapError;
      }
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

async function getPdfJs() {
  if (!pdfJsPromise) {
    pdfJsPromise = import('/node_modules/pdfjs-dist/build/pdf.min.mjs').then((pdfjsLib) => {
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/node_modules/pdfjs-dist/build/pdf.worker.min.mjs';
      return pdfjsLib;
    });
  }
  return pdfJsPromise;
}

function escapeHtml(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function wrapHtmlDocument(title, bodyHtml) {
  return [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="UTF-8" />',
    `<title>${escapeHtml(title)}</title>`,
    '<style>body{font-family:system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.6;color:#141414;}pre{white-space:pre-wrap;font-family:inherit;}</style>',
    '</head>',
    `<body>${bodyHtml}</body>`,
    '</html>',
  ].join('\n');
}

function htmlToPlainText(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style').forEach((node) => node.remove());
  return (doc.body.innerText || doc.body.textContent || '').trim();
}

function htmlToMarkdown(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style').forEach((node) => node.remove());

  const lines = [];
  const walk = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent || '';
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return '';
    }
    const tag = node.tagName.toLowerCase();
    const inner = Array.from(node.childNodes).map(walk).join('').trim();
    if (!inner) return '';

    if (/^h[1-6]$/.test(tag)) {
      lines.push(`${'#'.repeat(Number(tag[1]))} ${inner}\n`);
      return '';
    }
    if (tag === 'li') {
      lines.push(`- ${inner}`);
      return '';
    }
    if (tag === 'p' || tag === 'div' || tag === 'pre') {
      lines.push(`${inner}\n`);
      return '';
    }
    if (tag === 'strong' || tag === 'b') return `**${inner}**`;
    if (tag === 'em' || tag === 'i') return `*${inner}*`;
    if (tag === 'code') return `\`${inner}\``;
    return inner;
  };

  Array.from(doc.body.childNodes).forEach((child) => {
    const chunk = walk(child);
    if (chunk && chunk.trim()) lines.push(chunk.trim());
  });

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

async function extractPdfText(sourceFile) {
  const pdfjsLib = await getPdfJs();
  const data = new Uint8Array(await sourceFile.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data }).promise;
  const pages = [];

  for (let i = 1; i <= pdf.numPages; i += 1) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items.map((item) => item.str || '');
    pages.push(strings.join(' ').replace(/\s+/g, ' ').trim());
  }

  return pages.filter(Boolean).join('\n\n');
}

async function extractDocumentContent(sourceFile, sourceFormat) {
  const title = sourceFile.name.replace(/\.[^.]+$/, '');

  if (sourceFormat === 'TXT') {
    const text = await sourceFile.text();
    return {
      text,
      markdown: text,
      html: wrapHtmlDocument(title, `<pre>${escapeHtml(text)}</pre>`),
    };
  }

  if (sourceFormat === 'MD') {
    const markdown = await sourceFile.text();
    const bodyHtml = window.marked ? window.marked.parse(markdown) : `<pre>${escapeHtml(markdown)}</pre>`;
    return {
      text: htmlToPlainText(bodyHtml) || markdown,
      markdown,
      html: wrapHtmlDocument(title, bodyHtml),
    };
  }

  if (sourceFormat === 'HTML') {
    const rawHtml = await sourceFile.text();
    return {
      text: htmlToPlainText(rawHtml),
      markdown: htmlToMarkdown(rawHtml),
      html: rawHtml,
    };
  }

  if (sourceFormat === 'DOCX') {
    if (!window.mammoth) {
      throw new Error('DOCX library failed to load.');
    }
    const arrayBuffer = await sourceFile.arrayBuffer();
    const result = await window.mammoth.convertToHtml({ arrayBuffer });
    const bodyHtml = result.value || '';
    return {
      text: htmlToPlainText(bodyHtml),
      markdown: htmlToMarkdown(bodyHtml),
      html: wrapHtmlDocument(title, bodyHtml),
    };
  }

  if (sourceFormat === 'PDF') {
    const text = await extractPdfText(sourceFile);
    const bodyHtml = text
      .split(/\n{2,}/)
      .map((para) => `<p>${escapeHtml(para)}</p>`)
      .join('\n');
    return {
      text,
      markdown: text,
      html: wrapHtmlDocument(title, bodyHtml),
    };
  }

  throw new Error(`Unsupported document format: ${sourceFormat}`);
}

function wrapLinesByWidth(text, maxChars) {
  const wrapped = [];
  const paragraphs = (text || ' ').split(/\r?\n/);

  paragraphs.forEach((paragraph) => {
    if (!paragraph.trim()) {
      wrapped.push('');
      return;
    }
    const words = paragraph.split(/\s+/);
    let current = '';
    words.forEach((word) => {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxChars) {
        current += ` ${word}`;
      } else {
        wrapped.push(current);
        current = word;
      }
    });
    if (current) wrapped.push(current);
  });

  return wrapped;
}

async function renderUnicodeTextToPdf(text) {
  const pdfDoc = await window.PDFLib.PDFDocument.create();
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const scale = 2;
  const margin = 48;
  const lineHeight = 20;
  const linesPerPage = Math.floor((pageHeight - margin * 2) / lineHeight);
  const lines = wrapLinesByWidth(text, 72);

  for (let start = 0; start < lines.length; start += linesPerPage) {
    const chunk = lines.slice(start, start + linesPerPage);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(pageWidth * scale);
    canvas.height = Math.round(pageHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is unavailable.');

    ctx.scale(scale, scale);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageWidth, pageHeight);
    ctx.fillStyle = '#141414';
    ctx.font = '13px system-ui, sans-serif';

    chunk.forEach((line, idx) => {
      ctx.fillText(line, margin, margin + (idx + 1) * lineHeight);
    });

    const pngBlob = await canvasToBlob(canvas, 'image/png', 1.0);
    const pngImage = await pdfDoc.embedPng(await pngBlob.arrayBuffer());
    const page = pdfDoc.addPage([pageWidth, pageHeight]);
    page.drawImage(pngImage, { x: 0, y: 0, width: pageWidth, height: pageHeight });
  }

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes], { type: 'application/pdf' });
}

async function textToPdfBlob(text) {
  if (!window.PDFLib || !window.PDFLib.PDFDocument) {
    throw new Error('PDF library failed to load.');
  }

  const hasNonWinAnsi = /[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/.test(text);
  if (hasNonWinAnsi) {
    return renderUnicodeTextToPdf(text);
  }

  const pdfDoc = await window.PDFLib.PDFDocument.create();
  const font = await pdfDoc.embedFont(window.PDFLib.StandardFonts.Helvetica);
  const fontSize = 11;
  const lineHeight = 16;
  const margin = 48;
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const lines = wrapLinesByWidth(text, 85);

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  lines.forEach((line) => {
    if (y < margin + lineHeight) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
    if (line) {
      page.drawText(line, { x: margin, y, size: fontSize, font });
    }
    y -= lineHeight;
  });

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes], { type: 'application/pdf' });
}

async function renderPdfPageToBlob(pdf, pageNumber, config) {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 2 });

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvasContext: ctx, viewport }).promise;
  return canvasToBlob(canvas, config.mime, EXPORT_QUALITY);
}

async function convertPdfToImage(sourceFile, targetFormat, config) {
  const pdfjsLib = await getPdfJs();
  const data = new Uint8Array(await sourceFile.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data }).promise;

  if (pdf.numPages === 1) {
    const blob = await renderPdfPageToBlob(pdf, 1, config);
    return {
      blob,
      outputName: buildOutputFilename(sourceFile.name, config.ext),
      labelPrefix: `Converted to ${targetFormat}`,
    };
  }

  if (!window.JSZip) {
    throw new Error('ZIP library failed to load.');
  }

  const zip = new window.JSZip();
  const padWidth = String(pdf.numPages).length;

  for (let i = 1; i <= pdf.numPages; i += 1) {
    showBanner(`Converting page ${i} of ${pdf.numPages} to ${targetFormat}...`, false);
    const pageBlob = await renderPdfPageToBlob(pdf, i, config);
    const pageName = `page-${String(i).padStart(padWidth, '0')}.${config.ext}`;
    zip.file(pageName, pageBlob);
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const baseName = sourceFile.name.replace(/\.[^.]+$/, '');
  return {
    blob: zipBlob,
    outputName: `${baseName}-pages.zip`,
    labelPrefix: `Converted ${pdf.numPages} pages to ${targetFormat} (ZIP)`,
  };
}

async function convertImageToPdf(sourceFile) {
  if (!window.PDFLib || !window.PDFLib.PDFDocument) {
    throw new Error('PDF library failed to load.');
  }

  let source = null;
  try {
    source = await decodeImage(sourceFile);
    const width = source.naturalWidth || source.width;
    const height = source.naturalHeight || source.height;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }

    ctx.drawImage(source, 0, 0, width, height);
    const pngBlob = await canvasToBlob(canvas, 'image/png', 1.0);
    const pdfDoc = await window.PDFLib.PDFDocument.create();
    const pngImage = await pdfDoc.embedPng(await pngBlob.arrayBuffer());
    const page = pdfDoc.addPage([width, height]);
    page.drawImage(pngImage, { x: 0, y: 0, width, height });

    const pdfBytes = await pdfDoc.save();
    return new Blob([pdfBytes], { type: 'application/pdf' });
  } finally {
    if (source && typeof source.close === 'function') {
      source.close();
    }
  }
}

async function convertImageToImage(sourceFile, format, config) {
  let source = null;
  try {
    source = await decodeImage(sourceFile);
    const width = source.naturalWidth || source.width;
    const height = source.naturalHeight || source.height;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }

    if (format === 'JPG') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.drawImage(source, 0, 0, width, height);
    return await canvasToBlob(canvas, config.mime, EXPORT_QUALITY);
  } finally {
    if (source && typeof source.close === 'function') {
      source.close();
    }
  }
}

async function getFfmpeg(onProgress) {
  if (!ffmpegPromise) {
    ffmpegPromise = (async () => {
      const { FFmpeg } = await import('/node_modules/@ffmpeg/ffmpeg/dist/esm/index.js');
      const ffmpeg = new FFmpeg();
      await ffmpeg.load({
        coreURL: `${window.location.origin}/node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.js`,
        wasmURL: `${window.location.origin}/node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.wasm`,
      });
      return ffmpeg;
    })().catch((err) => {
      ffmpegPromise = null;
      throw err;
    });
  }

  const ffmpeg = await ffmpegPromise;
  ffmpeg.off('progress');
  if (onProgress) {
    ffmpeg.on('progress', onProgress);
  }
  return ffmpeg;
}

function buildFfmpegArgs(inputName, outputName, targetFormat) {
  if (targetFormat === 'MP3') return ['-i', inputName, '-vn', '-ab', '192k', outputName];
  if (targetFormat === 'WAV') return ['-i', inputName, '-vn', outputName];
  if (targetFormat === 'OGG') return ['-i', inputName, '-vn', '-c:a', 'libvorbis', outputName];
  if (targetFormat === 'MP4') {
    return ['-i', inputName, '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', outputName];
  }
  if (targetFormat === 'WEBM') {
    return ['-i', inputName, '-c:v', 'libvpx', '-c:a', 'libvorbis', outputName];
  }
  if (targetFormat === 'GIF') {
    return ['-i', inputName, '-vf', 'fps=12,scale=480:-1:flags=lanczos', outputName];
  }
  throw new Error(`Unsupported media target: ${targetFormat}`);
}

async function convertMediaWithFfmpeg(sourceFile, targetFormat, config) {
  showBanner(`Loading media engine...`, false);
  const ffmpeg = await getFfmpeg(({ progress }) => {
    if (typeof progress === 'number' && progress >= 0 && progress <= 1) {
      const pct = Math.round(progress * 100);
      showBanner(`Converting to ${targetFormat}... ${pct}%`, false);
    }
  });

  showBanner(`Converting to ${targetFormat}...`, false);
  const extMatch = sourceFile.name.match(/(\.[^.]+)$/);
  const inputExt = extMatch ? extMatch[1].toLowerCase() : '';
  const inputName = `input${inputExt}`;
  const outputName = `output.${config.ext}`;

  await ffmpeg.writeFile(inputName, new Uint8Array(await sourceFile.arrayBuffer()));
  try {
    const exitCode = await ffmpeg.exec(buildFfmpegArgs(inputName, outputName, targetFormat));
    if (exitCode !== 0) {
      throw new Error(`FFmpeg exited with code ${exitCode}.`);
    }
    const data = await ffmpeg.readFile(outputName);
    return new Blob([data.buffer], { type: config.mime });
  } finally {
    await ffmpeg.deleteFile(inputName).catch(() => {});
    await ffmpeg.deleteFile(outputName).catch(() => {});
  }
}

async function triggerConversion(format) {
  if (!activeFile) return;
  const config = FORMAT_CONFIG[format];
  if (!config || config.disabled) return;

  const sourceFile = activeFile;
  const sourceFormat = getSourceFormat(sourceFile);
  showBanner(`Converting to ${format}...`, false);

  try {
    let blob;
    let outputName = buildOutputFilename(sourceFile.name, config.ext);
    let labelPrefix = `Converted to ${format}`;

    if (sourceFormat === 'PDF' && (format === 'PNG' || format === 'JPG' || format === 'WEBP')) {
      const result = await convertPdfToImage(sourceFile, format, config);
      blob = result.blob;
      outputName = result.outputName;
      labelPrefix = result.labelPrefix;
    } else if (DOC_SOURCE_FORMATS.has(sourceFormat) || sourceFormat === 'PDF') {
      const doc = await extractDocumentContent(sourceFile, sourceFormat);
      if (format === 'PDF') {
        blob = await textToPdfBlob(doc.text);
      } else if (format === 'HTML') {
        blob = new Blob([doc.html], { type: config.mime });
      } else if (format === 'MD') {
        blob = new Blob([doc.markdown], { type: config.mime });
      } else {
        blob = new Blob([doc.text], { type: config.mime });
      }
    } else if (AUDIO_SOURCE_FORMATS.has(sourceFormat) || VIDEO_SOURCE_FORMATS.has(sourceFormat)) {
      blob = await convertMediaWithFfmpeg(sourceFile, format, config);
    } else if (format === 'PDF') {
      blob = await convertImageToPdf(sourceFile);
    } else {
      blob = await convertImageToImage(sourceFile, format, config);
    }

    downloadBlob(blob, outputName);

    showBanner(
      `${labelPrefix}: ${formatBytes(sourceFile.size)} \u2192 ${formatBytes(blob.size)}`,
      false,
    );
  } catch (error) {
    const detail = error && error.message ? error.message : 'Unable to decode or convert this file.';
    showBanner(`Conversion failed: ${detail}`, true);
  }
}

function handleIncomingFile(file) {
  if (!file) return;
  if (!isSupportedFile(file)) {
    closeMenu();
    showRejectMessage(
      `"${file.name}" was ignored. Supported: Images, PDF, Documents, Audio, and Video.`,
    );
    return;
  }
  openMenu(file);
}

dropZone.addEventListener('click', () => {
  if (radialOverlay.hidden) {
    fileInput.click();
  }
});

dropZone.addEventListener('keydown', (event) => {
  if (radialOverlay.hidden && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    fileInput.click();
  }
});

fileInput.addEventListener('change', (event) => {
  const file = event.target.files && event.target.files[0];
  handleIncomingFile(file);
});

dropZone.addEventListener('dragenter', (event) => {
  event.preventDefault();
  dragDepth += 1;
  if (radialOverlay.hidden) {
    dropZone.classList.add('is-dragging');
  }
});

dropZone.addEventListener('dragover', (event) => {
  event.preventDefault();
});

dropZone.addEventListener('dragleave', (event) => {
  event.preventDefault();
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) {
    dropZone.classList.remove('is-dragging');
  }
});

dropZone.addEventListener('drop', (event) => {
  event.preventDefault();
  dragDepth = 0;
  dropZone.classList.remove('is-dragging');

  const files = event.dataTransfer && event.dataTransfer.files;
  if (files && files.length > 0) {
    handleIncomingFile(files[0]);
  }
});

radialCenter.addEventListener('dragstart', (event) => {
  if (!activeFile) {
    event.preventDefault();
    return;
  }
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', activeFile.name);
});

radialCenter.addEventListener('dragover', (event) => {
  event.preventDefault();
  event.stopPropagation();
  radialCenter.classList.add('is-active');
});

radialCenter.addEventListener('dragleave', () => {
  radialCenter.classList.remove('is-active');
});

radialCenter.addEventListener('drop', (event) => {
  event.preventDefault();
  event.stopPropagation();
  radialCenter.classList.remove('is-active');
  dropZone.classList.remove('is-dragging');
  dragDepth = 0;
  closeMenu();
});

radialCenter.addEventListener('click', (event) => {
  event.stopPropagation();
  closeMenu();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !radialOverlay.hidden) {
    closeMenu();
  }
});

buildRadialMenu(IMAGE_FORMATS);
