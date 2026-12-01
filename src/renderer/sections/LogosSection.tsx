import type { LogosSection as LogosSectionData } from '../../types/spec';
import { sanitizeHref, sanitizeImageSrc } from '../../utils/storage';
import { useStudioFieldProps } from '../StudioFocusContext';

interface Props {
  section: LogosSectionData;
  isStudio?: boolean;
}

export function LogosSection({ section, isStudio }: Props) {
  const surfaceClass = `lp-surface-${section.style.surface}`;
  const padClass = `lp-pad-${section.style.padding}`;
  const alignClass = section.style.align === 'left' ? '' : 'lp-align-center';

  const titleField = useStudioFieldProps(section.id, 'title', 'Tiêu đề đối tác', 'lp-heading');
  const subtitleField = useStudioFieldProps(section.id, 'subtitle', 'Mô tả ngắn', 'lp-subtitle');
  const itemsField = useStudioFieldProps(
    section.id,
    'items',
    'Danh sách đối tác',
    section.variant === 'cards' ? 'lp-logos-cards' : 'lp-logos-strip'
  );

  return (
    <section
      id={section.anchorId || undefined}
      className={`lp-section ${surfaceClass} ${padClass} ${alignClass}`}
    >
      <div className="lp-container">
        {(section.badge || section.title || section.subtitle) && (
          <div className="lp-section-header">
            {section.badge && <div className="lp-badge">{section.badge}</div>}
            {section.title && <h2 {...titleField}>{section.title}</h2>}
            {section.subtitle && <p {...subtitleField}>{section.subtitle}</p>}
          </div>
        )}

        <div {...itemsField}>
          {section.items.map((item) => {
            const imgSrc = sanitizeImageSrc(item.imageUrl || '');
            const cardInner = (
              <>
                {imgSrc ? (
                  <img src={imgSrc} alt={item.name} className="lp-logo-img" />
                ) : (
                  <span className="lp-logo-wordmark">{item.name}</span>
                )}
                {item.badge && <span className="lp-logo-badge">{item.badge}</span>}
              </>
            );

            if (item.href && item.href !== '#') {
              return (
                <a
                  key={item.id}
                  href={sanitizeHref(item.href)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="lp-logo-item lp-card"
                  onClick={(e) => {
                    if (isStudio) e.preventDefault();
                  }}
                >
                  {cardInner}
                </a>
              );
            }

            return (
              <div key={item.id} className="lp-logo-item lp-card">
                {cardInner}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
