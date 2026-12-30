const FORMATS = ['PNG', 'JPG', 'WEBP', 'PDF'];
const SVG_NS = 'http://www.w3.org/2000/svg';
const CENTER = 260;
const OUTER_R = 246;
const INNER_R = 104;
const LABEL_R = (OUTER_R + INNER_R) / 2;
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
let statusTimer = null;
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

function buildRadialMenu() {
  const step = 360 / FORMATS.length;
  const offset = -135;

  FORMATS.forEach((format, index) => {
    const startDeg = offset + index * step;
    const endDeg = startDeg + step;
    const midDeg = startDeg + step / 2;
    const labelPos = polarToCartesian(CENTER, CENTER, LABEL_R, midDeg);

    const group = document.createElementNS(SVG_NS, 'g');
    group.classList.add('segment-group');
    group.dataset.format = format;
    group.setAttribute('role', 'button');
    group.setAttribute('tabindex', '0');
    group.setAttribute('aria-label', `Convert to ${format}`);

    const path = document.createElementNS(SVG_NS, 'path');
    path.classList.add('segment-path');
    path.setAttribute('d', createAnnularSectorPath(startDeg, endDeg));

    const label = document.createElementNS(SVG_NS, 'text');
    label.classList.add('segment-label');
    label.setAttribute('x', labelPos.x.toFixed(2));
    label.setAttribute('y', labelPos.y.toFixed(2));
    label.textContent = format;

    group.appendChild(path);
    group.appendChild(label);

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
  clearTimeout(statusTimer);
  statusBanner.hidden = true;
  rejectMessage.hidden = true;
  setActiveFile(file);
  idleView.hidden = true;
  radialOverlay.hidden = false;
  dropZone.classList.add('is-menu-open');
}

function closeMenu() {
  clearTimeout(statusTimer);
  activeFile = null;
  statusBanner.hidden = true;
  radialOverlay.hidden = true;
  idleView.hidden = false;
  dropZone.classList.remove('is-menu-open');
  fileInput.value = '';
}

function showRejectMessage(text) {
  rejectMessage.textContent = text;
  rejectMessage.hidden = false;
}

function triggerConversion(format) {
  if (!activeFile) return;
  clearTimeout(statusTimer);
  statusBanner.textContent = `Converting to ${format}...`;
  statusBanner.hidden = false;

  statusTimer = setTimeout(() => {
    statusBanner.textContent = 'Not implemented yet';
  }, 850);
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

buildRadialMenu();
