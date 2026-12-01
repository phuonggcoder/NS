import { getSectionLabel } from '../data/templates';
import type { ClientProject } from '../types/spec';

function esc(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const PAYMENT_LABEL: Record<string, string> = {
  unpaid: 'Chưa đặt cọc',
  deposit: 'Đã đặt cọc',
  paid: 'Đã thanh toán đủ',
};

export function buildClientProposalHtml(project: ClientProject): string {
  const visibleSections = project.spec.sections.filter((s) => s.visible);
  const today = new Date().toLocaleDateString('vi-VN');
  const hasMenu = Boolean(project.spec.digitalMenu?.enabled);

  const sectionRows = visibleSections
    .map(
      (sec, idx) => `
      <tr>
        <td style="width:52px;text-align:center;font-weight:700;color:#2563eb">${String(idx + 1).padStart(2, '0')}</td>
        <td><strong>${esc(getSectionLabel(sec.type))}</strong></td>
        <td style="color:#475569">#${esc(sec.anchorId || sec.type)} (${esc(sec.style.surface)})</td>
      </tr>`
    )
    .join('\n');

  return `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Đề xuất & Báo giá Thiết kế Website — ${esc(project.projectName)}</title>
    <style>
      body { font-family: 'Segoe UI', Arial, sans-serif; background: #f1f5f9; color: #0f172a; margin: 0; padding: 32px 16px; }
      .sheet { max-width: 860px; margin: 0 auto; background: #ffffff; border-radius: 16px; padding: 36px 40px; box-shadow: 0 18px 48px rgba(15,23,42,0.08); }
      .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 24px; }
      .badge { display: inline-block; padding: 4px 12px; border-radius: 999px; background: #dbeafe; color: #1d4ed8; font-size: 12px; font-weight: 700; }
      h1 { margin: 8px 0 4px; font-size: 24px; }
      h2 { font-size: 15px; text-transform: uppercase; letter-spacing: 0.04em; color: #334155; margin: 24px 0 10px; }
      .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
      .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; font-size: 13.5px; line-height: 1.55; }
      table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 13.5px; }
      th, td { border: 1px solid #e2e8f0; padding: 9px 12px; text-align: left; }
      th { background: #f8fafc; font-weight: 700; }
      .price-box { background: linear-gradient(135deg, #eff6ff, #f5f3ff); border: 1px solid #bfdbfe; border-radius: 12px; padding: 16px 20px; margin-top: 20px; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
      .print-btn { background: #2563eb; color: #ffffff; border: 0; padding: 10px 18px; border-radius: 8px; font-weight: 700; cursor: pointer; font-size: 13.5px; }
      @media print { body { background: #ffffff; padding: 0; } .sheet { box-shadow: none; padding: 12px; } .no-print { display: none; } }
    </style>
  </head>
  <body>
    <div class="sheet">
      <div class="head">
        <div>
          <span class="badge">ĐỀ XUẤT THIẾT KẾ & BÁO GIÁ WEBSITE</span>
          <h1>${esc(project.projectName)}</h1>
          <div style="color:#64748b;font-size:13.5px">Ngày lập: ${esc(today)} · Mã dự án: <code>${esc(project.slug)}</code></div>
        </div>
        <button type="button" class="print-btn no-print" onclick="window.print()">In / Lưu PDF</button>
      </div>

      <div class="grid">
        <div class="card">
          <strong>Thông tin Khách hàng</strong><br />
          • Khách hàng: ${esc(project.clientName)}<br />
          • SĐT / Zalo: ${esc(project.clientPhone || 'Đang cập nhật')}<br />
          • Email: ${esc(project.clientEmail || 'Đang cập nhật')}
        </div>
        <div class="card">
          <strong>Phạm vi Kỹ thuật</strong><br />
          • Mẫu ngành: <code>${esc(project.websiteType || project.spec.templateId)}</code><br />
          • Tên miền dự kiến: ${esc(project.targetDomain || 'Đang tư vấn')}<br />
          • Hạn bàn giao: ${esc(project.deadline || 'Theo thỏa thuận')}
        </div>
      </div>

      ${
        project.clientBrief || project.notes
          ? `<h2>1. Tóm tắt Yêu cầu Thiết kế</h2>
      <div class="card">${esc(project.clientBrief || project.notes).replace(/\n/g, '<br />')}</div>`
          : ''
      }

      <h2>2. Cấu trúc Khối Chức năng (${visibleSections.length} Khối${hasMenu ? ' + Thực đơn QR' : ''})</h2>
      <table>
        <thead>
          <tr>
            <th style="width:52px;text-align:center">STT</th>
            <th>Tên khối giao diện</th>
            <th>Định danh / Phong cách</th>
          </tr>
        </thead>
        <tbody>
          ${sectionRows}
          ${
            hasMenu
              ? `<tr><td style="text-align:center;font-weight:700;color:#16a34a">+</td><td><strong>Module Thực đơn Điện tử & Mã QR</strong></td><td style="color:#475569">/menu/${esc(project.slug)} (Tùy chỉnh món & đặt hàng nhanh)</td></tr>`
              : ''
          }
        </tbody>
      </table>

      <div class="price-box">
        <div>
          <div style="font-size:12.5px;color:#475569;font-weight:700">CHI PHÍ TRỌN GÓI DỰ ÁN</div>
          <div style="font-size:24px;font-weight:800;color:#1d4ed8;margin-top:2px">${esc(project.packagePrice || 'Thỏa thuận')}</div>
          <div style="font-size:12.5px;color:#334155;margin-top:4px">
            Trạng thái: <strong>${esc(PAYMENT_LABEL[project.paymentStatus || 'unpaid'])}</strong>
            ${project.depositPaid ? ` · Đã tạm ứng: <strong>${esc(project.depositPaid)}</strong>` : ''}
          </div>
        </div>
        <div style="font-size:12.5px;color:#334155;max-width:340px;line-height:1.55">
          <strong>Bao gồm:</strong><br />
          ✓ Thiết kế chuẩn Responsive Desktop & Mobile<br />
          ✓ Tối ưu SEO Google, Open Graph & tốc độ tải<br />
          ✓ Bàn giao mã nguồn HTML độc lập & hướng dẫn sử dụng
        </div>
      </div>
    </div>
  </body>
</html>`;
}
