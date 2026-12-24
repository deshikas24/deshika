import { useState } from 'react';
import { ImageIcon } from 'lucide-react';

export function ProductImage({ src, alt, className = '' }: { src?: string | undefined; alt: string; className?: string }) {
  const [failed, setFailed] = useState<string>();
  if (!src || failed === src) return <div role="img" aria-label={`${alt}: image unavailable`} className={`flex items-center justify-center bg-secondary text-muted-foreground ${className}`}><ImageIcon className="size-12" strokeWidth={1} /></div>;
  return <img src={src} alt={alt} className={className} loading="lazy" onError={() => setFailed(src)} />;
}