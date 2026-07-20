import { useEffect, useRef } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import {
  botGatewaySessionKey,
  type BotGatewayMessage,
  type BotGatewaySession,
} from "./botGatewayTypes";

const POLL_INTERVAL_MS = 2_500;
const RESULT_INTERVAL_MS = 1_000;

function wait(milliseconds: number) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

async function waitForTurn(
  runtime: AppServerRuntimeController,
  threadId: string,
  turnId: string,
  isDisposed: () => boolean,
) {
  while (true) {
    if (isDisposed()) throw new Error("Bot 网关运行已停止");
    const result = await runtime.readBotTurnResult(threadId, turnId);
    if (result.status !== "inProgress") return result;
    await wait(RESULT_INTERVAL_MS);
  }
}

export function useBotGatewayRuntime(runtime: AppServerRuntimeController) {
  const runtimeRef = useRef(runtime);
  const cursorRef = useRef<string | null>(null);
  const pollingRef = useRef(false);
  runtimeRef.current = runtime;

  useEffect(() => {
    const bridge = window.hcodeDesktop;
    const controlServiceUrl = runtime.botStatus?.controlServiceUrl?.trim();
    if (!bridge || runtime.connection.status !== "connected" || !runtime.botStatus?.enabled || !controlServiceUrl) {
      return;
    }

    let disposed = false;
    const processMessage = async (message: BotGatewayMessage, sessions: Map<string, BotGatewaySession>) => {
      const key = botGatewaySessionKey(message.platform, message.conversationId);
      const existing = sessions.get(key) ?? null;
      if (existing?.lastMessageId === message.id) return;

      let threadId = existing?.threadId ?? null;
      let turnId = existing?.activeMessageId === message.id ? existing.activeTurnId ?? null : null;
      if (!threadId || !turnId) {
        const cwd = message.workspace?.trim()
          || runtimeRef.current.botStatus?.defaultWorkspace?.trim()
          || runtimeRef.current.connection.workspaceRoot?.trim();
        if (!cwd) throw new Error("Bot 消息没有可用工作区");
        const run = await runtimeRef.current.runBotMessage({
          cwd,
          messageId: message.id,
          platform: message.platform,
          senderId: message.senderId,
          text: message.text,
          threadId,
          title: message.title?.trim() || `${message.platform} · ${message.conversationId}`,
        });
        threadId = run.threadId;
        turnId = run.turnId;
        const activeSession = await bridge.botSessionUpsert({
          activeMessageId: message.id,
          activeTurnId: turnId,
          conversationId: message.conversationId,
          lastMessageId: existing?.lastMessageId ?? null,
          platform: message.platform,
          threadId,
          updatedAt: Date.now(),
        });
        sessions.set(key, activeSession);
        window.dispatchEvent(new Event("hcode:botSessionsChanged"));
      }

      const result = await waitForTurn(runtimeRef.current, threadId, turnId, () => disposed);
      await bridge.botGatewayReply({
        baseUrl: controlServiceUrl,
        error: result.error,
        messageId: message.id,
        platform: message.platform,
        status: result.status === "inProgress" ? "failed" : result.status,
        text: result.text,
        threadId,
        turnId,
      });
      const completedSession = await bridge.botSessionUpsert({
        activeMessageId: null,
        activeTurnId: null,
        conversationId: message.conversationId,
        lastMessageId: message.id,
        platform: message.platform,
        threadId,
        updatedAt: Date.now(),
      });
      sessions.set(key, completedSession);
      window.dispatchEvent(new Event("hcode:botSessionsChanged"));
      void bridge.notify({
        body: `${message.platform} 消息已由 HCode 任务处理`,
        title: "Bot 任务完成",
      });
    };

    const poll = async () => {
      if (disposed || pollingRef.current) return;
      pollingRef.current = true;
      try {
        const [pulled, storedSessions] = await Promise.all([
          bridge.botGatewayPull({ baseUrl: controlServiceUrl, cursor: cursorRef.current, limit: 10 }),
          bridge.botSessionList(),
        ]);
        const sessions = new Map(storedSessions.map((session) => [
          botGatewaySessionKey(session.platform, session.conversationId),
          session,
        ]));
        for (const message of pulled.messages) {
          if (disposed) return;
          await processMessage(message, sessions);
        }
        cursorRef.current = pulled.cursor;
      } catch (error) {
        console.error(`[hcode-desktop] bot gateway poll failed: ${error instanceof Error ? error.message : String(error)}`);
      } finally {
        pollingRef.current = false;
      }
    };

    void poll();
    const timer = window.setInterval(() => void poll(), POLL_INTERVAL_MS);
    return () => {
      disposed = true;
      window.clearInterval(timer);
    };
  }, [runtime.botStatus?.controlServiceUrl, runtime.botStatus?.enabled, runtime.connection.status]);
}
