"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  createInitialState,
  formatClock,
  gameReducer,
  missionFor,
  SECRET_MISSIONS,
  type AppId,
  type DesktopItem,
  type GameAction,
} from "./game/engine";
import {
  connectRealtime,
  hasSupabaseConfig,
  playerColor,
  type CursorPacket,
  type PlayerPresence,
  type RealtimeBridge,
} from "./game/realtime";

type RemoteCursor = CursorPacket & { visible: boolean };
type Toast = { id: number; text: string; tone: "good" | "bad" | "info" };

const APPS: { id: AppId; icon: string; label: string; notification?: number }[] = [
  { id: "files", icon: "▱", label: "檔案總管" },
  { id: "mail", icon: "✉", label: "公司郵件", notification: 3 },
  { id: "slides", icon: "▤", label: "簡報" },
  { id: "report", icon: "▦", label: "Q4 報表" },
  { id: "food", icon: "♨", label: "雞動外送" },
  { id: "trash", icon: "♲", label: "回收桶" },
];

const DEMO_PLAYERS: PlayerPresence[] = [
  { playerId: "bot-finance", name: "財務阿明", color: "#35d6b4", onlineAt: 0 },
  { playerId: "bot-intern", name: "實習生小美", color: "#ffd34e", onlineAt: 0 },
  { playerId: "bot-design", name: "設計老王", color: "#8c7dff", onlineAt: 0 },
];

function makeRoomCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 5 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
}

function makePlayerId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `p-${Date.now()}-${Math.random()}`;
}

