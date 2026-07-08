export function DiagnosticsPanel() {
  return (
    <section className="hcode-panel">
      <h3>构建诊断</h3>
      <ul>
        <li>hvigor build：待接真实 exec / approval。</li>
        <li>ohpm install：待接工具链检测 API。</li>
        <li>hdc devices：待接设备列表 API。</li>
        <li>hilog：待接实时日志流 API。</li>
      </ul>
      <p>当前面板展示分类和入口，不伪造真实运行状态。</p>
    </section>
  );
}
