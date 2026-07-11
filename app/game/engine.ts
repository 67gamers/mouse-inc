export type Phase = "lobby" | "briefing" | "work" | "inspection" | "results";

export type AppId = "files" | "mail" | "slides" | "food" | "trash" | "report";

export type DesktopItem = {
  id: string;
  label: string;
  icon: string;
  x: number;
  y: number;
  ownerId: string | null;
  status: "normal" | "hidden" | "trashed";
};

export type TimelineEvent = {
  id: string;
  at: number;
  actor: string;
  text: string;
  tone: "good" | "bad" | "chaos";
};

export type PublicTask = {
  id: string;
  title: string;
  detail: string;
  done: boolean;
  points: number;
};

export type GameState = {
  seed: number;
  phase: Phase;
  day: number;
  score: number;
  chaos: number;
  version: number;
  activeApp: AppId | null;
  tasks: PublicTask[];
  items: DesktopItem[];
  completedActions: string[];
  timeline: TimelineEvent[];
};

export type GameAction =
  | { type: "phase_change"; phase: Phase }
  | { type: "window_action"; app: AppId | null }
  | { type: "task_complete"; taskId: string; actor: string }
  | { type: "click"; actionId: string; actor: string; label: string; good?: boolean }
  | { type: "grab"; itemId: string; actorId: string }
  | { type: "release"; itemId: string; actorId: string; x: number; y: number; status?: DesktopItem["status"] }
  | { type: "cursor_move"; actorId: string; x: number; y: number }
  | { type: "next_day" }
  | { type: "reset"; seed: number };

export const SECRET_MISSIONS = [
  { id: "fried-chicken", title: "炸雞內線", detail: "在老闆檢查前，偷偷完成 12 人份炸雞訂單。", target: "order-food", points: 350 },
  { id: "meme-mail", title: "迷因外交官", detail: "把「絕對不能寄.png」附到投資人郵件。", target: "send-meme", points: 400 },
  { id: "hide-report", title: "報表消失術", detail: "把 Q4_最終版.xlsx 藏進回收桶。", target: "trash-report", points: 420 },
  { id: "guardian", title: "Excel 守護者", detail: "確保 Q4 報表直到結算都沒有被刪除。", target: "protect-report", points: 320 },
  { id: "font-crime", title: "字體恐怖分子", detail: "把簡報標題換成公司最討厭的字體。", target: "comic-font", points: 280 },
  { id: "reply-all", title: "全部回覆教徒", detail: "對全公司寄出一封只有「收到」的郵件。", target: "reply-all", points: 300 },
  { id: "desktop-cleaner", title: "桌面潔癖", detail: "讓桌面上的檔案少於三個。", target: "clean-desktop", points: 300 },
  { id: "popup-farmer", title: "彈窗農夫", detail: "同時讓三個以上的警告視窗留在桌面。", target: "popup-party", points: 330 },
  { id: "late-submit", title: "壓線王", detail: "最後 10 秒才送出投資報告。", target: "late-submit", points: 500 },
  { id: "rename-boss", title: "勇者", detail: "把老闆的檔案重新命名成「禿頭最終版」。", target: "rename-boss", points: 450 },
  { id: "inbox-zero", title: "收件匣歸零", detail: "在結算前讀完所有未讀郵件。", target: "inbox-zero", points: 260 },
  { id: "presentation-hero", title: "簡報英雄", detail: "親手完成至少兩項公開工作。", target: "task-hero", points: 380 },
] as const;

const DAYS: Omit<PublicTask, "done">[][] = [
  [
    { id: "sort-files", title: "整理投資人資料夾", detail: "把三份正確檔案拖進 INVESTOR_FINAL。", points: 300 },
    { id: "fix-slide", title: "修好第 12 頁簡報", detail: "補上成長率數字，別動字體。", points: 350 },
    { id: "send-mail", title: "寄給投資人", detail: "附上簡報與 Q4 報表後寄出。", points: 450 },
  ],
  [
    { id: "clear-inbox", title: "清掉緊急郵件", detail: "處理三封紅色驚嘆號郵件。", points: 300 },
    { id: "recover-report", title: "找回 Q4 報表", detail: "確認報表仍在正確資料夾。", points: 350 },
    { id: "submit-report", title: "送出投資報告", detail: "按下最後的藍色送出按鈕。", points: 500 },
  ],
  [
    { id: "close-popups", title: "關閉所有可疑彈窗", detail: "老闆來之前，桌面不能有警告。", points: 300 },
    { id: "final-check", title: "完成最終檢查", detail: "檔名、附件、數字全部正確。", points: 450 },
    { id: "lock-screen", title: "鎖定公司電腦", detail: "完成後按下鎖定，假裝一切正常。", points: 550 },
  ],
];

