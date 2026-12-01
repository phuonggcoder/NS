import { useRef, useState, type ChangeEvent } from 'react';
import { Eye, RotateCcw, Search, Upload } from 'lucide-react';
import { STARTER_TEMPLATES } from '../data/templates';
import type { LandingPageSpec, SiteMeta } from '../types/spec';
import { cloneSpec } from '../utils/storage';

type TemplateGroup = 'all' | 'biz' | 'health-edu' | 'commerce-event' | 'fb' | 'personal';

const TEMPLATE_GROUPS: { key: TemplateGroup; label: string; ids?: string[] }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'biz', label: 'DN & BĐS', ids: ['business', 'real-estate', 'interior-arch', 'service-business'] },
  { key: 'health-edu', label: 'Y tế & GD', ids: ['clinic-spa', 'education-course'] },
  { key: 'commerce-event', label: 'Bán hàng & SK', ids: ['ecommerce-fashion', 'product-flagship', 'event-conference'] },
  { key: 'fb', label: 'F&B + QR', ids: ['restaurant', 'coffee-shop', 'milk-tea', 'bakery'] },
  { key: 'personal', label: 'Cá nhân & Tech', ids: ['personal-portfolio', 'creator-store', 'speckit-tech'] },
];

interface TemplatesSpecPanelProps {
  currentTemplateId: string;
  currentSpec: LandingPageSpec;
  meta: SiteMeta;
  onSelectTemplate: (templateId: string, preserveBrand?: boolean) => void;
  onPreviewTemplate?: (previewSpec: LandingPageSpec, label: string) => void;
  onUpdateMeta: (next: SiteMeta) => void;
  onImportSpec: (spec: LandingPageSpec) => void;
  onResetDefault: () => void;
}

