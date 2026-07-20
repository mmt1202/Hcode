import { useEffect, useState } from 'react';
import type { McpServerDraft, McpServerRecord, McpTransport } from './types';

interface Props {
  server?: McpServerRecord;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (draft: McpServerDraft) => void;
}

const toLines = (values?: string[]) => values?.join('\n') ?? '';

export function McpServerForm({ server, busy, onCancel, onSubmit }: Props) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [transport, setTransport] = useState<McpTransport>('stdio');
  const [command, setCommand] = useState('');
  const [args, setArgs] = useState('');
  const [url, setUrl] = useState('');
  const [cwd, setCwd] = useState('');
  const [environment, setEnvironment] = useState('');
  const [scope, setScope] = useState<'global' | 'workspace'>('global');

  useEffect(() => {
    setName(server?.name ?? '');
    setDescription(server?.description ?? '');
    setTransport(server?.transport ?? 'stdio');
    setCommand(server?.command ?? '');
    setArgs(toLines(server?.args));
    setUrl(server?.url ?? '');
    setCwd(server?.cwd ?? '');
    setEnvironment(toLines(server?.environmentKeys?.map((key) => `${key}=`)));
    setScope(server?.source === 'workspace' ? 'workspace' : 'global');
  }, [server]);

  const valid = name.trim() && (transport === 'stdio' ? command.trim() : url.trim());
  const submit = () => {
    if (!valid) return;
    const env = Object.fromEntries(environment.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
      const split = line.indexOf('=');
      return split < 0 ? [line, ''] : [line.slice(0, split).trim(), line.slice(split + 1)];
    }));
    onSubmit({
      id: server?.id,
      name: name.trim(), description: description.trim() || undefined, enabled: server?.enabled ?? true,
      transport, command: transport === 'stdio' ? command.trim() : undefined,
      args: transport === 'stdio' ? args.split('\n').map((line) => line.trim()).filter(Boolean) : undefined,
      url: transport === 'stdio' ? undefined : url.trim(), cwd: cwd.trim() || undefined,
      environment: Object.keys(env).length ? env : undefined, source: scope,
    });
  };

  return <div className="mcp-drawer-backdrop" onMouseDown={onCancel}>
    <aside className="mcp-drawer" role="dialog" aria-modal="true" aria-labelledby="mcp-form-title" onMouseDown={(event) => event.stopPropagation()}>
      <header><div><span className="mcp-eyebrow">SERVER CONFIGURATION</span><h2 id="mcp-form-title">{server ? '编辑 MCP Server' : '添加 MCP Server'}</h2></div><button className="mcp-icon-button" onClick={onCancel} aria-label="关闭">×</button></header>
      <div className="mcp-form-scroll">
        <label>名称 <input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="例如 Context7" /></label>
        <label>说明 <textarea rows={2} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="这个 Server 为 Agent 提供什么能力" /></label>
        <fieldset><legend>传输方式</legend><div className="mcp-segmented">{(['stdio', 'streamableHttp', 'sse'] as McpTransport[]).map((item) => <button type="button" className={transport === item ? 'active' : ''} key={item} onClick={() => setTransport(item)}>{item === 'streamableHttp' ? 'HTTP' : item.toUpperCase()}</button>)}</div></fieldset>
        {transport === 'stdio' ? <>
          <label>启动命令 <input value={command} onChange={(event) => setCommand(event.target.value)} placeholder="npx / uvx / executable" /></label>
          <label>参数 <textarea rows={4} value={args} onChange={(event) => setArgs(event.target.value)} placeholder={'每行一个参数\n-y\n@upstash/context7-mcp'} /></label>
        </> : <label>Server URL <input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.com/mcp" /></label>}
        <label>工作目录（可选）<input value={cwd} onChange={(event) => setCwd(event.target.value)} placeholder="D:\\workspace" /></label>
        <label>环境变量 <textarea rows={4} value={environment} onChange={(event) => setEnvironment(event.target.value)} placeholder={'每行 KEY=value；Secret 应使用 Runtime 支持的安全引用'} /><small>界面不会读取已保存 Secret 的明文值。</small></label>
        <label>配置作用域<select value={scope} onChange={(event) => setScope(event.target.value as typeof scope)}><option value="global">全局</option><option value="workspace">当前工作区</option></select></label>
      </div>
      <footer><button className="mcp-button subtle" onClick={onCancel}>取消</button><button className="mcp-button primary" disabled={busy || !valid} onClick={submit}>{busy ? '保存中…' : '保存配置'}</button></footer>
    </aside>
  </div>;
}

