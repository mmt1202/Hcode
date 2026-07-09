import { Minus, Square, X } from "lucide-react";

async function controlWindow(action: "close" | "maximize" | "minimize") {
  await window.hcodeDesktop?.windowControl(action);
}

export function WindowControls() {
  return (
    <div className="window-controls" aria-label="窗口控制">
      <button type="button" aria-label="最小化窗口" onClick={() => void controlWindow("minimize")}>
        <Minus size={11} />
      </button>
      <button type="button" aria-label="最大化或还原窗口" onClick={() => void controlWindow("maximize")}>
        <Square size={9} />
      </button>
      <button type="button" aria-label="关闭窗口" onClick={() => void controlWindow("close")}>
        <X size={12} />
      </button>
    </div>
  );
}