export function TemplatesSpecPanel({
  currentTemplateId,
  meta,
  onSelectTemplate,
  onPreviewTemplate,
  onUpdateMeta,
  onImportSpec,
  onResetDefault,
}: TemplatesSpecPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [preserveBrand, setPreserveBrand] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeGroup, setActiveGroup] = useState<TemplateGroup>('all');

  const activeGroupIds = TEMPLATE_GROUPS.find((g) => g.key === activeGroup)?.ids;
  const filteredTemplates = STARTER_TEMPLATES.filter((tpl) => {
    if (activeGroupIds && !activeGroupIds.includes(tpl.id)) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      tpl.name.toLowerCase().includes(q) ||
      tpl.tag.toLowerCase().includes(q) ||
      tpl.description.toLowerCase().includes(q)
    );
  });

  const handleImportJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as LandingPageSpec;
      if (!parsed || !Array.isArray(parsed.sections) || !parsed.theme || !parsed.meta) {
        window.alert('File JSON không đúng định dạng LandingPageSpec.');
        return;
      }
      onImportSpec(parsed);
    } catch {
      window.alert('Không thể đọc file JSON. Vui lòng kiểm tra cú pháp.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div>
      <div className="st-group">
        <div className="st-group-title">
          Kho {STARTER_TEMPLATES.length} Mẫu Website Theo Ngành ({filteredTemplates.length})
        </div>
        <div style={{ position: 'relative', marginBottom: 8 }}>
          <Search
            size={13}
            style={{ position: 'absolute', left: 10, top: 10, color: '#94a3b8' }}
          />
          <input
            type="text"
            className="st-input"
            style={{ paddingLeft: 30, fontSize: 12 }}
            placeholder="Tìm loại web (bất động sản, nha khoa, café...)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 10 }}>
          {TEMPLATE_GROUPS.map((g) => (
            <button
              key={g.key}
              type="button"
              className={`st-btn st-btn-sm ${activeGroup === g.key ? 'st-btn-primary' : ''}`}
              style={{ padding: '4px 8px', fontSize: 11 }}
              onClick={() => setActiveGroup(g.key)}
            >
              {g.label}
            </button>
          ))}
        </div>
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 7,
            fontSize: 12,
            marginBottom: 10,
            padding: '7px 9px',
            borderRadius: 8,
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={preserveBrand}
            onChange={(e) => setPreserveBrand(e.target.checked)}
          />
          <span>Giữ lại Tiêu đề & Mô tả thương hiệu khi đổi mẫu</span>
        </label>

        <div className="st-preset-grid">
          {filteredTemplates.map((tpl) => {
            const isActive = currentTemplateId === tpl.id;
            return (
              <div
                key={tpl.id}
                className={`st-preset-card ${isActive ? 'is-active' : ''}`}
                style={{ display: 'grid', gap: 6 }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: 13 }}>{tpl.name}</span>
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      padding: '2px 7px',
                      borderRadius: 999,
                      background: isActive ? '#007aff' : '#e2e8f0',
                      color: isActive ? '#ffffff' : '#475569',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {tpl.tag}
                  </span>
                </div>
                <div style={{ fontSize: 11.5, color: '#64748b', lineHeight: 1.4 }}>
                  {tpl.description}
                </div>
                <div style={{ display: 'flex', gap: 6, marginTop: 2 }}>
                  {onPreviewTemplate && (
                    <button
                      type="button"
                      className="st-btn st-btn-sm"
                      onClick={() =>
                        onPreviewTemplate(cloneSpec(tpl.spec), `Xem thử mẫu: ${tpl.name}`)
                      }
                    >
                      <Eye size={12} />
                      <span>Xem thử</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="st-btn st-btn-sm st-btn-primary"
                    style={{ flex: 1 }}
                    onClick={() => onSelectTemplate(tpl.id, preserveBrand)}
                  >
                    {isActive ? 'Đang dùng' : 'Áp dụng mẫu'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="st-group">
        <div className="st-group-title">Thông tin cơ bản & CSS tùy biến</div>
        <div className="st-field">
          <label className="st-label">Icon Favicon (Emoji)</label>
          <input
            type="text"
            className="st-input"
            value={meta.favicon}
            onChange={(e) => onUpdateMeta({ ...meta, favicon: e.target.value })}
          />
        </div>

        <div className="st-subcard">
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: 'pointer',
              marginBottom: meta.floatingContact.enabled ? 10 : 0,
            }}
          >
            <span>Nút liên hệ nổi góc phải</span>
            <input
              type="checkbox"
              checked={meta.floatingContact.enabled}
              onChange={(e) =>
                onUpdateMeta({
                  ...meta,
                  floatingContact: { ...meta.floatingContact, enabled: e.target.checked },
                })
              }
            />
          </label>
          {meta.floatingContact.enabled && (
            <>
              <div className="st-field">
                <label className="st-label">Chữ hiển thị</label>
                <input
                  type="text"
                  className="st-input"
                  value={meta.floatingContact.label}
                  onChange={(e) =>
                    onUpdateMeta({
                      ...meta,
                      floatingContact: { ...meta.floatingContact, label: e.target.value },
                    })
                  }
                />
              </div>
              <div className="st-field" style={{ marginBottom: 0 }}>
                <label className="st-label">Đường dẫn (Zalo / #contact)</label>
                <input
                  type="text"
                  className="st-input"
                  value={meta.floatingContact.href}
                  onChange={(e) =>
                    onUpdateMeta({
                      ...meta,
                      floatingContact: { ...meta.floatingContact, href: e.target.value },
                    })
                  }
                />
              </div>
            </>
          )}
        </div>

        <div className="st-subcard" style={{ marginTop: 10 }}>
          <div className="st-label">CSS tùy biến nâng cao (Tùy chọn)</div>
          <textarea
            rows={4}
            className="st-textarea"
            style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11.5 }}
            placeholder="/* VD: .lp-hero-title { letter-spacing: -0.04em; } */"
            value={meta.customCss || ''}
            onChange={(e) => onUpdateMeta({ ...meta, customCss: e.target.value })}
          />
        </div>
      </div>

      <div className="st-group">
        <div className="st-group-title">Nhập Spec & Khôi phục</div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={handleImportJson}
        />
        <div style={{ display: 'grid', gap: 8 }}>
          <button
            type="button"
            className="st-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={14} />
            <span>Nhập file landing-spec.json</span>
          </button>
          <button
            type="button"
            className="st-btn st-btn-danger"
            onClick={onResetDefault}
          >
            <RotateCcw size={14} />
            <span>Khôi phục về mặc định</span>
          </button>
        </div>
      </div>
    </div>
  );
}