const INITIAL_ITEMS: DesktopItem[] = [
  { id: "q4", label: "Q4_最終版.xlsx", icon: "▦", x: 5, y: 18, ownerId: null, status: "normal" },
  { id: "deck", label: "投資人簡報_FINAL.ppt", icon: "▤", x: 5, y: 36, ownerId: null, status: "normal" },
  { id: "meme", label: "絕對不能寄.png", icon: "◩", x: 5, y: 54, ownerId: null, status: "normal" },
  { id: "boss", label: "老闆自拍_勿開.jpg", icon: "▧", x: 5, y: 72, ownerId: null, status: "normal" },
];

export function createInitialState(seed = 2026): GameState {
  return {
    seed,
    phase: "lobby",
    day: 1,
    score: 0,
    chaos: 12,
    version: 0,
    activeApp: null,
    tasks: DAYS[0].map((task) => ({ ...task, done: false })),
    items: INITIAL_ITEMS.map((item) => ({ ...item })),
    completedActions: [],
    timeline: [],
  };
}

function event(state: GameState, actor: string, text: string, tone: TimelineEvent["tone"]): TimelineEvent {
  return { id: `${state.version + 1}-${actor}-${text}`, at: Date.now(), actor, text, tone };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  if (action.type === "reset") return createInitialState(action.seed);
  if (action.type === "cursor_move") return state;

  if (action.type === "phase_change") {
    return { ...state, phase: action.phase, version: state.version + 1 };
  }

  if (action.type === "window_action") {
    return { ...state, activeApp: action.app, version: state.version + 1 };
  }

  if (action.type === "grab") {
    const item = state.items.find((candidate) => candidate.id === action.itemId);
    if (!item || item.ownerId) return state;
    return {
      ...state,
      version: state.version + 1,
      items: state.items.map((candidate) => candidate.id === action.itemId ? { ...candidate, ownerId: action.actorId } : candidate),
    };
  }

  if (action.type === "release") {
    const item = state.items.find((candidate) => candidate.id === action.itemId);
    if (!item || item.ownerId !== action.actorId) return state;
    return {
      ...state,
      version: state.version + 1,
      items: state.items.map((candidate) => candidate.id === action.itemId ? {
        ...candidate,
        ownerId: null,
        x: Math.max(1, Math.min(92, action.x)),
        y: Math.max(4, Math.min(82, action.y)),
        status: action.status ?? candidate.status,
      } : candidate),
    };
  }

  if (action.type === "task_complete") {
    const target = state.tasks.find((task) => task.id === action.taskId);
    if (!target || target.done) return state;
    return {
      ...state,
      score: state.score + target.points,
      chaos: Math.max(0, state.chaos - 7),
      version: state.version + 1,
      tasks: state.tasks.map((task) => task.id === action.taskId ? { ...task, done: true } : task),
      timeline: [...state.timeline, event(state, action.actor, `完成「${target.title}」`, "good")].slice(-12),
    };
  }

  if (action.type === "click") {
    if (state.completedActions.includes(action.actionId)) return state;
    return {
      ...state,
      score: state.score + (action.good ? 120 : 0),
      chaos: Math.min(100, state.chaos + (action.good ? -3 : 14)),
      version: state.version + 1,
      completedActions: [...state.completedActions, action.actionId],
      timeline: [...state.timeline, event(state, action.actor, action.label, action.good ? "good" : "chaos")].slice(-12),
    };
  }

  if (action.type === "next_day") {
    if (state.day >= 3) return { ...state, phase: "results", activeApp: null, version: state.version + 1 };
    const nextDay = state.day + 1;
    return {
      ...state,
      day: nextDay,
      phase: "briefing",
      activeApp: null,
      tasks: DAYS[nextDay - 1].map((task) => ({ ...task, done: false })),
      version: state.version + 1,
    };
  }

  return state;
}

export function missionFor(seed: number, playerIndex = 0) {
  const index = Math.abs((seed * 9301 + playerIndex * 49297) % SECRET_MISSIONS.length);
  return SECRET_MISSIONS[index];
}

export function formatClock(totalSeconds: number) {
  const safe = Math.max(0, totalSeconds);
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

