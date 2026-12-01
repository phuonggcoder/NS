import { useEffect, useState, type FormEvent } from 'react';
import { Bell, Download, Send, Trash2, X } from 'lucide-react';
import type { ContactLead, CustomerOrder, OrderStatus } from '../types/spec';

interface OrdersDrawerProps {
  open: boolean;
  orders: CustomerOrder[];
  leads: ContactLead[];
  activeProjectSlug?: string;
  onClose: () => void;
  onOrdersUpdated?: (orders: CustomerOrder[], leads: ContactLead[]) => void;
  onClearAll: () => void;
}

interface NotificationSettings {
  enabled: boolean;
  webhookUrl: string;
  telegramBotTokenMasked?: string;
  hasTelegramBotToken?: boolean;
  telegramChatId: string;
  notifyOnOrder: boolean;
  notifyOnLead: boolean;
  notifyOnFeedback: boolean;
}

const STATUS_META: Record<OrderStatus, { label: string; className: string }> = {
  new: { label: 'Mới', className: 'st-status-pill st-status-new' },
  processing: { label: 'Đang xử lý', className: 'st-status-pill st-status-processing' },
  completed: { label: 'Hoàn tất', className: 'st-status-pill st-status-completed' },
  cancelled: { label: 'Đã hủy', className: 'st-status-pill st-status-cancelled' },
};

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('vi-VN');
  } catch {
    return iso;
  }
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  return `"${str.replace(/"/g, '""')}"`;
}

