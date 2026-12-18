'use client';

import { useState } from 'react';

interface DemoImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
}

export function DemoImage({ src, alt, className = 'h-full w-full object-cover' }: DemoImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return null;
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
