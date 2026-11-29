import React, { useEffect, useRef } from 'react';

export interface FitsPixelPreviewData {
  previewWidth: number;
  previewHeight: number;
  grayscaleBase64: string;
}

interface FitsPixelPreviewProps {
  preview: FitsPixelPreviewData;
  alt: string;
}

export const FitsPixelPreview: React.FC<FitsPixelPreviewProps> = ({ preview, alt }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { previewWidth, previewHeight, grayscaleBase64 } = preview;
    if (!Number.isInteger(previewWidth) || !Number.isInteger(previewHeight) ||
        previewWidth < 1 || previewHeight < 1 || previewWidth > 512 || previewHeight > 512) return;

    const binary = window.atob(grayscaleBase64);
    if (binary.length !== previewWidth * previewHeight) return;
    const gray = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) gray[index] = binary.charCodeAt(index);

    canvas.width = previewWidth;
    canvas.height = previewHeight;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) return;
    const image = context.createImageData(previewWidth, previewHeight);
    for (let index = 0; index < gray.length; index += 1) {
      const pixel = gray[index];
      const offset = index * 4;
      image.data[offset] = pixel;
      image.data[offset + 1] = pixel;
      image.data[offset + 2] = pixel;
      image.data[offset + 3] = 255;
    }
    context.putImageData(image, 0, 0);
  }, [preview]);

  return (
    <figure className="mt-3 w-full rounded-md border border-line bg-black p-2">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={alt}
        className="mx-auto block max-h-[420px] max-w-full object-contain"
        style={{ imageRendering: 'auto' }}
      />
      <figcaption className="mt-2 text-center text-[10px] text-white/70">{alt}</figcaption>
    </figure>
  );
};
