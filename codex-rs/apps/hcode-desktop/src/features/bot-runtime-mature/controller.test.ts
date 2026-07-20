import { describe, expect, it, vi } from 'vitest';
import { BotRuntimeControllerImpl } from './controller';
import { defaultBotPolicy } from './safeConfig';

describe('BotRuntimeControllerImpl', () => {
  it('loads real config status automation state and events', async () => {
    const request = vi.fn(async (method: string) => method === 'hcodeBot/config/read' ? { exists: false, configToml: '', valid: true, issues: [] } : method === 'hcodeBot/status/read' ? { exists: false, enabled: false, valid: true, connections: [], issues: [] } : method === 'hcodeAutomation/state/read' ? { clientConnected: true, jobCount: 1, pendingRecoveryCount: 0, notificationPendingCount: 0 } : { events: [] });
    const controller = new BotRuntimeControllerImpl(request);
    await controller.load();
    expect(request.mock.calls.map(([method]) => method)).toEqual(['hcodeBot/config/read', 'hcodeBot/status/read', 'hcodeAutomation/state/read', 'hcodeAutomation/event/export']);
  });

  it('rejects plaintext credentials before config write', async () => {
    const request = vi.fn(); const controller = new BotRuntimeControllerImpl(request); const policy = defaultBotPolicy();
    policy.connections[0] = { ...policy.connections[0]!, enabled: true, credential: { kind: 'envKey', value: 'sk-plaintext-token' } };
    const result = await controller.save(policy);
    expect(result.availability).toBe('unavailable'); expect(request).not.toHaveBeenCalled();
  });

  it('does not claim providerUnavailable or missing credentials are connected', async () => {
    const request = vi.fn(async (method: string) => method === 'hcodeBot/status/read' ? { exists: true, enabled: true, valid: true, connections: [{ platform: 'qq', label: 'QQ', enabled: true, configured: true, credentialConfigured: true, endpoint: 'http://localhost', accountId: null, readiness: 'providerUnavailable' }], issues: [] } : method === 'hcodeAutomation/state/read' ? {} : method === 'hcodeAutomation/event/export' ? { events: [] } : { exists: true, configToml: '', valid: true, issues: [] });
    const controller = new BotRuntimeControllerImpl(request); await controller.load();
    expect(controller.getSnapshot().connections[0]).toMatchObject({ readiness: 'providerUnavailable', connected: false, sent: false });
  });

  it('normalizes the WeChat status id and surfaces server validation failures', async () => {
    const request = vi.fn(async (method: string) => method === 'hcodeBot/status/read' ? { exists: true, enabled: true, valid: false, connections: [{ platform: 'wechat', label: '微信', enabled: true, configured: true, credentialConfigured: false, endpoint: null, accountId: null, readiness: 'missingCredential' }], issues: [{ message: '微信连接缺少凭据引用' }] } : method === 'hcodeAutomation/state/read' ? {} : method === 'hcodeAutomation/event/export' ? { events: [] } : { exists: true, configToml: '', valid: false, issues: [] });
    const controller = new BotRuntimeControllerImpl(request); await controller.load();
    expect(controller.getSnapshot().connections[0]?.platform).toBe('weChat');
    expect(controller.getSnapshot().error).toContain('微信连接缺少凭据引用');
  });
});
