# ONE MOUSE INC.／全公司只有一支滑鼠

2–6 人共享桌面瀏覽器派對遊戲。玩家合作完成投資人簡報，同時各自執行不能被發現的秘密任務。

## 本機執行

```bash
npm install
npm run dev
```

未設定 Supabase 時會自動使用展示模式；同一台電腦開啟多個分頁並輸入相同房間碼，即可測試 BroadcastChannel 游標同步。

## Supabase 多人連線

1. 建立 Supabase 專案並啟用 Anonymous Sign-Ins。
2. 執行 `supabase/migrations` 中的遷移。
3. 將 `.env.example` 複製為 `.env.local`，填入 Project URL 與 Publishable Key。
4. 正式公開前在 Supabase Auth 啟用 Turnstile，並安排清除超過 30 天的匿名使用者。

公開金鑰可出現在前端；請勿把 Secret Key 或舊版 `service_role` 金鑰放入 `NEXT_PUBLIC_` 變數。

## 驗證

```bash
npm test
npm run lint
npx tsc --noEmit
```
