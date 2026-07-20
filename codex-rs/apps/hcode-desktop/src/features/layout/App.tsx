import { AppServerProvider } from '@/services/app-server/AppServerContext';
import { useAppStore } from '@/stores/appStore';
import StatusBar from './StatusBar';
import DesktopTitleBar from './DesktopTitleBar';
import { useEffect, useState } from 'react';
import { useAppServer } from '@/services/app-server/AppServerContext';
import { AgentRuntimeSurface, AutomationRuntimeSurface, BotRuntimeSurface, CentralConversationSurface, CodeReviewRuntimeSurface, CollaborationRuntimeSurface, CommandCenterRuntimeSurface, DesktopTaskHeader, DiagnosticsRuntimeSurface, DocsRuntimeSurface, HarmonyRuntimeHub, MatureDesignSystem, MemoryRuntimeSurface, NotificationsRuntimeSurface, ProviderRuntimeSurface } from '@/features/integration';
import { OnboardingSurface } from '@/features/integration/onboarding/OnboardingSurface';
import { MatureExtensions, MatureProductRail, MatureProjectNavigation, MatureSettings, RuntimeUnavailableSurface } from '@/features/integration/MatureDesktop';
import Inspector from './Inspector';
import type { ProductPanel } from '@/stores/appStore';
import '../../styles/global.css';

function AutomationSurface() { return <AutomationRuntimeSurface />; }

function AppShell() {
  const activePanel = useAppStore((s) => s.activePanel);
  const setActivePanel = useAppStore((s) => s.setActivePanel);
  const setSelectedProjectCwd = useAppStore((s) => s.setSelectedProjectCwd);
  const setActiveThread = useAppStore((s) => s.setActiveThread);
  const setInspectorOpen = useAppStore((s) => s.setInspectorOpen);
  const inspectorOpen = useAppStore((s) => s.inspectorOpen);
  const selectedProjectCwd = useAppStore((s) => s.selectedProjectCwd);
  const connectionStatus = useAppStore((s) => s.connectionStatus);
  const { methods } = useAppServer();
  const [providerOpen, setProviderOpen] = useState(false);
  const [harmonySection, setHarmonySection] = useState<'harmony' | 'migration'>('harmony');

  useEffect(() => {
    const selectHarmonySection = (event: Event) => setHarmonySection((event as CustomEvent<'harmony' | 'migration'>).detail);
    window.addEventListener('hcode:harmony-section', selectHarmonySection);
    return () => window.removeEventListener('hcode:harmony-section', selectHarmonySection);
  }, []);

  useEffect(() => {
    if (activePanel === 'chat' && (!selectedProjectCwd || connectionStatus !== 'connected')) setActivePanel('onboarding');
  }, [activePanel, connectionStatus, selectedProjectCwd, setActivePanel]);

  useEffect(() => window.hcode?.onMenuCommand((command) => {
    if (command === 'open-settings') setActivePanel('settings');
    if (command === 'open-scheduled') setActivePanel('scheduler');
    if (command === 'toggle-inspector') setInspectorOpen(!inspectorOpen);
    if (command === 'open-project') void window.hcode?.pickWorkspace().then((cwd) => cwd && setSelectedProjectCwd(cwd));
    if (command === 'new-task') { setActiveThread(null); setActivePanel('chat'); }
  }), [methods, inspectorOpen, selectedProjectCwd, setActivePanel, setActiveThread, setInspectorOpen, setSelectedProjectCwd]);

  useEffect(() => window.hcode?.onDeepLink(({ action, params }) => {
    if (action === 'settings/open') setActivePanel('settings');
    if (action === 'provider/open') { setProviderOpen(true); setActivePanel('settings'); }
    if (action === 'automation/open') setActivePanel('automation');
    if (action === 'mcp/open') setActivePanel('mcp');
    if (action === 'bots/open') setActivePanel('bots');
    if (action === 'scheduler/open') setActivePanel('scheduler');
    if (action === 'inbox/open') setActivePanel('inbox');
    if (action === 'review/open') setActivePanel('review');
    if (action === 'collaboration/open') setActivePanel('collaboration');
    if (action === 'memory/open') setActivePanel('memory');
    if (action === 'docs/open') setActivePanel('extensions');
    if (action === 'knowledge/open') setActivePanel('extensions');
    if (action === 'performance/open') setActivePanel('performance');
    if (action === 'diagnostics/open') setActivePanel('performance');
    if (action === 'migration/open') { setHarmonySection('migration'); setActivePanel('hcode'); }
    if (action === 'runtime/open') setActivePanel('runtime');
    if (action === 'updates/open') setActivePanel('updates');
    if (action === 'app-gallery/open') setActivePanel('app-gallery');
    if (action === 'onboarding/open') setActivePanel('onboarding');
    if (action === 'project/open' && params.path) { setSelectedProjectCwd(params.path); setActivePanel('chat'); }
    if (action === 'task/open' && params.id && methods) void methods.threadResume({ threadId: params.id }).then((response) => { setActiveThread(response.thread.id); setActivePanel('chat'); });
  }), [methods, setActivePanel, setActiveThread, setSelectedProjectCwd]);

  return (
    <div id="hcode-main" style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <DesktopTitleBar />

      {/* Main content */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <MatureProductRail />
        <MatureProjectNavigation />

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {activePanel === 'onboarding' ? <OnboardingSurface onDone={() => setActivePanel('chat')} /> : activePanel === 'settings' ? providerOpen ? <ProviderRuntimeSurface /> : <MatureSettings /> : activePanel === 'extensions' ? <DocsRuntimeSurface /> : activePanel === 'mcp' ? <MatureExtensions initialKind="mcp" initialSection="mcp" /> : activePanel === 'memory' ? <MemoryRuntimeSurface /> : activePanel === 'automation' ? <AutomationSurface /> : activePanel === 'bots' ? <BotRuntimeSurface /> : activePanel === 'inbox' ? <NotificationsRuntimeSurface /> : activePanel === 'review' ? <CodeReviewRuntimeSurface /> : activePanel === 'hcode' ? <HarmonyRuntimeHub initialSection={harmonySection} /> : activePanel === 'collaboration' ? <CollaborationRuntimeSurface /> : activePanel === 'performance' ? <DiagnosticsRuntimeSurface /> : activePanel === 'runtime' ? <AgentRuntimeSurface /> : activePanel === 'chat' ? (
            <>
              <DesktopTaskHeader />
              <CentralConversationSurface />
            </>
          ) : <RuntimeUnavailableSurface panel={activePanel as Exclude<ProductPanel, 'chat' | 'hcode' | 'extensions' | 'automation' | 'settings'>} />}
        </div>

        <Inspector />
      </div>

      <CommandCenterRuntimeSurface />

      <StatusBar />
    </div>
  );
}

export default function App() {
  return (
    <AppServerProvider>
      <MatureDesignSystem><AppShell /></MatureDesignSystem>
    </AppServerProvider>
  );
}
