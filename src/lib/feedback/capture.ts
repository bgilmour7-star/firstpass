'use client';

// Take the picture of the screen for feedback (decision 0067). Runs in the browser when she presses Send with the
// picture switched on. The feedback sheet itself is left out, and anything she typed into an email, phone or
// password box is blanked. It's drawn at most 900px wide as a JPEG, so it stays small. The library loads only now.
const MAX_W = 900;

export async function captureScreen(): Promise<string | null> {
  try {
    const { default: html2canvas } = await import('html2canvas-pro');
    const shot = await html2canvas(document.body, {
      scale: 1,
      logging: false,
      useCORS: true,
      width: window.innerWidth,
      height: window.innerHeight,
      x: window.scrollX,
      y: window.scrollY,
      windowWidth: window.innerWidth,
      windowHeight: window.innerHeight,
      ignoreElements: (el) => el.getAttribute?.('role') === 'dialog',
      onclone: (doc) => {
        doc.querySelectorAll<HTMLInputElement>('input[type=email], input[type=password], input[type=tel]').forEach((i) => {
          i.value = '';
          i.setAttribute('value', '');
        });
      },
    });
    const w = Math.min(MAX_W, shot.width);
    const h = Math.round((shot.height * w) / shot.width);
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(shot, 0, 0, w, h);
    const url = out.toDataURL('image/jpeg', 0.6);
    return url.startsWith('data:image/jpeg;base64,') ? url : null;
  } catch {
    return null;
  }
}
