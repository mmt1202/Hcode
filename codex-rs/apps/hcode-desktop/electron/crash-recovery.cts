import { app, BrowserWindow, dialog, type RenderProcessGoneDetails } from 'electron';
import type { HcodeLogger } from './logger.cjs';
import type { DiagnosticEventKind } from './diagnostics/types.cjs';

export function installMainProcessRecovery(logger: HcodeLogger, recordEvent?: (kind: DiagnosticEventKind, outcome: 'failed') => void): void {
  let handlingFatalError = false;
  const recover = (kind: string, error: unknown) => {
    logger.error(kind, error);
    recordEvent?.('main-process', 'failed');
    if (handlingFatalError) return;
    handlingFatalError = true;
    const prompt = async () => {
      if (!app.isReady()) await app.whenReady();
      const { response } = await dialog.showMessageBox({
        type: 'error',
        title: 'HCode 需要重新启动',
        message: '桌面主进程发生异常。日志已安全保存，可以重新启动恢复任务。',
        detail: '为避免在界面中暴露路径、命令或凭据，具体错误仅写入已脱敏的本地日志。',
        buttons: ['重新启动', '退出'],
        defaultId: 0,
        cancelId: 1,
        noLink: true,
      });
      if (response === 0) app.relaunch();
      app.exit(1);
    };
    void prompt().catch((promptError) => {
      logger.error('Unable to show main-process recovery prompt', promptError);
      app.exit(1);
    });
  };
  process.on('uncaughtException', (error) => recover('Uncaught main-process exception', error));
  process.on('unhandledRejection', (error) => recover('Unhandled main-process rejection', error));
  app.on('child-process-gone', (_event, details) => {
    logger.warn('Electron child process exited', details);
  });
}

export function attachRendererRecovery(
  window: BrowserWindow,
  logger: HcodeLogger,
  recordEvent?: (kind: DiagnosticEventKind, outcome: 'recovered' | 'failed') => void,
): void {
  let recoveryDialogOpen = false;
  window.webContents.on('render-process-gone', (_event, details: RenderProcessGoneDetails) => {
    if (details.reason === 'clean-exit') return;
    logger.error('Renderer process exited', details);
    recordEvent?.('renderer', 'failed');
    if (recoveryDialogOpen || window.isDestroyed()) return;
    recoveryDialogOpen = true;
    void dialog.showMessageBox(window, {
      type: 'error',
      title: 'HCode 页面已停止',
      message: 'Renderer 发生异常。任务数据由 Runtime 持久化，可重新加载页面或重启应用。',
      detail: `恢复原因：${details.reason}（退出码 ${details.exitCode}）。具体错误仅保存在已脱敏的本地日志。`,
      buttons: ['重新加载', '重新启动 HCode', '退出'],
      defaultId: 0,
      cancelId: 2,
      noLink: true,
    }).then(({ response }) => {
      recoveryDialogOpen = false;
      if (response === 0 && !window.isDestroyed()) {
        recordEvent?.('renderer', 'recovered');
        window.reload();
      }
      else if (response === 1) { app.relaunch(); app.exit(1); }
      else app.quit();
    }).catch((error) => {
      recoveryDialogOpen = false;
      logger.error('Unable to show renderer recovery prompt', error);
    });
  });
  window.on('unresponsive', () => {
    logger.warn('Renderer became unresponsive');
    window.webContents.send('hcode:runtime-event', { component: 'renderer', state: 'unresponsive' });
  });
  window.on('responsive', () => {
    logger.info('Renderer recovered responsiveness');
    window.webContents.send('hcode:runtime-event', { component: 'renderer', state: 'running' });
  });
}
