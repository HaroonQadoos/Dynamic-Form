import { useEffect, useState, type ReactNode } from 'react';

const EXIT_MS = 200;

/** Fades children in when shown and out before unmounting when hidden. */
export function Reveal({ show, children }: { show: boolean; children: ReactNode }) {
  const [mounted, setMounted] = useState(show);
  useEffect(() => {
    if (show) return setMounted(true);
    const t = setTimeout(() => setMounted(false), EXIT_MS);
    return () => clearTimeout(t);
  }, [show]);
  if (!show && !mounted) return null;
  return (
    <div className={show ? 'reveal-in' : 'reveal-out'} inert={!show}>
      {children}
    </div>
  );
}
