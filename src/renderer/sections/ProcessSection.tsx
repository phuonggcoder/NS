import type { ProcessSection as ProcessSectionData } from '../../types/spec';
import { sanitizeHref } from '../../utils/storage';
import { IconRenderer } from '../IconRenderer';
import { useStudioFieldProps } from '../StudioFocusContext';

interface Props {
  section: ProcessSectionData;
  isStudio?: boolean;
}

export function ProcessSection({ section, isStudio }: Props) {
  const surfaceClass = `lp-surface-${section.style.surface}`;
  const padClass = `lp-pad-${section.style.padding}`;
  const alignClass = section.style.align === 'left' ? '' : 'lp-align-center';

  const titleField = useStudioFieldProps(section.id, 'title', 'Tiêu đề quy trình', 'lp-heading');
  const subtitleField = useStudioFieldProps(section.id, 'subtitle', 'Mô tả quy trình', 'lp-subtitle');
  const itemsField = useStudioFieldProps(
    section.id,
    'items',
    'Các bước thực hiện',
    section.variant === 'timeline' ? 'lp-process-timeline' : 'lp-process-grid'
  );

  return (
    <section
      id={section.anchorId || undefined}
      className={`lp-section ${surfaceClass} ${padClass} ${alignClass}`}
    >
      <div className="lp-container">
        <div className="lp-section-header">
          {section.badge && <div className="lp-badge">{section.badge}</div>}
          <h2 {...titleField}>{section.title}</h2>
          {section.subtitle && <p {...subtitleField}>{section.subtitle}</p>}
        </div>

        <div {...itemsField}>
          {section.items.map((step, index) => (
            <div key={step.id} className="lp-process-step lp-card lp-card-hover">
              <div className="lp-process-head">
                <span className="lp-process-num">
                  {step.stepNumber || String(index + 1).padStart(2, '0')}
                </span>
                <div className="lp-process-meta">
                  {step.duration && <span className="lp-process-duration">{step.duration}</span>}
                  {step.icon && (
                    <span className="lp-process-icon">
                      <IconRenderer name={step.icon} size={17} />
                    </span>
                  )}
                </div>
              </div>
              <h3 className="lp-process-title">{step.title}</h3>
              <p className="lp-process-desc">{step.description}</p>
            </div>
          ))}
        </div>

        {section.ctaLabel && (
          <div style={{ marginTop: 32, textAlign: section.style.align === 'left' ? 'left' : 'center' }}>
            <a
              href={sanitizeHref(section.ctaHref || '#contact')}
              className="lp-btn lp-btn-primary lp-btn-lg"
              onClick={(e) => {
                if (isStudio) e.preventDefault();
              }}
            >
              <span>{section.ctaLabel}</span>
              <IconRenderer name="arrow-right" size={18} />
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
