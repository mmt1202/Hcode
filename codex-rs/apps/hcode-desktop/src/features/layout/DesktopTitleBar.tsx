import { useEffect, useState } from 'react';

const menus = ['文件', '编辑', '视图', '帮助'];

export default function DesktopTitleBar() {
  const [maximized, setMaximized] = useState(false);
  const desktopAvailable = Boolean(window.hcode);

  useEffect(() => {
    void window.hcode?.window.isMaximized().then(setMaximized);
  }, []);

  const isWindows = navigator.userAgent.includes('Windows');

  return (
    <header className="desktop-titlebar">
      <div className="titlebar-drag-region">
        <span className="titlebar-brand">HCode</span>
        <nav aria-label="应用菜单" className="titlebar-menus">
          {menus.map((menu) => (
            <button
              className="titlebar-menu"
              key={menu}
              type="button"
              disabled={!desktopAvailable}
              title={desktopAvailable ? `${menu}菜单` : `${menu}菜单 unavailable：桌面菜单桥接未注入`}
              onClick={() => void window.hcode?.openMenu(menu)}
            >
              {menu}
            </button>
          ))}
        </nav>
      </div>
      {isWindows && (
        <div className="window-controls" aria-label="窗口控制">
          <button aria-label="最小化" disabled={!desktopAvailable} onClick={() => void window.hcode?.window.minimize()}><span className="window-control-minimize" /></button>
          <button
            aria-label={maximized ? '还原窗口' : '最大化窗口'}
            disabled={!desktopAvailable}
            onClick={() => void window.hcode?.window.toggleMaximize().then(setMaximized)}
          >
            <span className={maximized ? 'window-control-restore' : 'window-control-maximize'} />
          </button>
          <button className="window-close" aria-label="关闭到后台" disabled={!desktopAvailable} onClick={() => void window.hcode?.window.close()}><span className="window-control-close" /></button>
        </div>
      )}
    </header>
  );
}
