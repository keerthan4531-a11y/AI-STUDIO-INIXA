'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminOverlay() {
  const router = useRouter();

  // Keyboard shortcut listener: Ctrl + Shift + Alt + V
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.altKey && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        router.push('/admin');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [router]);

  return null;
}
