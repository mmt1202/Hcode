import { useEffect } from 'react';
import { useAppStore } from '@/stores/appStore';

export function NavigationHistory() {
  const panel = useAppStore((state) => state.activePanel);
  const projectCwd = useAppStore((state) => state.selectedProjectCwd);
  const taskId = useAppStore((state) => state.activeThreadId);
  const recordNavigation = useAppStore((state) => state.recordNavigation);
  const navigateHistory = useAppStore((state) => state.navigateHistory);
  const navigationHistory = useAppStore((state) => state.navigationHistory);
  const navigationIndex = useAppStore((state) => state.navigationIndex);

  useEffect(() => {
    const current = navigationHistory[navigationIndex];
    if (current?.panel === panel && current.projectCwd === projectCwd && current.taskId === taskId) return;
    recordNavigation({ panel, projectCwd, taskId });
  }, [navigationHistory, navigationIndex, panel, projectCwd, recordNavigation, taskId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      navigateHistory(event.key === 'ArrowLeft' ? 'back' : 'forward');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigateHistory]);

  return null;
}
