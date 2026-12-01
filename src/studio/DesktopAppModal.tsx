import { Download, Monitor, Sparkles, Terminal, X } from 'lucide-react';

interface DesktopAppModalProps {
  open: boolean;
  onClose: () => void;
}

export function DesktopAppModal({ open, onClose }: DesktopAppModalProps) {
  if (!open) return null;

  return (
    <div
      className="st-modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="st-modal" style={{ maxWidth: 640 }}>
        <div className="st-modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #007aff, #5856d6)',
                color: '#ffffff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Monitor size={18} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16 }}>
                Phần mềm SpecPage Studio cho PC Windows
              </div>
              <div style={{ fontSize: 12, color: '#64748b' }}>
                Chạy trực tiếp trên máy tính Windows, lưu dữ liệu cục bộ & kết nối AI không giới hạn
              </div>
            </div>
          </div>
          <button type="button" className="st-btn st-btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="st-modal-body" style={{ display: 'grid', gap: 14 }}>
          <div className="st-subcard" style={{ background: '#eff6ff', borderColor: '#bfdbfe' }}>
            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>
              1. Tải bản Chạy Ngay cho Windows PC (.exe)
            </div>
            <p style={{ fontSize: 12.5, color: '#334155', margin: '0 0 12px', lineHeight: 1.55 }}>
              Bao gồm file chạy native <strong>SpecPageStudio.exe</strong>, trình khởi chạy nhanh và hướng dẫn cài đặt. Dữ liệu dự án được lưu tự động tại <code>%LocalAppData%\SpecPageStudio</code>.
            </p>
            <a
              href="/downloads/SpecPageStudio-Windows-PC.zip"
              download="SpecPageStudio-Windows-PC.zip"
              className="st-btn st-btn-primary"
            >
              <Download size={15} />
              <span>Tải về SpecPageStudio-Windows-PC.zip</span>
            </a>
          </div>

          <div className="st-subcard">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13.5, marginBottom: 6 }}>
              <Sparkles size={15} color="#2563eb" />
              <span>2. Tích hợp AI ngay trên PC (Cloud & Offline)</span>
            </div>
            <div style={{ fontSize: 12.5, color: '#475569', lineHeight: 1.6 }}>
              • Hỗ trợ nhập trực tiếp <strong>Google Gemini API Key</strong> hoặc <strong>OpenAI / OpenRouter</strong> trong mục <strong>AI → Cài đặt</strong>.<br />
              • Hỗ trợ chạy <strong>Ollama Local AI</strong> miễn phí offline hoàn toàn trên Windows tại <code>http://127.0.0.1:11434/v1</code>.<br />
              • Kho <strong>16 loại Website ngành nghề</strong> + Xuất Báo giá HTML/PDF cho khách hàng.
            </div>
          </div>

          <div className="st-subcard">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13.5, marginBottom: 6 }}>
              <Terminal size={15} color="#0f172a" />
              <span>3. Đóng gói bộ cài đặt độc lập Electron (Setup .exe / Portable .exe)</span>
            </div>
            <p style={{ fontSize: 12, color: '#475569', margin: '0 0 8px', lineHeight: 1.5 }}>
              Để đóng gói thành file cài đặt 1-file độc lập không cần Node ngoài trên máy đích, chạy lệnh sau trên Windows (hoặc dùng GitHub Actions workflow <code>build-windows-exe.yml</code>):
            </p>
            <pre
              style={{
                margin: 0,
                padding: '10px 12px',
                borderRadius: 8,
                background: '#0f172a',
                color: '#e2e8f0',
                fontSize: 11.5,
                fontFamily: "'JetBrains Mono', monospace",
                overflowX: 'auto',
              }}
            >
              {`npm install\nnpm run desktop:dist`}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
