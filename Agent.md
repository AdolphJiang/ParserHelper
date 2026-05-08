# 專案概述
這是一個WEB小工具頁面，使用 HTML5 + TypeScript。

## 技術棧使用
- TypeScript: 5.3.3（strict mode 必須開啟）

## 禁止使用的套件
- `request`（改用 `node-fetch` 或 `axios`）
- `moment`（改用 `date-fns`）

## 專案結構
- `/src/routes` - API 路由定義
- `/src/controllers` - 業務邏輯
- `/src/models` - Prisma schema
- `/src/middleware` - 中介軟體（驗證、錯誤處理）
- `/src/utils` - 工具函數

# 程式碼風格

## 命名慣例
- 檔案名稱：kebab-case（例：user-controller.ts）
- 類別名稱：PascalCase（例：UserController）
- 函數名稱：camelCase（例：getUserById）
- 常數：UPPER_SNAKE_CASE（例：MAX_RETRY_COUNT）

## TypeScript 要求
- 禁止使用 `any`，必須明確定義型別
- 優先使用 interface 而非 type
- 所有公開函數都要有 JSDoc 註解
- 使用 async/await，避免 .then() 鏈

## 錯誤處理
- 使用自訂錯誤類別（繼承 Error）
- 所有 async 函數都要 try-catch
- 錯誤訊息必須包含上下文資訊

# 安全規範

## 絕對禁止
- 在程式碼中寫死 API key、密碼、token
- 使用 `eval()` 執行動態程式碼
- 直接串接 SQL 查詢（SQL Injection 風險）
- 未驗證的使用者輸入直接使用

## 必須遵守
- 所有敏感資訊從環境變數讀取（.env）
- 使用 ORM（Prisma）的參數化查詢
- 所有使用者輸入都要驗證（使用 Zod schema）
- API 路由必須有權限驗證中介軟體
- 遵守物件導向開發規範
- 程式碼超過100行的功能個別獨立模組化

# 測試規範

## 測試涵蓋要求
- TDD 方式開發
- 所有新功能都要有對應測試
- API 路由要有整合測試
- 工具函數要有單元測試
- 最低測試覆蓋率：70%
- 所有測試應該包含準確的效能測試

## 測試框架
- Jest 29.x
- Supertest（API 測試）
- 測試檔案命名：`*.test.ts`

## 測試原則
- 每個測試只驗證一件事
- 使用描述性的測試名稱
- 測試要能獨立執行

# 特殊規則

## Git Commit 規範
遵循 Conventional Commits：
- `feat:` 新功能
- `fix:` 修復 bug
- `refactor:` 重構
- `test:` 測試相關
- `docs:` 文件更新

## 效能要求
- 資料庫查詢必須有適當索引
- API 回應時間不得超過 500ms
- 圖片上傳必須壓縮（使用 sharp）

## 當遇到不確定的情況
如果你不確定該怎麼做，請：
1. 先暫停，不要猜測
2. 詢問使用者
3. 參考專案中已有的類似實作