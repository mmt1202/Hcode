import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { createDesignSystemController } from '@/features/design-system-mature';

export function MatureDesignSystem({ children }: { children: ReactNode }) {
  const controller = useMemo(() => createDesignSystemController(), []);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  const [breakpoint, setBreakpoint] = useState(() => controller.resolveBreakpoint(window.innerWidth));
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: light)');
    const updateTheme = () => setTheme(media.matches ? 'light' : 'dark');
    const updateBreakpoint = () => setBreakpoint(controller.resolveBreakpoint(window.innerWidth));
    media.addEventListener('change', updateTheme); window.addEventListener('resize', updateBreakpoint);
    return () => { media.removeEventListener('change', updateTheme); window.removeEventListener('resize', updateBreakpoint); };
  }, [controller]);
  return <div className="hcode-mature" data-theme={theme} data-breakpoint={breakpoint} style={{ '--hcode-font-scale': controller.getPreferences().fontScale } as CSSProperties}><a href="#hcode-main" data-mature-skip-link="true">跳到主要内容</a>{children}</div>;
}
