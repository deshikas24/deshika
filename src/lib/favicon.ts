/** Favicon uploads are raster PNGs so they can be safely decoded and resized before storage. */
export function faviconProblem(file: { type: string; size: number }, width: number, height: number): string | null {
  if (file.type !== 'image/png') return 'Use a square PNG image.';
  if (file.size > 5 * 1024 * 1024) return 'Use an image smaller than 5 MB.';
  if (width !== height || width < 32) return 'Use a square PNG at least 32 × 32 pixels.';
  return null;
}

export async function prepareFavicon(file: File): Promise<File> {
  const image = await createImageBitmap(file).catch(() => { throw new Error('This image could not be opened. Use a PNG.'); });
  try {
    const problem = faviconProblem(file, image.width, image.height);
    if (problem) throw new Error(problem);
    const size = image.width >= 512 ? 512 : image.width >= 192 ? 192 : 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('The image could not be prepared.');
    context.drawImage(image, 0, 0, size, size);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => b ? resolve(b) : reject(new Error('The image could not be prepared.')), 'image/png'));
    return new File([blob], 'favicon.png', { type: 'image/png' });
  } finally { image.close(); }
}

export type ManifestIcon = { src: string; sizes: string; type: string; purpose: string };

/** Builds the PWA web app manifest using the exact uploaded favicon alongside standard 192/512 PNG entries. */
export function buildWebManifest(faviconUrl: string | null) {
  const safeFavicon = typeof faviconUrl === 'string' && faviconUrl.startsWith('https://') ? faviconUrl : null;
  const icons: ManifestIcon[] = [
    ...(safeFavicon ? [{ src: safeFavicon, sizes: 'any', type: 'image/png', purpose: 'any' }] : []),
    { src: '/icons/deshika-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
    { src: '/icons/deshika-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
  ];
  return {
    name: 'Deshika',
    short_name: 'Deshika',
    description: 'Deshika (দেশিকা) — online shopping, delivered across Bangladesh.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#FFFFFF',
    theme_color: '#056B42',
    icons,
  };
}