import React, { useEffect, useRef, useState } from 'react';

export type RevealVariant = 'up' | 'scale' | 'left' | 'right';

interface ScrollRevealProps {
  children: React.ReactNode;
  variant?: RevealVariant;
  delayMs?: number;
  className?: string;
  retriggerOnScrollDown?: boolean;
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
  retriggerOnScrollDown = true,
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

    let raf1 = 0;
    let raf2 = 0;

    // If the banner starts already inside the initial viewport, double-RAF guarantees
    // the browser paints the starting offset before swiping it cleanly upward.
    const initialRect = el.getBoundingClientRect();
    if (initialRect.top < window.innerHeight * 0.85 && initialRect.bottom > 0) {
      raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setVisible(true));
      });
    }

    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return () => {
        if (raf1) cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            if (!retriggerOnScrollDown) {
              observer.unobserve(entry.target);
            }
          } else if (retriggerOnScrollDown && entry.boundingClientRect.top >= window.innerHeight * 0.98) {
            // Reset only when scrolling back up so scrolling down swipes the banner up again
            setVisible(false);
          }
        }
      },
      {
        threshold: 0.06,
        rootMargin: '0px 0px -36px 0px',
      },
    );

    observer.observe(el);
    return () => {
      if (raf1) cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
      observer.disconnect();
    };
  }, [retriggerOnScrollDown]);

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
