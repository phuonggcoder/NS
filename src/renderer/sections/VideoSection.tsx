import type { VideoSection as VideoSectionData } from '../../types/spec';
import { sanitizeHref, sanitizeImageSrc } from '../../utils/storage';
import { IconRenderer } from '../IconRenderer';
import { useStudioFieldProps } from '../StudioFocusContext';

interface Props {
  section: VideoSectionData;
  isStudio?: boolean;
}

function resolveSafeVideoEmbed(rawUrl: string):
  | { kind: 'iframe'; src: string }
  | { kind: 'video'; src: string }
  | null {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;

    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${id}?rel=0` };
      }
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const watchId = parsed.searchParams.get('v');
      if (watchId && /^[a-zA-Z0-9_-]{6,20}$/.test(watchId)) {
        return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${watchId}?rel=0` };
      }
      const parts = parsed.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts') && parts[1] && /^[a-zA-Z0-9_-]{6,20}$/.test(parts[1])) {
        return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${parts[1]}?rel=0` };
      }
    }
    if (host === 'vimeo.com') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      if (id && /^\d{4,15}$/.test(id)) {
        return { kind: 'iframe', src: `https://player.vimeo.com/video/${id}` };
      }
    }
    if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(parsed.pathname)) {
      return { kind: 'video', src: parsed.toString() };
    }
  } catch {
    return null;
  }
  return null;
}

export function VideoSection({ section, isStudio }: Props) {
  const surfaceClass = `lp-surface-${section.style.surface}`;
  const padClass = `lp-pad-${section.style.padding}`;
  const alignClass = section.style.align === 'left' ? '' : 'lp-align-center';

  const titleField = useStudioFieldProps(section.id, 'title', 'Tiêu đề Video', 'lp-heading');
  const subtitleField = useStudioFieldProps(section.id, 'subtitle', 'Mô tả Video', 'lp-subtitle');
  const mediaField = useStudioFieldProps(section.id, 'videoUrl', 'Khung phát Video', 'lp-video-frame lp-card');

  const safePoster = sanitizeImageSrc(section.posterUrl || '');
  const embed = resolveSafeVideoEmbed(section.videoUrl);
  const safeDirectLink = sanitizeHref(section.videoUrl || '');

  const renderPlayer = () => (
    <div {...mediaField}>
      {embed?.kind === 'iframe' ? (
        <div className="lp-video-ratio">
          <iframe
            src={embed.src}
            title={section.title || 'Video giới thiệu'}
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : embed?.kind === 'video' ? (
        <div className="lp-video-ratio">
          <video controls preload="metadata" poster={safePoster || undefined}>
            <source src={embed.src} />
          </video>
        </div>
      ) : (
        <div className="lp-video-poster">
          {safePoster ? (
            <img src={safePoster} alt={section.title || 'Video preview'} />
          ) : (
            <div className="lp-video-poster-placeholder" />
          )}
          <div className="lp-video-poster-overlay">
            {safeDirectLink && safeDirectLink !== '#' ? (
              <a
                href={safeDirectLink}
                target="_blank"
                rel="noopener noreferrer"
                className="lp-video-play-btn"
                onClick={(e) => {
                  if (isStudio) e.preventDefault();
                }}
              >
                <IconRenderer name="play" size={24} />
              </a>
            ) : (
              <span className="lp-video-play-btn">
                <IconRenderer name="play" size={24} />
              </span>
            )}
            {section.caption && <span className="lp-video-caption">{section.caption}</span>}
          </div>
        </div>
      )}
    </div>
  );

  if (section.variant === 'split') {
    return (
      <section
        id={section.anchorId || undefined}
        className={`lp-section ${surfaceClass} ${padClass}`}
      >
        <div className="lp-container">
          <div className="lp-video-split">
            <div>
              {section.badge && <div className="lp-badge">{section.badge}</div>}
              <h2 {...titleField}>{section.title}</h2>
              {section.subtitle && <p {...subtitleField}>{section.subtitle}</p>}
              {section.highlights.length > 0 && (
                <ul className="lp-video-highlights">
                  {section.highlights.map((item, idx) => (
                    <li key={idx}>
                      <IconRenderer name="check" size={16} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
              {section.primaryCtaLabel && (
                <div style={{ marginTop: 22 }}>
                  <a
                    href={sanitizeHref(section.primaryCtaHref || '#contact')}
                    className="lp-btn lp-btn-primary"
                    onClick={(e) => {
                      if (isStudio) e.preventDefault();
                    }}
                  >
                    <span>{section.primaryCtaLabel}</span>
                    <IconRenderer name="arrow-right" size={16} />
                  </a>
                </div>
              )}
            </div>
            <div>{renderPlayer()}</div>
          </div>
        </div>
      </section>
    );
  }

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
        <div className="lp-video-cinema">{renderPlayer()}</div>
        {section.highlights.length > 0 && (
          <div className="lp-trust-chips" style={{ justifyContent: section.style.align === 'left' ? 'flex-start' : 'center', marginTop: 22 }}>
            {section.highlights.map((item, idx) => (
              <span key={idx} className="lp-trust-chip">
                <IconRenderer name="check" size={15} />
                <span>{item}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