function AppWindow({ app, onClose, onAction, completed }: {
  app: AppId;
  onClose: () => void;
  onAction: (id: string, label: string, good?: boolean) => void;
  completed: string[];
}) {
  const actionButton = (id: string, label: string, result: string, good = false) => (
    <button className={`system-action ${completed.includes(id) ? "is-done" : ""}`} onClick={() => onAction(id, result, good)} disabled={completed.includes(id)}>
      {completed.includes(id) ? "✓ 已完成" : label}
    </button>
  );

  return (
    <section className={`app-window app-${app}`} data-testid="app-window" aria-label={`${app} 應用程式視窗`}>
      <header className="window-titlebar">
        <div className="window-title"><span className="window-mark">◫</span>{APPS.find((item) => item.id === app)?.label}</div>
        <div className="window-controls"><button aria-label="最小化">—</button><button aria-label="關閉視窗" onClick={onClose}>×</button></div>
      </header>
      {app === "mail" && <div className="window-body mail-body">
        <aside className="mail-folders"><strong>郵件</strong><span>收件匣 <b>3</b></span><span>草稿</span><span>已寄出</span><span>垃圾郵件 <b>47</b></span></aside>
        <div className="mail-list">
          <div className="mail-toolbar"><button>＋ 新郵件</button><span>搜尋公司秘密…</span></div>
          <article className="mail-item urgent"><b>投資人 James</b><span>RE: 簡報的數字是真的嗎？</span><time>09:41</time></article>
          <article className="mail-item"><b>老闆</b><span>不要再全部回覆</span><time>09:38</time></article>
          <article className="mail-item"><b>人資部</b><span>辦公室炸雞味來源調查</span><time>昨天</time></article>
          <div className="mail-compose">
            <span>收件人：投資人、老闆、全公司</span><strong>主旨：Final final 真的 final 簡報</strong>
            <p>附件：投資人簡報_FINAL.ppt　Q4_最終版.xlsx</p>
            <div>{actionButton("send-mail-action", "寄出正確郵件", "寄出了投資人郵件", true)}{actionButton("send-meme", "附上神秘圖片", "把迷因寄給了所有投資人")}</div>
          </div>
        </div>
      </div>}
      {app === "files" && <div className="window-body files-body">
        <div className="file-path">公司電腦 › 桌面 › <b>INVESTOR_FINAL_真的_final</b></div>
        <div className="folder-grid">
          <div className="folder"><span>▱</span><b>正確版本</b><small>3 個項目</small></div>
          <div className="folder danger"><span>▱</span><b>千萬別用</b><small>29 個項目</small></div>
          <div className="folder"><span>▦</span><b>Q4_最終版.xlsx</b><small>今天 09:42</small></div>
          <div className="folder"><span>▤</span><b>簡報_FINAL.ppt</b><small>今天 09:37</small></div>
        </div>
        <div className="file-actions">{actionButton("sort-files-action", "自動整理正確檔案", "整理好了投資人資料夾", true)}{actionButton("rename-boss", "重新命名老闆自拍", "把老闆自拍改名為「禿頭最終版」")}</div>
      </div>}
      {app === "slides" && <div className="window-body slides-body">
        <aside>{[9, 10, 11, 12, 13].map((n) => <div key={n} className={n === 12 ? "selected" : ""}><small>{n}</small><span /></div>)}</aside>
        <div className="slide-canvas"><div className="slide-badge">Q4 BUSINESS MAGIC</div><h2>成長率 <em>???%</em></h2><div className="chart"><i style={{ height: "32%" }} /><i style={{ height: "48%" }} /><i style={{ height: "62%" }} /><i className="question" style={{ height: "86%" }}>?</i></div><p>* 數據由實習生憑感覺估計</p>
          <div className="slide-actions">{actionButton("fix-slide-action", "填入 87% 並鎖定", "修好了簡報第 12 頁", true)}{actionButton("comic-font", "套用「歡樂粗體」", "把投資簡報換成了犯罪字體")}</div>
        </div>
      </div>}
      {app === "report" && <div className="window-body sheet-body">
        <div className="formula">fx　=SUM(希望,奇蹟,本季營收)</div>
        <table><thead><tr><th>部門</th><th>Q3</th><th>Q4</th><th>差異</th></tr></thead><tbody><tr><td>銷售</td><td>4,200</td><td>7,854</td><td className="up">+87%</td></tr><tr><td>行銷</td><td>2,100</td><td>1,032</td><td className="down">-51%</td></tr><tr><td>炸雞預算</td><td>0</td><td>12,000</td><td className="up">∞</td></tr><tr><td>合理性</td><td>普通</td><td>可疑</td><td className="down">!</td></tr></tbody></table>
        <div className="sheet-actions">{actionButton("verify-report", "確認公式與檔名", "確認了 Q4 報表沒有爆炸", true)}{actionButton("trash-report", "移到回收桶", "把 Q4 報表丟進回收桶")}</div>
      </div>}
      {app === "food" && <div className="window-body food-body"><div className="food-brand"><span>♨</span><div><b>雞動外送</b><small>上班的動力，來自報帳</small></div></div><div className="food-card"><div className="chicken">🍗</div><div><h3>財富自由派對桶</h3><p>12 人份炸雞＋一杯無糖綠茶</p><strong>公司價 $12,000</strong></div></div><label>發票抬頭<input defaultValue="投資人會買單股份有限公司" /></label>{actionButton("order-food", "使用公司卡立即下單", "用公司卡訂了 12 人份炸雞")}</div>}
      {app === "trash" && <div className="window-body trash-body"><div className="trash-icon">♲</div><h3>這裡沒有重要檔案。</h3><p>至少目前看起來沒有。</p>{actionButton("empty-trash", "清空回收桶", "在老闆面前清空了回收桶")}</div>}
    </section>
  );
}

