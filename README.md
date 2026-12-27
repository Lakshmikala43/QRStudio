# QR Studio — Advanced QR Code Generator & Customization Tool

**QR Studio** is a complete **Chrome Manifest V3 Extension** for creating, customizing, verifying, scanning, managing, and bulk-exporting QR codes **100% locally** inside your browser — with **zero external APIs, trackers, or API keys**.

Designed with a refined **violet, mint, cream, and charcoal** studio aesthetic.

---

## Features

### 1. Extension Popup (`popup.html`)
- Instant QR code generation for the **current webpage URL**
- Quick **plain text** QR generator
- Local **QR image scanner/decoder** (drag-and-drop or upload)
- **Recent QR codes** list powered by `chrome.storage.local`
- One-click **Copy Image**, **PNG/SVG Download**, **Save to Gallery**, and **Open Studio Dashboard**

### 2. Full-Page QR Studio (`dashboard.html`)
- **8 Payload Types**: Website URL, Plain Text, Email (`mailto:`), Phone (`tel:`), SMS (`SMSTO:`), Wi-Fi (`WIFI:`), Contact (`vCard 3.0`), and Calendar Event (`iCalendar VEVENT`)
- **Rich Customization**:
  - Foreground, background, and independent eye frame/pupil colors
  - Foreground **linear gradient** with angle control
  - **6 pattern styles**: Square, Rounded, Dots, Classy, Soft, Diamond
  - **5 eye outer shapes** & **5 eye pupil shapes**
  - **Error correction levels**: L (7%), M (15%), Q (25%), H (30%)
  - Custom **quiet zone margin** (0–10 modules) and **export resolution** (256px–4096px)
  - **Center logo upload** (PNG/SVG/JPG/WebP, shape mask, size, cutout padding, auto-EC safety bump)
  - **5 built-in Studio presets**
- **Exports**: **PNG**, **SVG**, and styled **PDF** print sheet, with **transparent background** support for PNG & SVG
- **Live Scannability Analyzer & Real Verification**:
  - Contrast ratio check, inverted-color advisory, quiet zone check, logo-vs-EC coverage warning, density & resolution checks
  - One-click **Verify Scan** runs the local `jsQR` decoder on the rendered QR image to prove exact payload roundtrip fidelity

### 3. QR Gallery & Management (IndexedDB)
- Save, rename, edit in Studio, organize into color-coded **folders**, add **tags**, mark **favorites**, **search**, **filter** (folder/type/tag/favorites), **sort**, **duplicate**, and **delete**
- Switch between **Grid** and **List** views
- Full **JSON Backup Export / Import** in Settings

### 4. Bulk CSV Generator
- Upload or paste a CSV file (includes downloadable **Sample CSV** & **Load Demo Data** button)
- Validates every row and highlights **invalid records** with exact error reasons (bad URL, unsupported type, missing Wi-Fi password, invalid hex color)
- Applies your active Studio style with optional per-row `fgColor` / `bgColor` overrides
- Downloads a **ZIP collection** (`PNG`, `SVG`, or `Both`) with an `index.csv` summary manifest
- One-click **Save Valid to Gallery**

### 5. Local QR Scanner & Validator
- Upload or drag-and-drop PNG/JPG/WebP/SVG/GIF images — or press `Ctrl+V` to paste a screenshot
- Multi-pass local `jsQR` decoder (standard, quiet-zone padded, rescaled, and contrast-boosted passes)
- Auto-detects payload type and extracts structured fields (Wi-Fi, vCard, Email, Phone, SMS, Event, URL, Text)
- Warns about unencrypted `http://` links or unsafe URI schemes (`javascript:`, `data:`)
- Recreate/customize decoded QRs in Studio or save them to your Gallery

### 6. Browser Integration (Manifest V3 Service Worker)
- Right-click any **link** → *Generate QR for this link*
- Right-click any **page** → *Generate QR for this page*
- Right-click **selected text** → *Generate QR for "%s"*
- Minimal permissions: `activeTab`, `contextMenus`, `storage`, `downloads`

