import { useEffect, useState, type FormEvent } from 'react';
import {
  Briefcase,
  Copy,
  ExternalLink,
  FileText,
  MessageSquare,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { STARTER_TEMPLATES } from '../data/templates';
import { downloadTextFile } from '../exporter/exportHtml';
import { buildClientProposalHtml } from '../exporter/exportProposal';
import type {
  ClientFeedbackItem,
  ClientProject,
  ProjectPaymentStatus,
  ProjectStatus,
} from '../types/spec';
import { fetchFeedbackForSlug, PROJECT_STATUS_META } from '../utils/projects';

interface ProjectsDrawerProps {
  open: boolean;
  projects: ClientProject[];
  activeProjectId: string;
  onClose: () => void;
  onSelectProject: (id: string) => void;
  onCreateProject: (
    params: {
      projectName: string;
      clientName: string;
      templateId: string;
      notes: string;
      clientPhone?: string;
      clientEmail?: string;
      targetDomain?: string;
      packagePrice?: string;
      depositPaid?: string;
      paymentStatus?: ProjectPaymentStatus;
      deadline?: string;
      clientBrief?: string;
    },
    launchAiBuilder?: boolean
  ) => void;
  onDuplicateProject: (project: ClientProject) => void;
  onDeleteProject: (id: string) => void;
  onUpdateStatus: (id: string, status: ProjectStatus) => void;
  onUpdateProjectMeta?: (id: string, patch: Partial<ClientProject>) => void;
  onLaunchAiBuilder?: (project: ClientProject) => void;
}

const PAYMENT_BADGE: Record<ProjectPaymentStatus, { label: string; bg: string; color: string }> = {
  unpaid: { label: 'Chưa cọc', bg: '#f1f5f9', color: '#475569' },
  deposit: { label: 'Đã cọc', bg: '#fef3c7', color: '#b45309' },
  paid: { label: 'Đã tất toán', bg: '#dcfce7', color: '#15803d' },
};

function parseVndAmount(raw?: string): number {
  if (!raw) return 0;
  const digits = String(raw).replace(/[^\d]/g, '');
  const val = Number.parseInt(digits, 10);
  return Number.isFinite(val) ? val : 0;
}

export function ProjectsDrawer({
  open,
  projects,
  activeProjectId,
  onClose,
  onSelectProject,
  onCreateProject,
  onDuplicateProject,
  onDeleteProject,
  onUpdateStatus,
  onUpdateProjectMeta,
  onLaunchAiBuilder,
}: ProjectsDrawerProps) {
  const [showNewForm, setShowNewForm] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [templateId, setTemplateId] = useState('business');
  const [packagePrice, setPackagePrice] = useState('5.000.000đ');
  const [targetDomain, setTargetDomain] = useState('');
  const [deadline, setDeadline] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<ProjectPaymentStatus>('deposit');
  const [depositPaid, setDepositPaid] = useState('');
  const [clientBrief, setClientBrief] = useState('');
  const [notes, setNotes] = useState('');
  const [editingCrmId, setEditingCrmId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<ClientFeedbackItem[]>([]);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];

  useEffect(() => {
    if (!open || !activeProject) return;
    fetchFeedbackForSlug(activeProject.slug).then(setFeedback);
  }, [open, activeProject]);

  if (!open) return null;

  const totalRevenue = projects.reduce((acc, p) => acc + parseVndAmount(p.packagePrice), 0);
  const publishedCount = projects.filter((p) => p.status === 'published').length;
  const reviewCount = projects.filter((p) => p.status === 'review').length;

  const submitCreate = (launchAiBuilder: boolean) => {
    if (!projectName.trim()) return;
    onCreateProject(
      {
        projectName: projectName.trim(),
        clientName: clientName.trim() || 'Khách hàng mới',
        templateId,
        notes,
        clientPhone,
        clientEmail,
        targetDomain,
        packagePrice,
        depositPaid,
        paymentStatus,
        deadline,
        clientBrief,
      },
      launchAiBuilder
    );
    setProjectName('');
    setClientName('');
    setClientPhone('');
    setClientEmail('');
    setTargetDomain('');
    setDepositPaid('');
    setClientBrief('');
    setNotes('');
    setShowNewForm(false);
  };

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    submitCreate(false);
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
      <div className="st-modal" style={{ maxWidth: 840 }}>
        <div className="st-modal-head">
          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>
              Quản lý Nhận Dự án Thiết kế Web ({projects.length})
            </div>
            <div style={{ fontSize: 12, color: '#64748b' }}>
              Theo dõi hợp đồng khách hàng, hạn bàn giao, thanh toán, xuất báo giá & dựng Web bằng AI
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="st-btn st-btn-sm st-btn-primary"
              onClick={() => setShowNewForm((prev) => !prev)}
            >
              <Plus size={14} />
              <span>{showNewForm ? 'Đóng form' : 'Nhận dự án mới'}</span>
            </button>
            <button type="button" className="st-btn st-btn-icon" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="st-modal-body">
          {/* Agency Pipeline Summary */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: 8,
              marginBottom: 14,
            }}
          >
            <div className="st-subcard" style={{ marginBottom: 0, padding: '8px 10px' }}>
              <div style={{ fontSize: 11, color: '#64748b' }}>Tổng dự án</div>
              <div style={{ fontWeight: 800, fontSize: 16 }}>{projects.length}</div>
            </div>
            <div className="st-subcard" style={{ marginBottom: 0, padding: '8px 10px' }}>
              <div style={{ fontSize: 11, color: '#64748b' }}>Chờ khách duyệt</div>
              <div style={{ fontWeight: 800, fontSize: 16, color: '#b45309' }}>{reviewCount}</div>
            </div>
            <div className="st-subcard" style={{ marginBottom: 0, padding: '8px 10px' }}>
              <div style={{ fontSize: 11, color: '#64748b' }}>Đã xuất bản</div>
              <div style={{ fontWeight: 800, fontSize: 16, color: '#15803d' }}>{publishedCount}</div>
            </div>
            <div className="st-subcard" style={{ marginBottom: 0, padding: '8px 10px' }}>
              <div style={{ fontSize: 11, color: '#64748b' }}>Tổng giá trị gói</div>
              <div style={{ fontWeight: 800, fontSize: 14.5, color: '#007aff' }}>
                {totalRevenue > 0 ? `${new Intl.NumberFormat('vi-VN').format(totalRevenue)}đ` : '—'}
              </div>
            </div>
          </div>

          {showNewForm && (
            <form
              onSubmit={handleCreate}
              className="st-subcard"
              style={{ background: '#eff6ff', borderColor: '#bfdbfe', marginBottom: 16 }}
            >
              <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 10 }}>
                Hồ sơ Tiếp nhận Dự án Khách hàng Mới
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="st-field">
                  <label className="st-label">Tên dự án / Thương hiệu *</label>
                  <input
                    type="text"
                    required
                    className="st-input"
                    placeholder="VD: Nha khoa Hạnh Phúc"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                  />
                </div>
                <div className="st-field">
                  <label className="st-label">Tên khách hàng</label>
                  <input
                    type="text"
                    className="st-input"
                    placeholder="VD: Anh Tuấn"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                  />
                </div>
                <div className="st-field">
                  <label className="st-label">Số điện thoại / Zalo</label>
                  <input
                    type="text"
                    className="st-input"
                    placeholder="0909 xxx xxx"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                  />
                </div>
                <div className="st-field">
                  <label className="st-label">Tên miền dự kiến</label>
                  <input
                    type="text"
                    className="st-input"
                    placeholder="VD: nhakhoahanhphuc.vn"
                    value={targetDomain}
                    onChange={(e) => setTargetDomain(e.target.value)}
                  />
                </div>
                <div className="st-field">
                  <label className="st-label">Giá trị gói thiết kế</label>
                  <input
                    type="text"
                    className="st-input"
                    placeholder="VD: 6.500.000đ"
                    value={packagePrice}
                    onChange={(e) => setPackagePrice(e.target.value)}
                  />
                </div>
                <div className="st-field">
                  <label className="st-label">Hạn bàn giao (Deadline)</label>
                  <input
                    type="date"
                    className="st-input"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                  />
                </div>
                <div className="st-field">
                  <label className="st-label">Trạng thái thanh toán</label>
                  <select
                    className="st-select"
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as ProjectPaymentStatus)}
                  >
                    <option value="unpaid">Chưa đặt cọc</option>
                    <option value="deposit">Đã đặt cọc</option>
                    <option value="paid">Đã thanh toán đủ</option>
                  </select>
                </div>
                <div className="st-field">
                  <label className="st-label">Số tiền đã cọc (nếu có)</label>
                  <input
                    type="text"
                    className="st-input"
                    placeholder="VD: 3.000.000đ"
                    value={depositPaid}
                    onChange={(e) => setDepositPaid(e.target.value)}
                  />
                </div>
              </div>

              <div className="st-field">
                <label className="st-label">Loại Website & Mẫu khởi đầu (16 ngành nghề)</label>
                <select
                  className="st-select"
                  value={templateId}
                  onChange={(e) => setTemplateId(e.target.value)}
                >
                  {STARTER_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>
                      [{t.tag}] {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="st-field">
                <label className="st-label">Yêu cầu thiết kế chi tiết từ khách (Brief cho AI)</label>
                <textarea
                  rows={3}
                  className="st-textarea"
                  placeholder="Dán mô tả sản phẩm, bảng giá, phong cách màu sắc, hotline của khách để AI tự động dựng toàn bộ trang..."
                  value={clientBrief}
                  onChange={(e) => setClientBrief(e.target.value)}
                />
              </div>

              <div className="st-field">
                <label className="st-label">Ghi chú nội bộ</label>
                <input
                  type="text"
                  className="st-input"
                  placeholder="Lưu ý tiến độ, tài khoản domain..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="submit" className="st-btn">
                  Tạo và mở chỉnh sửa ngay
                </button>
                <button
                  type="button"
                  className="st-btn st-btn-primary"
                  disabled={!projectName.trim()}
                  onClick={() => submitCreate(true)}
                >
                  <Sparkles size={14} />
                  <span>Tạo dự án & Dùng AI dựng Web ngay</span>
                </button>
              </div>
            </form>
          )}

          <div className="st-group">
            <div className="st-group-title">Danh sách Dự án Khách hàng</div>
            {projects.map((proj) => {
              const isCurrent = proj.id === activeProjectId;
              const statusMeta = PROJECT_STATUS_META[proj.status];
              const payMeta = PAYMENT_BADGE[proj.paymentStatus || 'unpaid'];
              const isEditingCrm = editingCrmId === proj.id;

              return (
                <div
                  key={proj.id}
                  className="st-subcard"
                  style={{
                    borderColor: isCurrent ? '#007aff' : '#e2e8f0',
                    background: isCurrent ? '#f0f7ff' : '#f8fafc',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span>{proj.projectName}</span>
                        <span style={{ fontWeight: 500, color: '#64748b', fontSize: 12.5 }}>
                          ({proj.clientName})
                        </span>
                        {proj.packagePrice && (
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              padding: '2px 7px',
                              borderRadius: 999,
                              background: payMeta.bg,
                              color: payMeta.color,
                            }}
                          >
                            {proj.packagePrice} · {payMeta.label}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
                        Slug: <code>/clients/{proj.slug}/index.html</code>
                        {proj.clientPhone ? ` · SĐT: ${proj.clientPhone}` : ''}
                        {proj.deadline ? ` · Hạn: ${proj.deadline}` : ''}
                        {proj.targetDomain ? ` · Domain: ${proj.targetDomain}` : ''}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <select
                        className="st-select"
                        style={{
                          width: 'auto',
                          padding: '4px 8px',
                          fontSize: 12,
                          fontWeight: 700,
                          color: statusMeta.color,
                          background: statusMeta.bg,
                        }}
                        value={proj.status}
                        onChange={(e) =>
                          onUpdateStatus(proj.id, e.target.value as ProjectStatus)
                        }
                      >
                        {(Object.keys(PROJECT_STATUS_META) as ProjectStatus[]).map((st) => (
                          <option key={st} value={st}>
                            {PROJECT_STATUS_META[st].label}
                          </option>
                        ))}
                      </select>

                      {!isCurrent && (
                        <button
                          type="button"
                          className="st-btn st-btn-sm st-btn-primary"
                          onClick={() => {
                            onSelectProject(proj.id);
                            onClose();
                          }}
                        >
                          Mở sửa
                        </button>
                      )}

                      {onLaunchAiBuilder && (
                        <button
                          type="button"
                          className="st-btn st-btn-sm"
                          title="Mở AI Kiến trúc sư dựng web theo Brief khách"
                          onClick={() => onLaunchAiBuilder(proj)}
                        >
                          <Sparkles size={12} color="#2563eb" />
                          <span>AI Dựng Web</span>
                        </button>
                      )}

                      <button
                        type="button"
                        className="st-btn st-btn-sm"
                        title="Xuất file Báo giá & Đề xuất Thiết kế HTML/PDF"
                        onClick={() => {
                          const html = buildClientProposalHtml(proj);
                          downloadTextFile(`bao-gia-${proj.slug}.html`, html, 'text/html');
                        }}
                      >
                        <FileText size={12} />
                        <span>Báo giá</span>
                      </button>

                      {onUpdateProjectMeta && (
                        <button
                          type="button"
                          className="st-btn st-btn-sm"
                          title="Sửa thông tin hợp đồng & thanh toán"
                          onClick={() => setEditingCrmId(isEditingCrm ? null : proj.id)}
                        >
                          <Briefcase size={12} />
                        </button>
                      )}

                      <a
                        href={`/?mode=review&slug=${encodeURIComponent(proj.slug)}${
                          proj.reviewToken ? `&token=${encodeURIComponent(proj.reviewToken)}` : ''
                        }`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="st-btn st-btn-sm"
                        title="Mở link có Token bảo mật cho khách xem & duyệt mẫu"
                      >
                        <ExternalLink size={12} />
                        <span>Duyệt mẫu</span>
                      </a>

                      <button
                        type="button"
                        className="st-btn st-btn-sm"
                        title="Tạo phiên bản B"
                        onClick={() => onDuplicateProject(proj)}
                      >
                        <Copy size={12} />
                      </button>

                      {projects.length > 1 && (
                        <button
                          type="button"
                          className="st-btn st-btn-sm st-btn-danger"
                          title="Xóa dự án"
                          onClick={() => onDeleteProject(proj.id)}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditingCrm && onUpdateProjectMeta && (
                    <div
                      style={{
                        marginTop: 10,
                        paddingTop: 10,
                        borderTop: '1px dashed #cbd5e1',
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                        gap: 8,
                      }}
                    >
                      <div>
                        <label className="st-label">Giá gói thiết kế</label>
                        <input
                          type="text"
                          className="st-input"
                          value={proj.packagePrice || ''}
                          placeholder="5.000.000đ"
                          onChange={(e) =>
                            onUpdateProjectMeta(proj.id, { packagePrice: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="st-label">Thanh toán</label>
                        <select
                          className="st-select"
                          value={proj.paymentStatus || 'unpaid'}
                          onChange={(e) =>
                            onUpdateProjectMeta(proj.id, {
                              paymentStatus: e.target.value as ProjectPaymentStatus,
                            })
                          }
                        >
                          <option value="unpaid">Chưa cọc</option>
                          <option value="deposit">Đã cọc</option>
                          <option value="paid">Đã tất toán</option>
                        </select>
                      </div>
                      <div>
                        <label className="st-label">Hạn bàn giao</label>
                        <input
                          type="date"
                          className="st-input"
                          value={proj.deadline || ''}
                          onChange={(e) =>
                            onUpdateProjectMeta(proj.id, { deadline: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="st-label">SĐT / Zalo khách</label>
                        <input
                          type="text"
                          className="st-input"
                          value={proj.clientPhone || ''}
                          onChange={(e) =>
                            onUpdateProjectMeta(proj.id, { clientPhone: e.target.value })
                          }
                        />
                      </div>
                      <div style={{ gridColumn: 'span 2' }}>
                        <label className="st-label">Brief yêu cầu của khách</label>
                        <input
                          type="text"
                          className="st-input"
                          value={proj.clientBrief || ''}
                          onChange={(e) =>
                            onUpdateProjectMeta(proj.id, { clientBrief: e.target.value })
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {activeProject && (
            <div className="st-group">
              <div className="st-group-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <MessageSquare size={14} />
                <span>Góp ý từ khách hàng cho "{activeProject.projectName}" ({feedback.length})</span>
              </div>
              {feedback.length === 0 ? (
                <div style={{ fontSize: 12.5, color: '#64748b' }}>
                  Chưa có góp ý nào. Hãy gửi link "Duyệt mẫu" để khách hàng xem thử trên điện thoại/máy tính và phản hồi.
                </div>
              ) : (
                feedback.map((fb) => (
                  <div key={fb.id} className="st-subcard">
                    <div className="st-subcard-head">
                      <span>
                        {fb.type === 'approved'
                          ? '✅ KHÁCH ĐÃ DUYỆT MẪU'
                          : fb.type === 'rejected'
                            ? '❌ KHÁCH YÊU CẦU SỬA (TỪ CHỐI)'
                            : `💬 ${fb.sectionLabel}`}{' '}
                        — {fb.author}
                      </span>
                      <span style={{ fontSize: 11, color: '#64748b' }}>
                        {new Date(fb.createdAt).toLocaleString('vi-VN')}
                      </span>
                    </div>
                    <div style={{ fontSize: 12.5, color: '#334155' }}>{fb.comment}</div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
