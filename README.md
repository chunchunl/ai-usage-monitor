# AI Usage Monitor｜Claude / Codex 用量監控

A local-first Chrome extension for checking Claude and Codex usage limits in one popup.

把 Claude 與 Codex 的用量、重設時間集中在一個小視窗，不必在不同服務間反覆切換。

## 功能 Features

- Claude：目前工作階段與每週已使用比例、重設時間；頁面提供時顯示額外額度。
- Codex：5 小時與每週剩餘比例、重設時間。
- 讀取已登入服務的用量畫面；顯示上次同步時間，讀取失敗時提示使用者。
- 本機快取、無自建伺服器、無 API Key；不會自動購買或重設額度。

## 安裝 Installation（Chrome，開發者模式）

1. 在 GitHub 點 Code → Download ZIP，解壓縮。
2. 開啟 `chrome://extensions`，啟用「開發人員模式」。
3. 選擇「載入未封裝項目」，選取含 `manifest.json` 的資料夾。
4. 登入您自己的 Claude／ChatGPT 帳號，開啟用量設定頁：
   - [Claude usage](https://claude.ai/settings/usage)
   - [Codex usage](https://chatgpt.com/settings/usage?tab=overview)
5. 點選擴充功能圖示，切換服務並按更新。沒有資料時，請先開啟對應用量頁。

不需 npm 或 API Key 即可安裝。這是未上 Chrome 線上應用程式商店的原始碼版本。

## 隱私與限制 Privacy & limitations

- 擴充功能向 Chrome 要求 `storage` 與兩個服務網域的存取權，為支援站內單頁應用程式導航，內容腳本在對應網域載入；實際讀取頁面文字前，會檢查是否為支援的用量設定頁。
- 僅儲存解析後的用量欄位、重設文字、方案名稱（若頁面有提供）及同步時間至 `chrome.storage.local`；不儲存對話全文、不傳送資料至任何外部伺服器。
- 本機快取不是即時資料。服務商更改頁面、語言、方案或額度定義時，解析可能失效；請以服務商官方用量頁為準。
- 這不是 Anthropic 或 OpenAI 的官方工具，不代表服務商保證的 API 或計費資訊。
- 移除擴充功能可清除該安裝的本機資料；請勿分享含自己帳號用量的截圖。

## 開發與貢獻 Development

Node.js 22+：
```sh
npm ci
npm test
npm run lint
```

Manifest V3、Vanilla JavaScript、CSS、Node.js `node:test`、ESLint。解析器獨立於顯示介面，測試使用虛構資料。歡迎以去識別化的欄位格式提出 Issue／PR（不要貼帳號、用量、個人資訊或真實登入畫面）。

## License

MIT — see [LICENSE](LICENSE).

