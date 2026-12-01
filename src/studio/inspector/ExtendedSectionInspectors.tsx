import { Plus, Trash2 } from 'lucide-react';
import { AVAILABLE_ICON_OPTIONS } from '../../renderer/IconRenderer';
import type {
  LandingSection,
  LogosSection,
  ProcessSection,
  VideoSection,
} from '../../types/spec';
import { generateId } from '../../utils/storage';
import {
  ImageField,
  StringListEditor,
  TextAreaField,
  TextField,
  VariantSelector,
} from './FieldPrimitives';

interface InspectorCallbacks {
  onFocusField?: (fieldKey: string, label: string) => void;
  onUpdateSection: (updated: LandingSection) => void;
}

export function LogosSectionInspector({
  section,
  onFocusField,
  onUpdateSection,
}: InspectorCallbacks & { section: LogosSection }) {
  return (
    <>
      <div className="st-group">
        <div className="st-group-title">Hiển thị & Nội dung khối Đối tác</div>
        <VariantSelector<LogosSection['variant']>
          label="Bố cục trình bày"
          value={section.variant}
          options={[
            { value: 'strip', label: 'Dải ngang' },
            { value: 'cards', label: 'Thẻ lưới' },
          ]}
          onChange={(variant) => onUpdateSection({ ...section, variant })}
        />
        <TextField label="Nhãn nhỏ (Badge)" value={section.badge} onChange={(badge) => onUpdateSection({ ...section, badge })} />
        <TextField
          label="Tiêu đề"
          fieldKey="title"
          onFocusField={onFocusField}
          value={section.title}
          onChange={(title) => onUpdateSection({ ...section, title })}
        />
        <TextAreaField
          label="Mô tả ngắn"
          fieldKey="subtitle"
          onFocusField={onFocusField}
          value={section.subtitle}
          rows={2}
          onChange={(subtitle) => onUpdateSection({ ...section, subtitle })}
        />
      </div>

      <div className="st-group" data-inspector-field="items">
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <span className="st-group-title" style={{ margin: 0 }}>
            Đối tác / Thương hiệu ({section.items.length})
          </span>
          <button
            type="button"
            className="st-btn st-btn-sm"
            onClick={() =>
              onUpdateSection({
                ...section,
                items: [
                  ...section.items,
                  { id: generateId('lg'), name: 'Đối tác mới', badge: 'Partner' },
                ],
              })
            }
          >
            <Plus size={12} /> Thêm đối tác
          </button>
        </div>

        {section.items.map((item, idx) => (
          <div key={item.id} className="st-subcard">
            <div className="st-subcard-head">
              <span>Đối tác #{idx + 1}</span>
              <button
                type="button"
                className="st-btn st-btn-sm st-btn-danger"
                onClick={() =>
                  onUpdateSection({
                    ...section,
                    items: section.items.filter((x) => x.id !== item.id),
                  })
                }
              >
                <Trash2 size={12} />
              </button>
            </div>
            <TextField
              label="Tên thương hiệu / Báo chí"
              value={item.name}
              onChange={(name) =>
                onUpdateSection({
                  ...section,
                  items: section.items.map((x) => (x.id === item.id ? { ...x, name } : x)),
                })
              }
            />
            <TextField
              label="Nhãn phụ (VD: F&B, Media)"
              value={item.badge || ''}
              onChange={(badge) =>
                onUpdateSection({
                  ...section,
                  items: section.items.map((x) => (x.id === item.id ? { ...x, badge } : x)),
                })
              }
            />
            <ImageField
              label="Ảnh Logo (tùy chọn)"
              value={item.imageUrl || ''}
              onChange={(imageUrl) =>
                onUpdateSection({
                  ...section,
                  items: section.items.map((x) => (x.id === item.id ? { ...x, imageUrl } : x)),
                })
              }
            />
            <TextField
              label="Link website (tùy chọn)"
              value={item.href || ''}
              placeholder="https://..."
              onChange={(href) =>
                onUpdateSection({
                  ...section,
                  items: section.items.map((x) => (x.id === item.id ? { ...x, href } : x)),
                })
              }
            />
          </div>
        ))}
      </div>
    </>
  );
}

