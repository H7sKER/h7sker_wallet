/**
 * Generates crisp monochrome H7SKER app logo PNG binaries on the client via Canvas.
 * Matches the exact shield + architectural H emblem used in HHXLogo.tsx.
 */

export type IconRenderStyle = 'square' | 'round' | 'foreground' | 'splash';

function drawH7Shield(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  scale: number,
  strokeColor: string
) {
  ctx.save();
  // Original SVG viewBox is 24x24, centered at (12, 12)
  ctx.translate(centerX - 12 * scale, centerY - 12 * scale);
  ctx.scale(scale, scale);

  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.15;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'square';

  // Shield outline: M4 4.5L12 2L20 4.5V11L12 22L4 11V4.5Z
  ctx.beginPath();
  ctx.moveTo(4, 4.5);
  ctx.lineTo(12, 2);
  ctx.lineTo(20, 4.5);
  ctx.lineTo(20, 11);
  ctx.lineTo(12, 22);
  ctx.lineTo(4, 11);
  ctx.closePath();
  ctx.stroke();

  // Inner H: M8.5 8V16M15.5 8V16M7 12H17
  ctx.lineWidth = 2.05;
  ctx.beginPath();
  ctx.moveTo(8.5, 8);
  ctx.lineTo(8.5, 16);
  ctx.moveTo(15.5, 8);
  ctx.lineTo(15.5, 16);
  ctx.moveTo(7, 12);
  ctx.lineTo(17, 12);
  ctx.stroke();

  ctx.restore();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

export async function renderH7IconPng(
  size: number,
  style: IconRenderStyle
): Promise<Uint8Array> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable for icon generation.');
  }

  ctx.clearRect(0, 0, size, size);

  if (style === 'square') {
    ctx.fillStyle = '#000000';
    drawRoundedRect(ctx, 0, 0, size, size, Math.round(size * 0.2));
    ctx.fill();

    // Subtle monochrome inner hairline frame
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = Math.max(1, size * 0.012);
    const pad = Math.round(size * 0.055);
    drawRoundedRect(ctx, pad, pad, size - pad * 2, size - pad * 2, Math.round(size * 0.16));
    ctx.stroke();

    drawH7Shield(ctx, size / 2, size / 2, (size * 0.56) / 24, '#FFFFFF');
  } else if (style === 'round') {
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = Math.max(1, size * 0.015);
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.445, 0, Math.PI * 2);
    ctx.stroke();

    drawH7Shield(ctx, size / 2, size / 2, (size * 0.52) / 24, '#FFFFFF');
  } else if (style === 'foreground') {
    // Transparent canvas; centered inside Android adaptive icon 66% safe zone
    drawH7Shield(ctx, size / 2, size / 2, (size * 0.42) / 24, '#FFFFFF');
  } else {
    // Splash screen artwork on pure #000000 background
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, size, size);
    drawH7Shield(ctx, size / 2, size * 0.44, (size * 0.28) / 24, '#FFFFFF');

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.round(size * 0.085)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('H7SKER', size / 2, size * 0.67);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode PNG icon.'))),
      'image/png'
    );
  });
  return new Uint8Array(await blob.arrayBuffer());
}
