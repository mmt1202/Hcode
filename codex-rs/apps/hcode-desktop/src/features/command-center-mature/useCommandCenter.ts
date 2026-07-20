import { useCallback, useEffect, useState } from 'react';

export interface CommandCenterHotkeyOptions {
  disabled?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/** Owns Cmd/Ctrl+K behavior without requiring the host application to install listeners. */
export function useCommandCenter(options: CommandCenterHotkeyOptions = {}) {
  const [open, setOpenState] = useState(false);
  const setOpen = useCallback((next: boolean) => {
    setOpenState(next);
    options.onOpenChange?.(next);
  }, [options.onOpenChange]);

  useEffect(() => {
    if (options.disabled) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(!open);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, options.disabled, setOpen]);

  return { open, setOpen, toggle: () => setOpen(!open) };
}

