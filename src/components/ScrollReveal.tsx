import React, { useEffect, useRef, useState } from 'react';

export type RevealVariant = 'up' | 'scale' | 'left' | 'right';

interface ScrollRevealProps {
  children: React.ReactNode;
  variant?: RevealVariant;
  delayMs?: number;
  className?: string;
  once?: boolean;
}

const VARIANT_CLASS: Record<RevealVariant, string> = {
  up: 'scroll-reveal-up',
  scale: 'scroll-reveal-scale',
  left: 'scroll-reveal-left',
  right: 'scroll-reveal-right',
};

export const ScrollReveal: React.FC<ScrollRevealProps> = ({
  children,
  variant = 'up',
  delayMs = 0,
  className = '',
  once = true,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
    return false;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true);
      return;
    }

    // Immediately reveal elements already within or near the initial viewport
    const rect = el.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.96 && rect.bottom >= 0) {
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    }

    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            if (once) {
              observer.unobserve(entry.target);
            }
          } else if (!once) {
            setVisible(false);
          }
        }
      },
      {
        threshold: 0.08,
        rootMargin: '0px 0px -32px 0px',
      },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [once]);

  return (
    <div
      ref={ref}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`scroll-reveal ${VARIANT_CLASS[variant]} ${visible ? 'is-visible' : ''} ${className}`.trim()}
    >
      {children}
    </div>
  );
};