export function ProcessSectionInspector({
  section,
  onFocusField,
  onUpdateSection,
}: InspectorCallbacks & { section: ProcessSection }) {
  return (
    <>
      <div className="st-group">
        <div className="st-group-title">Cài đặt khối Quy trình</div>
        <VariantSelector<ProcessSection['variant']>
          label="Kiểu trình bày"
          value={section.variant}
          options={[
            { value: 'steps-grid', label: 'Lưới từng bước' },
            { value: 'timeline', label: 'Dòng thời gian' },
          ]}
          onChange={(variant) => onUpdateSection({ ...section, variant })}
        />
        <TextField label="Nhãn nhỏ (Badge)" value={section.badge} onChange={(badge) => onUpdateSection({ ...section, badge })} />
        <TextField
          label="Tiêu đề quy trình"
          fieldKey="title"
          onFocusField={onFocusField}
          value={section.title}
          onChange={(title) => onUpdateSection({ ...section, title })}
        />
        <TextAreaField
          label="Mô tả ngắn"
          fieldKey="subtitle"
          onFocusField={onFocusField}
          value={section.subtitle}
          rows={2}
          onChange={(subtitle) => onUpdateSection({ ...section, subtitle })}
        />
        <TextField
          label="Nút hành động cuối khối (tùy chọn)"
          value={section.ctaLabel || ''}
          onChange={(ctaLabel) => onUpdateSection({ ...section, ctaLabel })}
        />
        <TextField
          label="Link nút hành động"
          value={section.ctaHref || '#contact'}
          onChange={(ctaHref) => onUpdateSection({ ...section, ctaHref })}
        />
      </div>

      <div className="st-group" data-inspector-field="items">
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <span className="st-group-title" style={{ margin: 0 }}>
            Các bước ({section.items.length})
          </span>
          <button
            type="button"
            className="st-btn st-btn-sm"
            onClick={() =>
              onUpdateSection({
                ...section,
                items: [
                  ...section.items,
                  {
                    id: generateId('pr'),
                    stepNumber: String(section.items.length + 1).padStart(2, '0'),
                    title: 'Bước tiếp theo',
                    description: 'Mô tả ngắn gọn công việc thực hiện trong bước này.',
                    duration: '1 ngày',
                    icon: 'sparkles',
                  },
                ],
              })
            }
          >
            <Plus size={12} /> Thêm bước
          </button>
        </div>

        {section.items.map((step, idx) => (
          <div key={step.id} className="st-subcard">
            <div className="st-subcard-head">
              <span>Bước #{idx + 1}</span>
              <button
                type="button"
                className="st-btn st-btn-sm st-btn-danger"
                onClick={() =>
                  onUpdateSection({
                    ...section,
                    items: section.items.filter((x) => x.id !== step.id),
                  })
                }
              >
                <Trash2 size={12} />
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '90px 1fr', gap: 8 }}>
              <TextField
                label="Số bước"
                value={step.stepNumber}
                onChange={(stepNumber) =>
                  onUpdateSection({
                    ...section,
                    items: section.items.map((x) => (x.id === step.id ? { ...x, stepNumber } : x)),
                  })
                }
              />
              <TextField
                label="Thời gian / Nhãn"
                value={step.duration || ''}
                onChange={(duration) =>
                  onUpdateSection({
                    ...section,
                    items: section.items.map((x) => (x.id === step.id ? { ...x, duration } : x)),
                  })
                }
              />
            </div>
            <div className="st-field">
              <label className="st-label">Biểu tượng (Icon)</label>
              <select
                className="st-select"
                value={step.icon || 'sparkles'}
                onChange={(e) =>
                  onUpdateSection({
                    ...section,
                    items: section.items.map((x) => (x.id === step.id ? { ...x, icon: e.target.value } : x)),
                  })
                }
              >
                {AVAILABLE_ICON_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <TextField
              label="Tên bước"
              value={step.title}
              onChange={(title) =>
                onUpdateSection({
                  ...section,
                  items: section.items.map((x) => (x.id === step.id ? { ...x, title } : x)),
                })
              }
            />
            <TextAreaField
              label="Mô tả chi tiết"
              value={step.description}
              rows={2}
              onChange={(description) =>
                onUpdateSection({
                  ...section,
                  items: section.items.map((x) => (x.id === step.id ? { ...x, description } : x)),
                })
              }
            />
          </div>
        ))}
      </div>
    </>
  );
}

export function VideoSectionInspector({
  section,
  onFocusField,
  onUpdateSection,
}: InspectorCallbacks & { section: VideoSection }) {
  return (
    <div className="st-group">
      <div className="st-group-title">Cài đặt khối Video Demo</div>
      <VariantSelector<VideoSection['variant']>
        label="Bố cục Video"
        value={section.variant}
        options={[
          { value: 'split', label: '2 cột (Chữ + Video)' },
          { value: 'cinema', label: 'Khung lớn giữa trang' },
        ]}
        onChange={(variant) => onUpdateSection({ ...section, variant })}
      />
      <TextField label="Nhãn nhỏ (Badge)" value={section.badge} onChange={(badge) => onUpdateSection({ ...section, badge })} />
      <TextField
        label="Tiêu đề"
        fieldKey="title"
        onFocusField={onFocusField}
        value={section.title}
        onChange={(title) => onUpdateSection({ ...section, title })}
      />
      <TextAreaField
        label="Mô tả ngắn"
        fieldKey="subtitle"
        onFocusField={onFocusField}
        value={section.subtitle}
        rows={2}
        onChange={(subtitle) => onUpdateSection({ ...section, subtitle })}
      />
      <TextField
        label="Link Video (YouTube, Vimeo hoặc .mp4)"
        fieldKey="videoUrl"
        onFocusField={onFocusField}
        value={section.videoUrl}
        placeholder="https://www.youtube.com/watch?v=..."
        onChange={(videoUrl) => onUpdateSection({ ...section, videoUrl })}
      />
      <ImageField
        label="Ảnh bìa Poster (khi chưa gắn video)"
        value={section.posterUrl}
        onChange={(posterUrl) => onUpdateSection({ ...section, posterUrl })}
      />
      <TextField
        label="Chú thích trên Poster"
        value={section.caption || ''}
        onChange={(caption) => onUpdateSection({ ...section, caption })}
      />
      <StringListEditor
        label="Điểm nổi bật bên cạnh Video"
        items={section.highlights}
        onChange={(highlights) => onUpdateSection({ ...section, highlights })}
      />
      <TextField
        label="Chữ nút hành động (tùy chọn)"
        value={section.primaryCtaLabel || ''}
        onChange={(primaryCtaLabel) => onUpdateSection({ ...section, primaryCtaLabel })}
      />
      <TextField
        label="Liên kết nút hành động"
        value={section.primaryCtaHref || '#contact'}
        onChange={(primaryCtaHref) => onUpdateSection({ ...section, primaryCtaHref })}
      />
    </div>
  );
}