---

## Install in Chrome (Developer Mode)

### Option A: Load from `dist/` folder
1. Build the extension:
   ```bash
   npm install
   npm run build
   ```
2. Open Chrome and navigate to `chrome://extensions`
3. Toggle **Developer mode** ON (top right)
4. Click **Load unpacked** and select the `dist/` folder

### Option B: Load from the packaged ZIP
Extract `qr-studio-extension-v1.0.0.zip` into a folder, then load that extracted folder via **Load unpacked** at `chrome://extensions`.

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run typecheck` | Type-check TypeScript (`tsc --noEmit`) |
| `npm run build` | Type-check + build popup, dashboard (`vite.config.ts`), and service worker (`vite.config.bg.ts`) into `dist/` |
| `npm test` | Run Vitest automated tests (payload builders, real `jsQR` encode/decode roundtrip, scannability analyzer, CSV/ZIP bulk export) |
| `npm run icons` | Regenerate `public/icons/icon-{16,32,48,128}.png` locally |
| `npm run package` | Package `dist/` into `qr-studio-extension-v1.0.0.zip` |

> **Windows PowerShell note**: If script execution policy blocks `npm`, use `npm.cmd` (e.g., `npm.cmd run build`).

---

## Project Structure

```
QRStudio/
├── public/
│   ├── manifest.json           # Chrome Manifest V3 configuration
│   └── icons/                  # 16, 32, 48, 128px PNG icons
├── scripts/
│   ├── generate-icons.mjs      # Pure-Node supersampled PNG icon generator
│   └── package-zip.mjs         # Creates installable extension ZIP
├── src/
│   ├── background/
│   │   └── service-worker.ts   # MV3 context menus & dashboard handoff
│   ├── components/             # BrandMark, QRPreview, PayloadForm, StyleCustomizer, ScannabilityCard, ToastHost
│   ├── dashboard/
│   │   ├── DashboardApp.tsx    # Full-page studio workspace
│   │   └── views/              # GalleryView, BulkView, ScannerView, SettingsView
│   ├── lib/
│   │   ├── payloads.ts         # 8 payload builders, validators & auto-parser
│   │   ├── qrRenderer.ts       # Custom SVG/Canvas renderer built on qrcode matrix
│   │   ├── contrast.ts         # Contrast math & scannability warnings
│   │   ├── scanner.ts          # Multi-pass local jsQR decoder & verifier
│   │   ├── exporter.ts         # PNG, SVG, PDF & Clipboard exporters
│   │   ├── bulkCsv.ts          # PapaParse CSV validator & JSZip archiver
│   │   ├── db.ts               # IndexedDB persistence (qrcodes & folders)
│   │   └── chromeStorage.ts    # chrome.storage.local wrapper w/ fallback
│   ├── popup/
│   │   └── PopupApp.tsx        # Compact 392px extension popup
│   ├── styles/theme.css        # Violet, mint, cream & charcoal design system
│   └── types/qr.ts             # Shared TypeScript types & presets
├── tests/                      # Vitest test suites
├── popup.html
├── dashboard.html
├── vite.config.ts
├── vite.config.bg.ts
└── vitest.config.ts
```

---

## Privacy & Permissions

QR Studio uses only the minimum permissions required:
- **`activeTab`**: Read the current tab's URL/title only when you open the popup or invoke the context menu.
- **`contextMenus`**: Add right-click QR generation actions for links, pages, and selected text.
- **`storage`**: Persist recent QR history, studio settings, and pending context-menu handoffs locally.
- **`downloads`**: Save generated PNG, SVG, PDF, CSV, JSON backup, and ZIP files cleanly.

No external servers, no remote scripts, strict MV3 CSP (`script-src 'self'; object-src 'self';`).
