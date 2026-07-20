import { randomUUID, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
const MAX_BODY_BYTES = 1024 * 1024;
const MAX_QUEUE_ITEMS = 500;
function statePath(userDataPath) {
    return join(userDataPath, "bot-gateway-queue.json");
}
function readState(userDataPath) {
    const path = statePath(userDataPath);
    if (!existsSync(path))
        return { messages: [], replies: [] };
    try {
        const parsed = JSON.parse(readFileSync(path, "utf8"));
        return {
            messages: Array.isArray(parsed.messages) ? parsed.messages.slice(-MAX_QUEUE_ITEMS) : [],
            replies: Array.isArray(parsed.replies) ? parsed.replies.slice(-MAX_QUEUE_ITEMS) : [],
        };
    }
    catch {
        return { messages: [], replies: [] };
    }
}
function writeState(userDataPath, state) {
    const path = statePath(userDataPath);
    const temporaryPath = `${path}.tmp`;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(temporaryPath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
    rmSync(path, { force: true });
    renameSync(temporaryPath, path);
}
function json(response, status, value) {
    response.writeHead(status, { "content-type": "application/json; charset=utf-8" });
    response.end(JSON.stringify(value));
}
async function readJson(request) {
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        size += buffer.length;
        if (size > MAX_BODY_BYTES)
            throw new Error("request body too large");
        chunks.push(buffer);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}
function isAuthorized(request, configuredToken) {
    if (!configuredToken)
        return true;
    const authorization = request.headers.authorization ?? "";
    const supplied = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    const expectedBuffer = Buffer.from(configuredToken);
    const suppliedBuffer = Buffer.from(supplied);
    return expectedBuffer.length === suppliedBuffer.length && timingSafeEqual(expectedBuffer, suppliedBuffer);
}
function parseMessage(value) {
    if (!value || typeof value !== "object")
        return null;
    const input = value;
    if (!["qq", "weChat", "feishu"].includes(input.platform ?? "")
        || typeof input.conversationId !== "string"
        || typeof input.senderId !== "string"
        || typeof input.text !== "string"
        || !input.text.trim())
        return null;
    return {
        conversationId: input.conversationId,
        groupId: typeof input.groupId === "string" ? input.groupId : null,
        id: typeof input.id === "string" && input.id.trim() ? input.id : randomUUID(),
        platform: input.platform,
        receivedAt: typeof input.receivedAt === "number" ? input.receivedAt : Date.now(),
        senderId: input.senderId,
        text: input.text,
        title: typeof input.title === "string" ? input.title : null,
        workspace: typeof input.workspace === "string" ? input.workspace : null,
    };
}
export function startBotGatewayServer(userDataPath) {
    const host = "127.0.0.1";
    const port = Number(process.env.HCODE_BOT_GATEWAY_PORT ?? 43180);
    const configuredToken = process.env.HCODE_BOT_GATEWAY_TOKEN;
    const state = readState(userDataPath);
    const server = createServer(async (request, response) => {
        try {
            const url = new URL(request.url ?? "/", `http://${host}:${port}`);
            if (request.method === "GET" && url.pathname === "/v1/hcode/health") {
                json(response, 200, {
                    connected: true,
                    gatewayVersion: "1",
                    platforms: ["qq", "weChat", "feishu"],
                    queuedMessages: state.messages.length,
                    queuedReplies: state.replies.length,
                });
                return;
            }
            if (!isAuthorized(request, configuredToken)) {
                json(response, 401, { error: "unauthorized" });
                return;
            }
            if (request.method === "POST" && url.pathname === "/v1/hcode/ingest") {
                const message = parseMessage(await readJson(request));
                if (!message) {
                    json(response, 400, { error: "invalid normalized bot message" });
                    return;
                }
                if (!state.messages.some((item) => item.platform === message.platform && item.id === message.id)) {
                    state.messages.push(message);
                    state.messages = state.messages.slice(-MAX_QUEUE_ITEMS);
                    writeState(userDataPath, state);
                }
                json(response, 202, { accepted: true, messageId: message.id });
                return;
            }
            if (request.method === "POST" && url.pathname === "/v1/hcode/messages/pull") {
                const body = await readJson(request);
                const limit = typeof body.limit === "number" ? Math.min(Math.max(body.limit, 1), 50) : 10;
                json(response, 200, { cursor: null, messages: state.messages.slice(0, limit) });
                return;
            }
            if (request.method === "POST" && url.pathname === "/v1/hcode/messages/reply") {
                const body = await readJson(request);
                if (!body.messageId || !body.threadId || !body.turnId || !body.platform) {
                    json(response, 400, { error: "invalid bot reply" });
                    return;
                }
                state.messages = state.messages.filter((item) => item.id !== body.messageId || item.platform !== body.platform);
                state.replies.push({ ...body, createdAt: Date.now() });
                state.replies = state.replies.slice(-MAX_QUEUE_ITEMS);
                writeState(userDataPath, state);
                json(response, 200, { accepted: true });
                return;
            }
            if (request.method === "POST" && url.pathname === "/v1/hcode/replies/pull") {
                const body = await readJson(request);
                const limit = typeof body.limit === "number" ? Math.min(Math.max(body.limit, 1), 50) : 10;
                const platform = typeof body.platform === "string" ? body.platform : null;
                const replies = state.replies.filter((item) => !platform || item.platform === platform).slice(0, limit);
                const replyIds = new Set(replies.map((item) => `${item.platform}:${item.messageId}`));
                state.replies = state.replies.filter((item) => !replyIds.has(`${item.platform}:${item.messageId}`));
                writeState(userDataPath, state);
                json(response, 200, { replies });
                return;
            }
            json(response, 404, { error: "not found" });
        }
        catch (error) {
            json(response, 500, { error: error instanceof Error ? error.message : String(error) });
        }
    });
    server.on("error", (error) => {
        if (error.code !== "EADDRINUSE")
            console.error(`[hcode-desktop] bot gateway failed: ${error.message}`);
    });
    server.listen(port, host);
    return server;
}