export function OrdersDrawer({
  open,
  orders,
  leads,
  activeProjectSlug,
  onClose,
  onOrdersUpdated,
  onClearAll,
}: OrdersDrawerProps) {
  const [tab, setTab] = useState<'inbox' | 'notifications'>('inbox');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'current'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Notification settings state
  const [notif, setNotif] = useState<NotificationSettings>({
    enabled: false,
    webhookUrl: '',
    telegramChatId: '',
    notifyOnOrder: true,
    notifyOnLead: true,
    notifyOnFeedback: true,
  });
  const [telegramTokenInput, setTelegramTokenInput] = useState('');
  const [notifStatus, setNotifStatus] = useState<string | null>(null);
  const [savingNotif, setSavingNotif] = useState(false);

  useEffect(() => {
    if (!open || tab !== 'notifications') return;
    let cancelled = false;
    fetch('/api/settings/notifications', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.ok && data.settings) {
          setNotif(data.settings);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, tab]);

  if (!open) return null;

  const filterItem = (item: { clientSlug?: string; status?: OrderStatus }) => {
    if (scopeFilter === 'current' && activeProjectSlug && item.clientSlug !== activeProjectSlug) {
      return false;
    }
    const itemStatus = item.status || 'new';
    if (statusFilter !== 'all' && itemStatus !== statusFilter) {
      return false;
    }
    return true;
  };

  const visibleOrders = orders.filter(filterItem);
  const visibleLeads = leads.filter(filterItem);

  const handleUpdateOrderOrLead = async (
    id: string,
    payload: { action?: 'status' | 'delete'; status?: OrderStatus }
  ) => {
    setBusyId(id);
    try {
      const res = await fetch('/api/orders', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...payload }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          orders?: CustomerOrder[];
          leads?: ContactLead[];
        };
        if (data.ok && Array.isArray(data.orders) && Array.isArray(data.leads)) {
          onOrdersUpdated?.(data.orders, data.leads);
        }
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Loại',
      'Mã',
      'Thời gian',
      'Dự án',
      'Trạng thái',
      'Khách hàng',
      'SĐT',
      'Email',
      'Sản phẩm / Nội dung',
      'SL',
      'Tổng tiền',
      'Chi nhánh / Bàn',
      'Ghi chú',
    ];
    const rows = [
      ...visibleOrders.map((o) => [
        'Đơn hàng',
        o.id,
        o.createdAt,
        o.clientSlug || '',
        STATUS_META[o.status || 'new'].label,
        o.customerName,
        o.phone,
        o.email,
        o.productName,
        o.quantity,
        o.totalDisplay,
        [o.branch, o.table].filter(Boolean).join(' / '),
        o.note,
      ]),
      ...visibleLeads.map((l) => [
        'Tư vấn',
        l.id,
        l.createdAt,
        l.clientSlug || '',
        STATUS_META[l.status || 'new'].label,
        l.name,
        l.phone,
        l.email,
        l.message,
        '',
        '',
        '',
        '',
      ]),
    ];

    const csvContent =
      '\uFEFF' +
      [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `specpage-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSaveNotif = async (e: FormEvent) => {
    e.preventDefault();
    setSavingNotif(true);
    setNotifStatus(null);
    try {
      const res = await fetch('/api/settings/notifications', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...notif,
          ...(telegramTokenInput.trim() ? { telegramBotToken: telegramTokenInput.trim() } : {}),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        settings?: NotificationSettings;
        error?: string;
      };
      if (res.ok && data.ok && data.settings) {
        setNotif(data.settings);
        setTelegramTokenInput('');
        setNotifStatus('Đã lưu cấu hình thông báo thành công!');
      } else {
        setNotifStatus(data.error || 'Không thể lưu cấu hình.');
      }
    } finally {
      setSavingNotif(false);
    }
  };

  const handleTestNotif = async () => {
    setSavingNotif(true);
    setNotifStatus(null);
    try {
      const res = await fetch('/api/settings/notifications/test', {
        method: 'POST',
        credentials: 'same-origin',
      });
      const data = (await res.json()) as {
        ok?: boolean;
        channels?: string[];
        errors?: string[];
      };
      if (data.ok) {
        setNotifStatus(`Đã gửi tin thử nghiệm thành công qua: ${(data.channels || []).join(', ')}`);
      } else {
        setNotifStatus(
          data.errors?.length
            ? `Chưa gửi được: ${data.errors.join(' | ')}`
            : 'Chưa cấu hình Webhook URL hoặc Telegram Bot Token + Chat ID.'
        );
      }
    } finally {
      setSavingNotif(false);
    }
  };

  return (
    <div
      className="st-modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="st-modal" style={{ maxWidth: 740 }}>
        <div className="st-modal-head">
          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>
              Đơn hàng, Khách hàng & Thông báo tự động
            </div>
            <div style={{ fontSize: 12, color: '#64748b' }}>
              Quản lý trạng thái xử lý, xuất Excel CSV và bắn thông báo tức thời về Telegram / Webhook
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {tab === 'inbox' && (visibleOrders.length > 0 || visibleLeads.length > 0) && (
              <button type="button" className="st-btn st-btn-sm" onClick={handleExportCsv}>
                <Download size={13} />
                <span>Xuất CSV</span>
              </button>
            )}
            {tab === 'inbox' && (orders.length > 0 || leads.length > 0) && (
              <button
                type="button"
                className="st-btn st-btn-sm st-btn-danger"
                onClick={onClearAll}
              >
                <Trash2 size={13} />
                <span>Xóa tất cả</span>
              </button>
            )}
            <button type="button" className="st-btn st-btn-icon" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, padding: '10px 18px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
          <button
            type="button"
            className={`st-btn st-btn-sm ${tab === 'inbox' ? 'st-btn-primary' : ''}`}
            onClick={() => setTab('inbox')}
          >
            Đơn & Liên hệ ({orders.length + leads.length})
          </button>
          <button
            type="button"
            className={`st-btn st-btn-sm ${tab === 'notifications' ? 'st-btn-primary' : ''}`}
            onClick={() => setTab('notifications')}
          >
            <Bell size={13} />
            <span>Thông báo Telegram / Webhook</span>
          </button>
        </div>

        <div className="st-modal-body">
          {tab === 'inbox' ? (
            <>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
                <select
                  className="st-select"
                  style={{ width: 'auto', fontSize: 12, padding: '5px 10px' }}
                  value={scopeFilter}
                  onChange={(e) => setScopeFilter(e.target.value as 'all' | 'current')}
                >
                  <option value="all">Tất cả dự án</option>
                  {activeProjectSlug && (
                    <option value="current">Chỉ dự án: {activeProjectSlug}</option>
                  )}
                </select>

                <select
                  className="st-select"
                  style={{ width: 'auto', fontSize: 12, padding: '5px 10px' }}
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | OrderStatus)}
                >
                  <option value="all">Mọi trạng thái</option>
                  <option value="new">Mới</option>
                  <option value="processing">Đang xử lý</option>
                  <option value="completed">Hoàn tất</option>
                  <option value="cancelled">Đã hủy</option>
                </select>
              </div>

              <div className="st-group">
                <div className="st-group-title">Đơn đặt mua & Menu QR ({visibleOrders.length})</div>
                {visibleOrders.length === 0 ? (
                  <div style={{ fontSize: 13, color: '#64748b', padding: '10px 0' }}>
                    Không có đơn hàng nào khớp bộ lọc. Hãy mở "Xem live" hoặc Menu QR để thử đặt món.
                  </div>
                ) : (
                  visibleOrders.map((ord) => {
                    const st = ord.status || 'new';
                    const meta = STATUS_META[st];
                    return (
                      <div key={ord.id} className="st-subcard">
                        <div className="st-subcard-head">
                          <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span>
                              {ord.productName} × {ord.quantity} —{' '}
                              <strong style={{ color: '#007aff' }}>{ord.totalDisplay}</strong>
                            </span>
                            <span className={meta.className}>{meta.label}</span>
                          </span>
                          <span style={{ fontWeight: 500, color: '#64748b', fontSize: 11 }}>
                            {formatDate(ord.createdAt)}
                          </span>
                        </div>
                        <div style={{ fontSize: 12.5, lineHeight: 1.55 }}>
                          <strong>Khách:</strong> {ord.customerName} · <strong>SĐT:</strong> {ord.phone}
                          {ord.email ? ` · ${ord.email}` : ''}
                          {ord.clientSlug ? ` · Dự án: ${ord.clientSlug}` : ''}
                          {(ord.branch || ord.table) && (
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                              {ord.branch && (
                                <span className="st-status-pill st-status-new">
                                  Chi nhánh: {ord.branch}
                                </span>
                              )}
                              {ord.table && (
                                <span className="st-status-pill st-status-processing">
                                  Bàn: {ord.table}
                                </span>
                              )}
                            </div>
                          )}
                          {ord.note ? (
                            <div style={{ color: '#475569', marginTop: 4 }}>Ghi chú: {ord.note}</div>
                          ) : null}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, gap: 8 }}>
                          <select
                            className="st-select"
                            style={{ width: 'auto', fontSize: 11.5, padding: '4px 8px' }}
                            disabled={busyId === ord.id}
                            value={st}
                            onChange={(e) =>
                              void handleUpdateOrderOrLead(ord.id, {
                                action: 'status',
                                status: e.target.value as OrderStatus,
                              })
                            }
                          >
                            <option value="new">Trạng thái: Mới</option>
                            <option value="processing">Trạng thái: Đang xử lý</option>
                            <option value="completed">Trạng thái: Hoàn tất</option>
                            <option value="cancelled">Trạng thái: Đã hủy</option>
                          </select>
                          <button
                            type="button"
                            className="st-btn st-btn-sm st-btn-danger"
                            disabled={busyId === ord.id}
                            onClick={() => void handleUpdateOrderOrLead(ord.id, { action: 'delete' })}
                            title="Xóa đơn này"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="st-group">
                <div className="st-group-title">Tin nhắn tư vấn ({visibleLeads.length})</div>
                {visibleLeads.length === 0 ? (
                  <div style={{ fontSize: 13, color: '#64748b', padding: '10px 0' }}>
                    Chưa có yêu cầu tư vấn nào khớp bộ lọc.
                  </div>
                ) : (
                  visibleLeads.map((lead) => {
                    const st = lead.status || 'new';
                    const meta = STATUS_META[st];
                    return (
                      <div key={lead.id} className="st-subcard">
                        <div className="st-subcard-head">
                          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span>{lead.name}</span>
                            <span className={meta.className}>{meta.label}</span>
                          </span>
                          <span style={{ fontWeight: 500, color: '#64748b', fontSize: 11 }}>
                            {formatDate(lead.createdAt)}
                          </span>
                        </div>
                        <div style={{ fontSize: 12.5, lineHeight: 1.55 }}>
                          <strong>SĐT:</strong> {lead.phone || '—'} · <strong>Email:</strong>{' '}
                          {lead.email || '—'}
                          {lead.message ? (
                            <div style={{ color: '#475569', marginTop: 4 }}>{lead.message}</div>
                          ) : null}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                          <select
                            className="st-select"
                            style={{ width: 'auto', fontSize: 11.5, padding: '4px 8px' }}
                            disabled={busyId === lead.id}
                            value={st}
                            onChange={(e) =>
                              void handleUpdateOrderOrLead(lead.id, {
                                action: 'status',
                                status: e.target.value as OrderStatus,
                              })
                            }
                          >
                            <option value="new">Mới</option>
                            <option value="processing">Đang liên hệ</option>
                            <option value="completed">Đã chốt</option>
                            <option value="cancelled">Bỏ qua</option>
                          </select>
                          <button
                            type="button"
                            className="st-btn st-btn-sm st-btn-danger"
                            disabled={busyId === lead.id}
                            onClick={() => void handleUpdateOrderOrLead(lead.id, { action: 'delete' })}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <form onSubmit={handleSaveNotif} style={{ display: 'grid', gap: 12 }}>
              <div className="st-subcard" style={{ background: '#eff6ff', borderColor: '#bfdbfe' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 13.5, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={notif.enabled}
                    onChange={(e) => setNotif({ ...notif, enabled: e.target.checked })}
                  />
                  <span>Bật gửi thông báo tức thời khi có đơn hàng / liên hệ mới</span>
                </label>
                <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 8, fontSize: 12.5 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <input
                      type="checkbox"
                      checked={notif.notifyOnOrder}
                      onChange={(e) => setNotif({ ...notif, notifyOnOrder: e.target.checked })}
                    />
                    <span>Đơn hàng mới</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <input
                      type="checkbox"
                      checked={notif.notifyOnLead}
                      onChange={(e) => setNotif({ ...notif, notifyOnLead: e.target.checked })}
                    />
                    <span>Form tư vấn</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <input
                      type="checkbox"
                      checked={notif.notifyOnFeedback}
                      onChange={(e) => setNotif({ ...notif, notifyOnFeedback: e.target.checked })}
                    />
                    <span>Khách duyệt/góp ý</span>
                  </label>
                </div>
              </div>

              <div className="st-subcard">
                <div className="st-subcard-head">
                  <span>1. Webhook URL (Make / n8n / Zapier / Discord / Slack)</span>
                </div>
                <input
                  type="url"
                  className="st-input"
                  placeholder="https://hook.eu2.make.com/..."
                  value={notif.webhookUrl}
                  onChange={(e) => setNotif({ ...notif, webhookUrl: e.target.value })}
                />
              </div>

              <div className="st-subcard">
                <div className="st-subcard-head">
                  <span>2. Telegram Bot (Miễn phí 100%, nhận tin nhắn ngay trên điện thoại)</span>
                </div>
                <div style={{ display: 'grid', gap: 8 }}>
                  <div>
                    <label className="st-label">
                      Bot Token {notif.hasTelegramBotToken ? `(đã lưu: ${notif.telegramBotTokenMasked})` : ''}
                    </label>
                    <input
                      type="password"
                      className="st-input"
                      placeholder={
                        notif.hasTelegramBotToken
                          ? 'Để trống nếu giữ nguyên token hiện tại'
                          : 'VD: 7123456789:AAH...'
                      }
                      value={telegramTokenInput}
                      onChange={(e) => setTelegramTokenInput(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="st-label">Chat ID / Group ID nhận thông báo</label>
                    <input
                      type="text"
                      className="st-input"
                      placeholder="VD: -1001234567890 hoặc 987654321"
                      value={notif.telegramChatId}
                      onChange={(e) => setNotif({ ...notif, telegramChatId: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              {notifStatus && (
                <div
                  style={{
                    padding: '8px 12px',
                    borderRadius: 8,
                    background: '#f1f5f9',
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: '#0f172a',
                  }}
                >
                  {notifStatus}
                </div>
              )}

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="submit" className="st-btn st-btn-primary" disabled={savingNotif}>
                  {savingNotif ? 'Đang lưu...' : 'Lưu cấu hình thông báo'}
                </button>
                <button
                  type="button"
                  className="st-btn"
                  disabled={savingNotif}
                  onClick={() => void handleTestNotif()}
                >
                  <Send size={13} />
                  <span>Gửi tin thử nghiệm</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
