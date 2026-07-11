import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import type { GameAction } from "./engine";

export type CursorPacket = { playerId: string; name: string; color: string; x: number; y: number; at: number };
export type PlayerPresence = { playerId: string; name: string; color: string; onlineAt: number };

type BridgeOptions = {
  roomCode: string;
  player: PlayerPresence;
  onCursor: (packet: CursorPacket) => void;
  onAction: (action: GameAction) => void;
  onPresence: (players: PlayerPresence[]) => void;
};

export type RealtimeBridge = {
  kind: "supabase" | "local";
  sendCursor: (packet: CursorPacket) => void;
  sendAction: (action: GameAction) => void;
  close: () => Promise<void>;
};

const COLORS = ["#ff5d73", "#35d6b4", "#ffd34e", "#8c7dff", "#41a8ff", "#ff8c42"];

export function playerColor(index: number) {
  return COLORS[index % COLORS.length];
}

function envConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? { url, key } : null;
}

export function hasSupabaseConfig() {
  return Boolean(envConfig());
}

async function connectSupabase(options: BridgeOptions, config: { url: string; key: string }): Promise<RealtimeBridge> {
  const client: SupabaseClient = createClient(config.url, config.key, {
    auth: { persistSession: true, autoRefreshToken: true },
  });
  let { data: sessionData } = await client.auth.getSession();
  if (!sessionData.session) {
    const { error } = await client.auth.signInAnonymously();
    if (error) throw error;
    ({ data: sessionData } = await client.auth.getSession());
  }
  const userId = sessionData.session?.user.id;
  if (!userId) throw new Error("Anonymous session unavailable");

  const code = options.roomCode.toUpperCase();
  const roomResult = await client
    .from("rooms")
    .select("id, code, status")
    .eq("code", code)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  let room = roomResult.data;
  if (roomResult.error) throw roomResult.error;

  if (!room) {
    const { error: createError } = await client.from("rooms").insert({
      code,
      host_user_id: userId,
      seed: Date.now(),
    });
    if (createError && createError.code !== "23505") throw createError;
    const result = await client.from("rooms").select("id, code, status").eq("code", code).single();
    if (result.error) throw result.error;
    room = result.data;
  }
  if (room.status !== "lobby" && room.status !== "briefing" && room.status !== "work") {
    throw new Error("Room is no longer joinable");
  }

  const { error: joinError } = await client.from("room_players").upsert({
    room_id: room.id,
    user_id: userId,
    display_name: options.player.name,
    color: options.player.color,
    last_seen_at: new Date().toISOString(),
  }, { onConflict: "room_id,user_id" });
  if (joinError) throw joinError;

  const { error: secretError } = await client.from("player_secrets").upsert({
    room_id: room.id,
    user_id: userId,
    secret_task_id: `mission-${Math.abs(code.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0)) % 12}`,
  }, { onConflict: "room_id,user_id", ignoreDuplicates: true });
  if (secretError) throw secretError;

  const channel: RealtimeChannel = client.channel(code, {
    config: {
      private: true,
      broadcast: { self: false, ack: false },
      presence: { key: options.player.playerId },
    },
  });

  channel
    .on("broadcast", { event: "cursor_move" }, ({ payload }) => options.onCursor(payload as CursorPacket))
    .on("broadcast", { event: "game_action" }, ({ payload }) => options.onAction(payload as GameAction))
    .on("presence", { event: "sync" }, () => {
      const entries = Object.values(channel.presenceState()).flat() as unknown as PlayerPresence[];
      options.onPresence(entries);
    });

  await new Promise<void>((resolve, reject) => {
    channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await channel.track(options.player);
        resolve();
      }
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") reject(new Error(`Realtime ${status}`));
    });
  });

  return {
    kind: "supabase",
    sendCursor: (packet) => { void channel.send({ type: "broadcast", event: "cursor_move", payload: packet }); },
    sendAction: (action) => { void channel.send({ type: "broadcast", event: "game_action", payload: action }); },
    close: async () => { await channel.untrack(); await client.removeChannel(channel); },
  };
}

function connectLocal(options: BridgeOptions): RealtimeBridge {
  const channel = new BroadcastChannel(`one-mouse-${options.roomCode.toUpperCase()}`);
  const presences = new Map<string, PlayerPresence>([[options.player.playerId, options.player]]);

  const publishPresence = () => options.onPresence([...presences.values()]);
  channel.onmessage = (message: MessageEvent<{ kind: string; payload: unknown }>) => {
    const { kind, payload } = message.data;
    if (kind === "cursor") options.onCursor(payload as CursorPacket);
    if (kind === "action") options.onAction(payload as GameAction);
    if (kind === "presence") {
      const player = payload as PlayerPresence;
      presences.set(player.playerId, player);
      publishPresence();
    }
    if (kind === "hello") channel.postMessage({ kind: "presence", payload: options.player });
    if (kind === "leave") {
      presences.delete((payload as { playerId: string }).playerId);
      publishPresence();
    }
  };
  channel.postMessage({ kind: "hello", payload: null });
  channel.postMessage({ kind: "presence", payload: options.player });
  publishPresence();

  return {
    kind: "local",
    sendCursor: (packet) => channel.postMessage({ kind: "cursor", payload: packet }),
    sendAction: (action) => channel.postMessage({ kind: "action", payload: action }),
    close: async () => {
      channel.postMessage({ kind: "leave", payload: { playerId: options.player.playerId } });
      channel.close();
    },
  };
}

export async function connectRealtime(options: BridgeOptions): Promise<RealtimeBridge> {
  const config = envConfig();
  if (config) return connectSupabase(options, config);
  return connectLocal(options);
}
