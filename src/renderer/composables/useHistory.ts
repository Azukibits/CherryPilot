import { companionState, type HistoryEntry } from '@/renderer/composables/companionState';
import { formatText, UI_TEXT, textFor } from '@/renderer/composables/companionText';
import { HISTORY_KEY } from '@/renderer/entity';

// 按当前语言格式化历史记录时间。
export function formatTime(value?: string) {
  if (!value) {
    return '--';
  }

  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '--';

  return new Intl.DateTimeFormat(UI_TEXT[companionState.guideLanguage].lang, {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}

// 从 localStorage 读取历史记录，最多保留最近 50 条。
export function loadHistory() {
  try {
    const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    companionState.history = Array.isArray(parsed) ? parsed.filter((entry) => entry && typeof entry.id === 'string').slice(0, 50) : [];
  } catch {
    companionState.history = [];
  }
}

// 将历史记录写回 localStorage，避免列表无限增长。
export function saveHistory() {
  const entries = companionState.history.slice(0, 50);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(entries));
  } catch (error) {
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      // Keep full images in this session; persist text when image data exceeds quota.
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(entries, (key, value) =>
          key === 'imageUrl' ? undefined : value
        ));
        return;
      } catch {
        // The current session still has the answer if even text cannot be saved.
      }
    }
    console.warn('CherryPilot could not persist conversation history.');
  }
}

// 清空历史记录并同步持久化状态。
export function clearHistory() {
  companionState.history = [];
  saveHistory();
}

// 新增一条问答历史，自动补齐 id 和提问时间。
export function addHistory(entry: Omit<HistoryEntry, 'id' | 'askedAt'>) {
  companionState.history.unshift({
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    askedAt: new Date().toISOString(),
    ...entry
  });
  companionState.history = companionState.history.slice(0, 50);
  saveHistory();
}

// 生成历史记录详情里可复制/查看的回答文本。
export function getHistoryAnswerText(item: HistoryEntry) {
  return [
    item.question || textFor(companionState.guideLanguage, 'historyQuestion'),
    '',
    item.answer || ''
  ].join('\n');
}

// 生成历史记录卡片上的模型、截图和附件摘要。
export function historyMetaText(item: HistoryEntry) {
  const chips: string[] = [];

  if (item.hasImage) {
    chips.push(textFor(companionState.guideLanguage, 'screenshotChip'));
  }

  if (item.attachmentCount) {
    chips.push(formatText(companionState.guideLanguage, 'fileCount', { count: item.attachmentCount }));
  }

  if (item.model) {
    chips.push(item.model);
  }

  return chips.join(' · ') || textFor(companionState.guideLanguage, 'textOnly');
}
