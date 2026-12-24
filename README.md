# AI Usage Monitor

**One dashboard for your AI usage.** A local-first Chrome extension with English and Traditional Chinese support. Select the services you use, check remaining allowances and keep your data on your device.

## Interface preview

Screenshots from a browser smoke test with **fictional usage data and simulated extension permissions**, not live account data.

| Overview | Manage platforms |
| --- | --- |
| ![Overview](docs/preview-overview.png) | ![Manage](docs/preview-manage.png) |

## Supported services

| Service | How to read | Available information |
| --- | --- | --- |
| Claude | Optional access, read-only | Remaining session / weekly allowance; optional details if shown |
| Codex | Optional access, read-only | Remaining 5-hour / weekly allowance; optional reset availability |
| Cursor | Not yet supported | Personal-plan automatic reading has not been validated |
| Gemini | Optional access, read-only | Current and weekly usage percentages and reset text (observed personal free-plan layout) |
| GitHub Copilot | Optional access, read-only | Inline suggestions and included credits remaining (observed personal free-plan layout) |

Gemini and GitHub Copilot adapters use the public-facing usage-page structure observed on personal free-plan accounts on 2026-12-24; regression fixtures are synthetic, not copied account data. Other account plans/languages and the actual extension permission prompt are not yet verified. The dashboard does not combine unlike quotas, invent missing values, or predict allowance. Cursor is disabled until a compatible personal-plan page is verified. v1.3 removes manual entry; old manual snapshots and their history are discarded, not presented as automatically obtained data.

### Features

- A compact dashboard with consistent **remaining** percentages (Claude used → remaining; Codex directly remaining).
- Enable/disable and reorder platforms; optional site access for each automatic provider.
- English/Traditional Chinese interface with system-language detection, light/dark/system theme.
- Explicit cached, stale, unknown, permission, and read-error states; last-read time and original reset text.
- Configurable low-remaining warning in the dashboard, optional local history (up to 200 entries per platform, 30 days); clear on disable/revoke.
- No API keys, backend, automatic purchase, quota reset, or external telemetry.

## Install (Chrome, developer mode)

1. Download the repository ZIP, extract it, open `chrome://extensions`, enable Developer mode.
2. Choose Load unpacked and select the directory containing `manifest.json`. No npm install is required to use the extension.
3. Open the extension; Manage platforms, then choose Allow access separately for the services you want if you want automatic reads. Open the appropriate official usage page in one tab, then refresh.
   - [Claude](https://claude.ai/settings/usage)
   - [Codex](https://chatgpt.com/settings/usage?tab=overview)
   - [Gemini](https://gemini.google.com/usage)
   - [GitHub Copilot](https://github.com/settings/copilot/features)
4. Unknown fields remain blank. Cursor cannot be enabled yet.

The extension is not listed on the Chrome Web Store. v1.2 drops v1.1's background page observers and does not reuse old unchecked cache; open the popup to refresh enabled authorized services, or press Refresh. Multiple eligible usage tabs are refused rather than guessing which account is intended.

## 中文使用說明

本機優先的 AI 額度中心，支援繁體中文／英文、深淺色及平台選擇與排序。Claude、Codex、Gemini、GitHub Copilot 授權後，開啟官方使用量頁，即可由擴充功能唯讀更新。Gemini 與 Copilot 已核對個人免費方案實際頁面欄位，使用虛構資料測試；其他語系及方案仍待驗證。Cursor 尚無個人方案來源驗證，暫不開放。v1.3 移除手動輸入，舊手動資料與歷史不冒充自動讀取。缺資料顯示未知；低額度提醒在面板內顯示，不是持續背景通知。重設時間保留服務商原文，避免錯誤轉換時區。

在 GitHub 下載 ZIP 解壓，開啟 `chrome://extensions`、啟用開發人員模式、載入未封裝項目，選取含 manifest 的資料夾，不需安裝 npm 或輸入 API Key。管理頁可選擇平台、設定語言、外觀、低額度門檻、歷史紀錄。停用平台會清除該平台的用量與歷史並撤銷相應權限；關閉歷史會清除所有歷史。

## Privacy / 隱私

- Only `storage` and `scripting` are required. Claude, Codex, Gemini and GitHub origins are optional and individually requested. Chrome host permissions cover origins, but exact usage-page route checks run before and after injection. Gemini and Copilot readers inspect only the identified usage-list section; they do not read chats, repositories, or billing settings. The extension executes its read only on the specific supported usage route when the popup is opened/refreshed; for Claude settings overlay, only a visible dialog is read. It does not read other conversations, cookies, credentials or API tokens, and no full page text is returned from the content read.
- Only normalized fields, original reset text, timestamps, optional history and local UI preferences are stored in `chrome.storage.local`. No external analytics/server requests. The official page links open separately when selected.
- 本機快取非即時資料，超過 15 分鐘的自動讀取標示已過期；服務商改版、方案、語言差異可能造成解析失效；請以官方頁為準。
- Not affiliated with Anthropic, OpenAI, Cursor, Google or GitHub. Third-party pages can change; please report only sanitized fictional or redacted examples, never account data.

## Development

Node.js 22+:
```sh
npm ci
npm test
npm run lint
npx playwright install chromium --only-shell
npm run test:browser
```

Manifest V3, Vanilla JavaScript, CSS, `node:test`, ESLint. Provider registry & normalization in `lib/usage-core.js`, provider parsers in `lib/parse-*.js`, translation keys in `lib/i18n.js`. The browser tests exercise the real popup UI against mocked extension APIs and the real DOM-reader function using intercepted fictional HTML pages. The native-extension test runs in a separate blank Chromium profile and checks default no-host access and actual extension storage. A second test-only manifest pregrants only fixture origins to exercise real script injection into intercepted fictional pages. Run with `npx playwright install chromium` then `npm run test:extension`. Actual user-granted permission dialogs and authenticated provider page compatibility still require separate validation. Every new automatic adapter needs verified source scope, provider metric semantics, bilingual fixtures, optional scoped permissions and explicit unsupported-page handling.

## License

MIT — see [LICENSE](LICENSE).
