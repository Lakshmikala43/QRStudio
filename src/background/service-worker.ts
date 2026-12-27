import type { PendingAction } from '../types/qr';

const MENU_IDS = {
  LINK: 'qr-studio-link',
  PAGE: 'qr-studio-page',
  SELECTION: 'qr-studio-selection',
} as const;

const PENDING_KEY = 'qr_studio_pending';

function createContextMenus(): void {
  if (!chrome.contextMenus) return;
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_IDS.LINK,
      title: 'Generate QR for this link',
      contexts: ['link'],
    });
    chrome.contextMenus.create({
      id: MENU_IDS.PAGE,
      title: 'Generate QR for this page',
      contexts: ['page'],
    });
    chrome.contextMenus.create({
      id: MENU_IDS.SELECTION,
      title: 'Generate QR for "%s"',
      contexts: ['selection'],
    });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  createContextMenus();
});

chrome.runtime.onStartup.addListener(() => {
  createContextMenus();
});

async function openDashboardWithAction(action: PendingAction): Promise<void> {
  await chrome.storage.local.set({ [PENDING_KEY]: action });

  const dashboardUrl = chrome.runtime.getURL('dashboard.html');
  const tabs = await chrome.tabs.query({ url: `${dashboardUrl}*` });

  if (tabs.length > 0 && tabs[0].id !== undefined) {
    const tab = tabs[0];
    await chrome.tabs.update(tab.id!, { active: true });
    if (tab.windowId !== undefined) {
      await chrome.windows.update(tab.windowId, { focused: true });
    }
    try {
      await chrome.runtime.sendMessage({ type: 'QR_STUDIO_PENDING_ACTION', action });
    } catch {
      // Dashboard may still be loading; it reads pending action from storage on mount.
    }
    return;
  }

  await chrome.tabs.create({ url: `${dashboardUrl}?source=context` });
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  try {
    if (info.menuItemId === MENU_IDS.LINK && info.linkUrl) {
      await openDashboardWithAction({
        type: 'generate',
        payloadType: 'url',
        content: info.linkUrl,
        name: info.selectionText?.trim() || undefined,
        source: 'context-menu',
        timestamp: Date.now(),
      });
      return;
    }

    if (info.menuItemId === MENU_IDS.SELECTION && info.selectionText) {
      const text = info.selectionText.trim();
      const isUrl = /^https?:\/\/\S+$/i.test(text);
      await openDashboardWithAction({
        type: 'generate',
        payloadType: isUrl ? 'url' : 'text',
        content: text,
        name: isUrl ? undefined : text.slice(0, 32),
        source: 'context-menu',
        timestamp: Date.now(),
      });
      return;
    }

    if (info.menuItemId === MENU_IDS.PAGE) {
      const pageUrl = info.pageUrl || tab?.url;
      if (pageUrl) {
        await openDashboardWithAction({
          type: 'generate',
          payloadType: 'url',
          content: pageUrl,
          name: tab?.title?.slice(0, 48) || undefined,
          source: 'context-menu',
          timestamp: Date.now(),
        });
      }
    }
  } catch (err) {
    console.error('[QR Studio] Context menu error:', err);
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'QR_STUDIO_PING') {
    sendResponse({ ok: true, version: chrome.runtime.getManifest().version });
  }
  return false;
});
