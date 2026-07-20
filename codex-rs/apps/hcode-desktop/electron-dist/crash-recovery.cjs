"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.installMainProcessRecovery = installMainProcessRecovery;
exports.attachRendererRecovery = attachRendererRecovery;
const electron_1 = require("electron");
function installMainProcessRecovery(logger, recordEvent) {
    let handlingFatalError = false;
    const recover = (kind, error) => {
        logger.error(kind, error);
        recordEvent?.('main-process', 'failed');
        if (handlingFatalError)
            return;
        handlingFatalError = true;
        const prompt = async () => {
            if (!electron_1.app.isReady())
                await electron_1.app.whenReady();
            const { response } = await electron_1.dialog.showMessageBox({
                type: 'error',
                title: 'HCode 需要重新启动',
                message: '桌面主进程发生异常。日志已安全保存，可以重新启动恢复任务。',
                detail: '为避免在界面中暴露路径、命令或凭据，具体错误仅写入已脱敏的本地日志。',
                buttons: ['重新启动', '退出'],
                defaultId: 0,
                cancelId: 1,
                noLink: true,
            });
            if (response === 0)
                electron_1.app.relaunch();
            electron_1.app.exit(1);
        };
        void prompt().catch((promptError) => {
            logger.error('Unable to show main-process recovery prompt', promptError);
            electron_1.app.exit(1);
        });
    };
    process.on('uncaughtException', (error) => recover('Uncaught main-process exception', error));
    process.on('unhandledRejection', (error) => recover('Unhandled main-process rejection', error));
    electron_1.app.on('child-process-gone', (_event, details) => {
        logger.warn('Electron child process exited', details);
    });
}
function attachRendererRecovery(window, logger, recordEvent) {
    let recoveryDialogOpen = false;
    window.webContents.on('render-process-gone', (_event, details) => {
        if (details.reason === 'clean-exit')
            return;
        logger.error('Renderer process exited', details);
        recordEvent?.('renderer', 'failed');
        if (recoveryDialogOpen || window.isDestroyed())
            return;
        recoveryDialogOpen = true;
        void electron_1.dialog.showMessageBox(window, {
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
            else if (response === 1) {
                electron_1.app.relaunch();
                electron_1.app.exit(1);
            }
            else
                electron_1.app.quit();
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
