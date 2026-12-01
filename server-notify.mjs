import { KV_KEYS, storeGet, storeSet } from './server-store.mjs';

const DEFAULT_SETTINGS = {
  enabled: false,
  webhookUrl: '',
  telegramBotToken: '',
  telegramChatId: '',
  notifyOnOrder: true,
  notifyOnLead: true,
  notifyOnFeedback: true,
};

function isPrivateOrLocalHostname(hostname) {
  const host = String(hostname || '').toLowerCase();
  if (!host) return true;
  if (host === 'localhost' || host === '::1' || host === '[::1]') return true;
  if (host.startsWith('127.') || host.startsWith('10.') || host.startsWith('192.168.')) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return true;
  if (host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (host === '169.254.169.254') return true;
  return false;
}

export function validateWebhookUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { valid: true, url: '' };
  try {
    const parsed = new URL(trimmed);
    const isProd = process.env.NODE_ENV === 'production';
    if (isProd && parsed.protocol !== 'https:') {
      return { valid: false, error: 'Webhook URL trên môi trường Production bắt buộc dùng HTTPS.' };
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, error: 'Webhook URL phải bắt đầu bằng https:// hoặc http://.' };
    }
    if (isProd && isPrivateOrLocalHostname(parsed.hostname)) {
      return { valid: false, error: 'Không thể trỏ Webhook về địa chỉ mạng nội bộ/localhost.' };
    }
    return { valid: true, url: parsed.toString() };
  } catch {
    return { valid: false, error: 'Webhook URL không đúng định dạng.' };
  }
}

export function maskSecretToken(token) {
  const str = String(token || '').trim();
  if (!str) return '';
  if (str.length <= 8) return '****';
  return `***${str.slice(-4)}`;
}

export async function getRawNotificationSettings(rootDir = process.cwd()) {
  const stored = (await storeGet(KV_KEYS.NOTIFICATIONS, null, rootDir)) || {};
  const envWebhook = String(process.env.ORDER_WEBHOOK_URL || '').trim();
  const envBot = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const envChat = String(process.env.TELEGRAM_CHAT_ID || '').trim();

  return {
    enabled: Boolean(stored.enabled ?? (envWebhook || (envBot && envChat))),
    webhookUrl: String(stored.webhookUrl ?? envWebhook ?? '').trim(),
    telegramBotToken: String(stored.telegramBotToken ?? envBot ?? '').trim(),
    telegramChatId: String(stored.telegramChatId ?? envChat ?? '').trim(),
    notifyOnOrder: stored.notifyOnOrder !== false,
    notifyOnLead: stored.notifyOnLead !== false,
    notifyOnFeedback: stored.notifyOnFeedback !== false,
    envManaged: {
      webhook: Boolean(envWebhook && !stored.webhookUrl),
      telegram: Boolean(envBot && envChat && !stored.telegramBotToken),
    },
  };
}

export async function getPublicNotificationSettings(rootDir = process.cwd()) {
  const raw = await getRawNotificationSettings(rootDir);
  return {
    enabled: raw.enabled,
    webhookUrl: raw.webhookUrl,
    telegramBotTokenMasked: maskSecretToken(raw.telegramBotToken),
    hasTelegramBotToken: Boolean(raw.telegramBotToken),
    telegramChatId: raw.telegramChatId,
    notifyOnOrder: raw.notifyOnOrder,
    notifyOnLead: raw.notifyOnLead,
    notifyOnFeedback: raw.notifyOnFeedback,
    envManaged: raw.envManaged,
  };
}

export async function saveNotificationSettings(patch, rootDir = process.cwd()) {
  const current = await getRawNotificationSettings(rootDir);
  const webhookCheck = validateWebhookUrl(
    patch?.webhookUrl !== undefined ? patch.webhookUrl : current.webhookUrl
  );
  if (!webhookCheck.valid) {
    return { ok: false, error: webhookCheck.error };
  }

  let nextToken = current.telegramBotToken;
  if (typeof patch?.telegramBotToken === 'string') {
    const incoming = patch.telegramBotToken.trim();
    if (!incoming) {
      nextToken = '';
    } else if (!incoming.startsWith('***') && incoming !== '****') {
      nextToken = incoming.slice(0, 180);
    }
  }

  const next = {
    ...DEFAULT_SETTINGS,
    enabled: Boolean(patch?.enabled ?? current.enabled),
    webhookUrl: webhookCheck.url.slice(0, 400),
    telegramBotToken: nextToken,
    telegramChatId: String(
      patch?.telegramChatId !== undefined ? patch.telegramChatId : current.telegramChatId
    )
      .trim()
      .slice(0, 80),
    notifyOnOrder: patch?.notifyOnOrder !== undefined ? Boolean(patch.notifyOnOrder) : current.notifyOnOrder,
    notifyOnLead: patch?.notifyOnLead !== undefined ? Boolean(patch.notifyOnLead) : current.notifyOnLead,
    notifyOnFeedback:
      patch?.notifyOnFeedback !== undefined ? Boolean(patch.notifyOnFeedback) : current.notifyOnFeedback,
    updatedAt: new Date().toISOString(),
  };

  await storeSet(KV_KEYS.NOTIFICATIONS, next, rootDir);
  return { ok: true, settings: await getPublicNotificationSettings(rootDir) };
}

