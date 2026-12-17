# Supabase 雲端同步啟用指南（約 3 分鐘完成）

《星籍 Astral Archive》採純靜態前端（GitHub Pages）搭配 **Supabase（Email Auth + PostgreSQL + Row Level Security）** 實現跨裝置雲端同步與嚴格帳號隱私隔離。

> **安全提醒**：前端僅使用公開的 `Project URL` 與 `Publishable / anon public key`，**切勿將 `service_role` 管理金鑰填入前端或 GitHub**。所有帳號權限隔離均由 PostgreSQL RLS 在資料庫層強制執行。

## 步驟一：建立免費 Supabase 專案
1. 前往 [https://supabase.com](https://supabase.com) 登入並建立新專案（例如 `astral-archive`）。
2. 在左側選單打開 **SQL Editor** → **New query**。
3. 完整貼上本專案 [schema.sql](./schema.sql) 內容並點擊 **Run**，建立 7 張資料表與 RLS 隔離政策。

## 步驟二：設定 Email 驗證回調網址
1. 進入 **Authentication → URL Configuration**。
2. **Site URL** 設為：`https://xsirallenx.github.io/astral-archive/`
3. **Redirect URLs** 加入：
   - `https://xsirallenx.github.io/astral-archive/`
   - `http://localhost:5173/`（本機開發用）
4. 確認 **Authentication → Providers → Email** 已啟用（預設即啟用密碼登入與 Magic Link 驗證信）。

## 步驟三：將公開連線參數加入 GitHub Actions（全自動部署）
1. 在 Supabase **Project Settings → API** 複製：
   - `Project URL`（例：`https://xxxxx.supabase.co`）
   - `anon public` / `Publishable` 金鑰
2. 回到 GitHub 儲存庫 **Settings → Secrets and variables → Actions → Variables**，新增兩個變數：
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. 重新執行一次 GitHub Actions（或下次推送程式碼），公開網站即自動啟用雲端帳號登入與跨裝置同步！

> 你也可以在不重新部署的情況下，直接在網站內的「雲端帳號 → 連線自訂 Supabase 專案」貼上公開 URL 與 anon key 立即測試。