export default function Home() {
  const [game, dispatch] = useReducer(gameReducer, undefined, () => createInitialState(20260711));
  const [screen, setScreen] = useState<"home" | "game">("home");
  const [name, setName] = useState("新來的");
  const [joinCode, setJoinCode] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [playerId] = useState(makePlayerId);
  const [players, setPlayers] = useState<PlayerPresence[]>([]);
  const [remoteCursors, setRemoteCursors] = useState<Record<string, RemoteCursor>>({});
  const [seconds, setSeconds] = useState(120);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [connectedKind, setConnectedKind] = useState<"supabase" | "local" | "offline">("offline");
  const [showMission, setShowMission] = useState(false);
  const [bossAlert, setBossAlert] = useState(false);
  const [onlineAt] = useState(() => Date.now());
  const bridgeRef = useRef<RealtimeBridge | null>(null);
  const cursorTick = useRef(0);
  const localPlayer = useMemo(() => ({ playerId, name: name.trim() || "新來的", color: playerColor(0), onlineAt }), [name, onlineAt, playerId]);
  const mission = useMemo(() => missionFor(game.seed, 0), [game.seed]);

  const toast = useCallback((text: string, tone: Toast["tone"] = "info") => {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current, { id, text, tone }].slice(-3));
    window.setTimeout(() => setToasts((current) => current.filter((item) => item.id !== id)), 2600);
  }, []);

  const emit = useCallback((action: GameAction) => {
    dispatch(action);
    bridgeRef.current?.sendAction(action);
  }, []);

  const connect = useCallback(async (code: string) => {
    try {
      const bridge = await connectRealtime({
        roomCode: code,
        player: localPlayer,
        onCursor: (packet) => setRemoteCursors((current) => ({ ...current, [packet.playerId]: { ...packet, visible: true } })),
        onAction: (action) => dispatch(action),
        onPresence: (nextPlayers) => setPlayers(nextPlayers.slice(0, 6)),
      });
      bridgeRef.current = bridge;
      setConnectedKind(bridge.kind);
    } catch {
      setConnectedKind("offline");
      toast("即時服務暫時離線，已切換成單機展示模式", "bad");
    }
  }, [localPlayer, toast]);

  const enterRoom = useCallback((code: string) => {
    const normalized = code.toUpperCase();
    setRoomCode(normalized);
    setScreen("game");
    setPlayers([localPlayer, ...DEMO_PLAYERS]);
    dispatch({ type: "phase_change", phase: "briefing" });
    void connect(normalized);
  }, [connect, localPlayer]);

  useEffect(() => () => { void bridgeRef.current?.close(); }, []);

  useEffect(() => {
    if (screen !== "game" || game.phase !== "work") return;
    const timer = window.setInterval(() => {
      setSeconds((current) => {
        if (current <= 1) {
          dispatch({ type: "phase_change", phase: "inspection" });
          setBossAlert(true);
          window.setTimeout(() => setBossAlert(false), 3400);
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [game.phase, screen]);

  useEffect(() => {
    if (screen !== "game" || game.phase !== "work" || connectedKind !== "offline") return;
    const timer = window.setInterval(() => {
      const now = Date.now() / 1000;
      setRemoteCursors(Object.fromEntries(DEMO_PLAYERS.map((player, index) => [player.playerId, {
        ...player,
        x: 45 + Math.sin(now * (0.7 + index * 0.11)) * 26,
        y: 48 + Math.cos(now * (0.9 + index * 0.13)) * 24,
        at: Date.now(),
        visible: true,
      }])));
    }, 50);
    return () => window.clearInterval(timer);
  }, [connectedKind, game.phase, screen]);

  const onPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (game.phase !== "work") return;
    const now = performance.now();
    if (now - cursorTick.current < 50) return;
    cursorTick.current = now;
    const bounds = event.currentTarget.getBoundingClientRect();
    bridgeRef.current?.sendCursor({ ...localPlayer, x: ((event.clientX - bounds.left) / bounds.width) * 100, y: ((event.clientY - bounds.top) / bounds.height) * 100, at: Date.now() });
  };

  const completeFirstTask = (actor = localPlayer.name) => {
    const first = game.tasks.find((task) => !task.done);
    if (first) emit({ type: "task_complete", taskId: first.id, actor });
  };

  const appAction = (id: string, label: string, good = false) => {
    emit({ type: "click", actionId: id, actor: localPlayer.name, label, good });
    toast(label, good ? "good" : "bad");
    if (good) completeFirstTask();
  };

  const startWork = () => {
    setSeconds(120);
    setShowMission(false);
    emit({ type: "phase_change", phase: "work" });
    toast("開始上班。請保持最低限度的專業。", "info");
  };

  const nextDay = () => {
    emit({ type: "next_day" });
    setSeconds(120);
  };

  const shareReport = async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1200; canvas.height = 630;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#081b35"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#ffd34e"; ctx.fillRect(55, 55, 1090, 12);
    ctx.fillStyle = "#f4f1e8"; ctx.font = "900 68px Arial"; ctx.fillText("今日公司災難報告", 55, 155);
    ctx.fillStyle = "#91a7c3"; ctx.font = "28px Arial"; ctx.fillText(`ONE MOUSE INC. · ROOM ${roomCode}`, 58, 205);
    ctx.fillStyle = "#35d6b4"; ctx.font = "900 118px Arial"; ctx.fillText(`${game.score.toLocaleString()} 分`, 55, 365);
    ctx.fillStyle = "#ff5d73"; ctx.font = "900 44px Arial"; ctx.fillText(`混亂指數 ${game.chaos}%`, 60, 435);
    ctx.fillStyle = "#f4f1e8"; ctx.font = "30px Arial"; ctx.fillText(`祕密任務：${mission.title}`, 60, 520);
    ctx.fillStyle = "#91a7c3"; ctx.font = "22px Arial"; ctx.fillText("全公司只有一支滑鼠，責任卻有六份。", 60, 565);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return;
    const file = new File([blob], `one-mouse-${roomCode}.png`, { type: "image/png" });
    if (navigator.share && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: "今日公司災難報告" });
    else {
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a"); link.href = url; link.download = file.name; link.click(); URL.revokeObjectURL(url);
    }
  };

  if (screen === "home") return (
    <main className="landing-shell">
      <div className="landing-grid" aria-hidden="true" />
      <header className="brand-bar"><div className="mini-logo"><span>1</span>MOUSE INC.</div><div className="build-tag">BUILD 00.87 · 絕對穩定版</div></header>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span /> 2–6 人瀏覽器派對遊戲</div>
          <h1>全公司<br />只有<span>一支滑鼠</span></h1>
          <p>一起救公司。偷偷害同事。<br />在老闆發現之前，假裝一切正常。</p>
          <div className="hero-stats"><div><strong>6</strong><small>最多同事</small></div><div><strong>120</strong><small>秒內交件</small></div><div><strong>0</strong><small>人願意負責</small></div></div>
        </div>
        <div className="login-panel">
          <div className="panel-sticker">準時下班<br /><b>不保證</b></div>
          <div className="login-title"><span className="computer-icon">▣</span><div><h2>打卡進公司</h2><p>不用註冊，反正人資也不會記得你</p></div></div>
          <label>你的職場假名<input aria-label="你的職場假名" value={name} maxLength={12} onChange={(event) => setName(event.target.value)} /></label>
          <button className="primary-button" data-testid="create-room" onClick={() => enterRoom(makeRoomCode())}><span>＋</span> 建立災難現場 <b>→</b></button>
          <div className="or"><span />或加入別人的<span /></div>
          <div className="join-row"><input aria-label="房間代碼" placeholder="輸入 5 碼房間代碼" value={joinCode} maxLength={5} onChange={(event) => setJoinCode(event.target.value.replace(/[^a-z0-9]/gi, "").toUpperCase())} /><button disabled={joinCode.length !== 5} onClick={() => enterRoom(joinCode)}>加入</button></div>
          <div className="service-note"><i className={hasSupabaseConfig() ? "online" : "local"} />{hasSupabaseConfig() ? "全球即時連線已啟用" : "展示模式 · 多分頁可用同代碼連線"}</div>
        </div>
      </section>
      <footer className="landing-footer"><span>不需要安裝</span><span>不需要帳號</span><span>需要幾個不可靠的朋友</span></footer>
    </main>
  );

  const phaseLabel = game.phase === "briefing" ? "晨間簡報" : game.phase === "work" ? "緊急工作中" : game.phase === "inspection" ? "老闆檢查" : game.phase === "results" ? "災難報告" : "等待中";
  const fakePlayers = players.length > 1 ? players : [localPlayer, ...DEMO_PLAYERS];

  return (
    <main className="game-shell" onPointerMove={onPointerMove}>
      <header className="game-topbar">
        <div className="game-logo"><span>1</span><div><b>MOUSE INC.</b><small>共享辦公系統</small></div></div>
        <div className="room-info"><small>災難現場</small><button onClick={() => { void navigator.clipboard?.writeText(roomCode); toast("房間代碼已複製", "good"); }}>{roomCode}<span>▣</span></button></div>
        <div className="day-info"><small>第 {game.day} 個工作日</small><strong>{phaseLabel}</strong></div>
        <div className={`clock ${seconds <= 10 ? "danger" : ""}`}><small>距離老闆抵達</small><strong>{formatClock(seconds)}</strong></div>
        <button className="mission-toggle" onClick={() => setShowMission((value) => !value)}>◉ 私人任務</button>
      </header>

      <section className="workspace">
        <aside className="team-panel">
          <div className="panel-heading"><span>在線同事</span><b>{Math.min(fakePlayers.length, 6)}/6</b></div>
          <div className="player-list">{fakePlayers.slice(0, 6).map((player, index) => <div className={`player-card ${player.playerId === playerId ? "you" : ""}`} key={player.playerId}><i style={{ background: player.color }} /><div><strong>{player.name}</strong><small>{player.playerId === playerId ? "你 · 今日背鍋人" : index === 1 ? "財務部" : index === 2 ? "實習生" : "設計部"}</small></div><span>{player.playerId === playerId ? "YOU" : "●"}</span></div>)}</div>
          <div className="connection-status"><i className={connectedKind === "supabase" ? "online" : "local"} /><div><b>{connectedKind === "supabase" ? "全球即時連線" : connectedKind === "local" ? "本機房間連線" : "展示同事模式"}</b><small>{connectedKind === "supabase" ? "游標同步 20 Hz" : "打開另一分頁測試多人"}</small></div></div>
        </aside>

        <section className="desktop" aria-label="共享公司桌面">
          <div className="desktop-wallpaper"><div className="wallpaper-logo"><span>1</span><b>MOUSE</b><small>WORK TOGETHER. BLAME EACH OTHER.</small></div></div>
          <div className="desktop-icons">{APPS.map((app) => <button className="desktop-icon" key={app.id} onDoubleClick={() => emit({ type: "window_action", app: app.id })} onClick={() => emit({ type: "window_action", app: app.id })}><span>{app.icon}{app.notification && <b>{app.notification}</b>}</span><small>{app.label}</small></button>)}</div>

          {game.items.filter((item) => item.status !== "hidden").map((item: DesktopItem) => <button className={`loose-file ${item.status}`} key={item.id} style={{ left: `${item.x}%`, top: `${item.y}%` }} onDoubleClick={() => emit({ type: "window_action", app: item.id === "q4" ? "report" : item.id === "deck" ? "slides" : "files" })}><span>{item.icon}</span><small>{item.label}</small></button>)}

          {game.activeApp && <AppWindow app={game.activeApp} onClose={() => emit({ type: "window_action", app: null })} onAction={appAction} completed={game.completedActions} />}

          <div className="taskbar"><button className="start-button">1</button><div className="taskbar-apps">{game.activeApp && <button onClick={() => emit({ type: "window_action", app: game.activeApp })}>{APPS.find((app) => app.id === game.activeApp)?.icon} {APPS.find((app) => app.id === game.activeApp)?.label}</button>}</div><div className="tray"><span>⌁</span><span>▥</span><b>{new Date().toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" })}</b></div></div>

          {Object.values(remoteCursors).map((cursor) => cursor.playerId !== playerId && <div className="remote-cursor" key={cursor.playerId} style={{ left: `${cursor.x}%`, top: `${cursor.y}%`, color: cursor.color }}><span>➤</span><b style={{ background: cursor.color }}>{cursor.name}</b></div>)}

          {game.phase === "briefing" && <div className="phase-overlay briefing-card"><div className="briefing-index">DAY 0{game.day}</div><span className="boss-avatar">▰</span><h2>投資人 {game.day === 1 ? "15 分鐘後" : game.day === 2 ? "正在電梯裡" : "已經到門口"} 抵達</h2><p>公開目標要一起完成，但每個人都有一件不能說的私事。</p><div className="briefing-tasks">{game.tasks.map((task) => <div key={task.id}><i>□</i><div><b>{task.title}</b><small>{task.detail}</small></div><strong>+{task.points}</strong></div>)}</div><button className="primary-button" onClick={startWork}>開始假裝專業 <b>→</b></button></div>}

          {game.phase === "inspection" && <div className="phase-overlay inspection-card"><div className="stamp">突擊</div><span className="boss-face">ಠ_ಠ</span><h2>老闆正在檢查電腦</h2><p>{game.tasks.filter((task) => task.done).length === game.tasks.length ? "居然全部完成了。這很可疑。" : `還有 ${game.tasks.filter((task) => !task.done).length} 件工作沒做完，開始互相指責吧。`}</p><div className="inspection-score"><span>團隊績效 <b>{game.score}</b></span><span>混亂指數 <b>{game.chaos}%</b></span></div><button className="primary-button" onClick={nextDay}>{game.day >= 3 ? "查看災難報告" : "活到下一個工作日"} <b>→</b></button></div>}

          {game.phase === "results" && <div className="phase-overlay result-card"><div className="result-kicker">END OF DAY INCIDENT REPORT</div><h2>今日公司災難報告</h2><div className="result-metrics"><div><small>團隊績效</small><strong>{game.score.toLocaleString()}</strong><span>分</span></div><div><small>混亂指數</small><strong>{game.chaos}</strong><span>%</span></div><div><small>完成工作</small><strong>{game.timeline.filter((item) => item.tone === "good").length}</strong><span>件</span></div></div><div className="mission-reveal"><span>你的秘密身分</span><b>{mission.title}</b><p>{mission.detail}</p></div><div className="result-actions"><button onClick={() => void shareReport()}>分享災難報告</button><button onClick={() => { dispatch({ type: "reset", seed: Date.now() }); dispatch({ type: "phase_change", phase: "briefing" }); setSeconds(120); }}>再害公司一次</button></div></div>}
        </section>

        <aside className="tasks-panel">
          <div className="panel-heading"><span>今日 KPI</span><b>{game.tasks.filter((task) => task.done).length}/{game.tasks.length}</b></div>
          <div className="progress-track"><i style={{ width: `${game.tasks.filter((task) => task.done).length / game.tasks.length * 100}%` }} /></div>
          <div className="task-list">{game.tasks.map((task, index) => <button key={task.id} className={task.done ? "done" : ""} onClick={() => !task.done && completeFirstTask()} disabled={game.phase !== "work"}><span>{task.done ? "✓" : index + 1}</span><div><b>{task.title}</b><small>{task.detail}</small></div><strong>+{task.points}</strong></button>)}</div>
          <div className="chaos-meter"><div><span>公司混亂指數</span><b>{game.chaos}%</b></div><div className="chaos-track"><i style={{ width: `${game.chaos}%` }} /></div><small>{game.chaos < 30 ? "一切看似正常。令人不安。" : game.chaos < 70 ? "有人開始更新履歷了。" : "法務正在衝上樓。"}</small></div>
          <div className="event-log"><b>即時辦公室紀錄</b>{game.timeline.slice(-4).reverse().map((item) => <p key={item.id} className={item.tone}><span>•</span>{item.actor} {item.text}</p>)}{game.timeline.length === 0 && <p><span>•</span>系統等待第一個錯誤決定…</p>}</div>
        </aside>
      </section>

      {showMission && <aside className="mission-popover"><button aria-label="關閉私人任務" onClick={() => setShowMission(false)}>×</button><small>機密 · 不要念出來</small><h3>{mission.title}</h3><p>{mission.detail}</p><div><span>成功獎勵</span><b>+{mission.points}</b></div><em>其他 {SECRET_MISSIONS.length - 1} 種任務會在新局隨機出現</em></aside>}
      {bossAlert && <div className="boss-alert"><span>!</span><div><b>老闆抵達</b><small>所有人，手離開滑鼠。</small></div></div>}
      <div className="toast-stack" aria-live="polite">{toasts.map((item) => <div key={item.id} className={`toast ${item.tone}`}>{item.tone === "good" ? "✓" : item.tone === "bad" ? "!" : "i"}<span>{item.text}</span></div>)}</div>
      <div className="mobile-warning"><b>桌面危機需要桌面電腦</b><p>請使用寬度至少 1024px 的瀏覽器加入公司。</p></div>
    </main>
  );
}
