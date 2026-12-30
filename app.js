const FORMAT_CONFIG = {
  PNG: { mime: 'image/png', ext: 'png', disabled: false, label: 'PNG' },
  JPG: { mime: 'image/jpeg', ext: 'jpg', disabled: false, label: 'JPG' },
  WEBP: { mime: 'image/webp', ext: 'webp', disabled: false, label: 'WEBP' },
  PDF: { mime: 'application/pdf', ext: 'pdf', disabled: false, label: 'PDF' },
};
const ALL_FORMATS = ['PNG', 'JPG', 'WEBP', 'PDF'];
const SVG_NS = 'http://www.w3.org/2000/svg';
const CENTER = 260;
const OUTER_R = 246;
const INNER_R = 104;
const LABEL_R = (OUTER_R + INNER_R) / 2;
const EXPORT_QUALITY = 0.92;
const IMAGE_EXTENSIONS = new Set([
  'png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'tiff', 'tif', 'ico', 'avif', 'heic', 'heif',
]);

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
  return 'OTHER';
}

function getTargetFormats(file) {
  const sourceFormat = getSourceFormat(file);
  return ALL_FORMATS.filter((format) => format !== sourceFormat);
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
            showRejectMessage(`"${candidate.name}" is not an image or PDF.`);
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
  if (file.type === 'application/pdf' || file.type.startsWith('image/')) {
    return true;
  }
  const ext = file.name.split('.').pop().toLowerCase();
  return ext === 'pdf' || IMAGE_EXTENSIONS.has(ext);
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
    // Fallback to HTMLImageElement for formats like SVG where createImageBitmap may fail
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

let pdfJsPromise = null;

async function getPdfJs() {
  if (!pdfJsPromise) {
    pdfJsPromise = import('/node_modules/pdfjs-dist/build/pdf.min.mjs').then((pdfjsLib) => {
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/node_modules/pdfjs-dist/build/pdf.worker.min.mjs';
      return pdfjsLib;
    });
  }
  return pdfJsPromise;
}

async function convertPdfToImage(sourceFile, targetFormat, config) {
  const pdfjsLib = await getPdfJs();
  const data = new Uint8Array(await sourceFile.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data }).promise;
  const page = await pdf.getPage(1);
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
  const blob = await canvasToBlob(canvas, config.mime, EXPORT_QUALITY);
  return { blob, numPages: pdf.numPages };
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

async function triggerConversion(format) {
  if (!activeFile) return;
  const config = FORMAT_CONFIG[format];
  if (!config || config.disabled) return;

  const sourceFile = activeFile;
  const sourceFormat = getSourceFormat(sourceFile);
  showBanner(`Converting to ${format}...`, false);

  try {
    let blob;
    let labelPrefix = `Converted to ${format}`;

    if (sourceFormat === 'PDF') {
      const result = await convertPdfToImage(sourceFile, format, config);
      blob = result.blob;
      if (result.numPages > 1) {
        labelPrefix = `Converted page 1 of ${result.numPages} to ${format}`;
      }
    } else if (format === 'PDF') {
      blob = await convertImageToPdf(sourceFile);
    } else {
      blob = await convertImageToImage(sourceFile, format, config);
    }

    const outputName = buildOutputFilename(sourceFile.name, config.ext);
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
    showRejectMessage(`"${file.name}" was ignored. Only images and PDFs open the menu.`);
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

buildRadialMenu(ALL_FORMATS);