function formatNotificationText(eventType, payload) {
  const slug = payload?.clientSlug || payload?.slug || 'du-an-mau';
  if (eventType === 'test') {
    return `✅ [SpecPage Studio] Kiểm tra kết nối thông báo thành công lúc ${new Date().toLocaleString('vi-VN')}.`;
  }
  if (eventType === 'order') {
    const tableInfo = [
      payload?.branch ? `Chi nhánh: ${payload.branch}` : '',
      payload?.table ? `Bàn: ${payload.table}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    return [
      `🛒 ĐƠN HÀNG MỚI (${slug})`,
      `• Món / SP: ${payload?.productName || 'Sản phẩm'} × ${payload?.quantity || 1}`,
      `• Tạm tính: ${payload?.totalDisplay || payload?.unitPrice || 'Liên hệ'}`,
      `• Khách hàng: ${payload?.customerName || 'Ẩn danh'} — SĐT: ${payload?.phone || '—'}`,
      tableInfo ? `• Vị trí: ${tableInfo}` : '',
      payload?.note ? `• Ghi chú: ${payload.note}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }
  if (eventType === 'lead') {
    return [
      `📩 KHÁCH ĐỂ LẠI THÔNG TIN (${slug})`,
      `• Họ tên: ${payload?.name || 'Khách hàng'}`,
      `• SĐT: ${payload?.phone || '—'} · Email: ${payload?.email || '—'}`,
      payload?.message ? `• Nội dung: ${payload.message}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }
  return [
    `💬 PHẢN HỒI DUYỆT MẪU (${slug})`,
    `• Loại: ${payload?.type === 'approved' ? 'Đã duyệt' : payload?.type === 'rejected' ? 'Yêu cầu chỉnh sửa' : 'Góp ý'}`,
    `• Khách: ${payload?.author || 'Khách hàng'} · Khối: ${payload?.sectionLabel || 'Tổng thể'}`,
    payload?.comment ? `• Nội dung: ${payload.comment}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export async function dispatchNotification(eventType, payload, rootDir = process.cwd(), options = {}) {
  const settings = await getRawNotificationSettings(rootDir);
  const forceTest = options.force === true || eventType === 'test';
  if (!forceTest && !settings.enabled) {
    return { delivered: false, skipped: true, reason: 'disabled' };
  }
  if (!forceTest) {
    if (eventType === 'order' && !settings.notifyOnOrder) return { delivered: false, skipped: true };
    if (eventType === 'lead' && !settings.notifyOnLead) return { delivered: false, skipped: true };
    if (eventType === 'feedback' && !settings.notifyOnFeedback) return { delivered: false, skipped: true };
  }

  const text = formatNotificationText(eventType, payload);
  const deliveries = [];
  const errors = [];

  if (settings.webhookUrl) {
    const check = validateWebhookUrl(settings.webhookUrl);
    if (check.valid && check.url) {
      try {
        const res = await fetch(check.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            source: 'specpage-studio',
            event: eventType,
            timestamp: new Date().toISOString(),
            text,
            content: text,
            payload,
          }),
          signal: AbortSignal.timeout(6000),
        });
        if (res.ok) deliveries.push('webhook');
        else errors.push(`Webhook HTTP ${res.status}`);
      } catch (err) {
        errors.push(`Webhook error: ${err instanceof Error ? err.message : 'failed'}`);
      }
    } else if (!check.valid) {
      errors.push(check.error || 'Invalid webhook URL');
    }
  }

  if (settings.telegramBotToken && settings.telegramChatId) {
    try {
      const tgUrl = `https://api.telegram.org/bot${encodeURIComponent(settings.telegramBotToken)}/sendMessage`;
      const res = await fetch(tgUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: settings.telegramChatId,
          text,
          disable_web_page_preview: true,
        }),
        signal: AbortSignal.timeout(6000),
      });
      if (res.ok) deliveries.push('telegram');
      else errors.push(`Telegram HTTP ${res.status}`);
    } catch (err) {
      errors.push(`Telegram error: ${err instanceof Error ? err.message : 'failed'}`);
    }
  }

  return {
    delivered: deliveries.length > 0,
    channels: deliveries,
    errors,
  };
}
