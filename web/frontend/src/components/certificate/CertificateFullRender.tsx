import { CertificateData } from "@/services/certificate/certificate.service";

export function getThemeDetails(templateId?: string) {
  switch (templateId) {
    case "theme-modern":
    case "tpl-02":
      return { name: "Mẫu hiện đại", border: "border-indigo-500", bg: "bg-indigo-50/50", text: "text-indigo-900" };
    case "theme-premium":
    case "tpl-03":
      return { name: "Mẫu cao cấp", border: "border-amber-400", bg: "bg-[#0E2A22]", text: "text-amber-100" };
    case "theme-mono":
    case "tpl-04":
      return { name: "Mẫu tối giản", border: "border-slate-800", bg: "bg-white", text: "text-slate-900" };
    case "theme-classic":
    case "tpl-01":
    default:
      return { name: "Mẫu cổ điển", border: "border-amber-600", bg: "bg-[#FFFDF8]", text: "text-amber-950" };
  }
}

export function formatDateVN(v?: string) {
  if (!v) return "Cấp ngày 25/08/2026";
  if (v.includes("/")) return `Cấp ngày ${v}`;
  const [y, m, d] = v.split("-");
  if (!d || !m || !y) return `Cấp ngày ${v}`;
  return `Cấp ngày ${d}/${m}/${y}`;
}

interface CertificateFullRenderProps {
  cert: CertificateData;
  roadmapTitle?: string;
  studentName?: string;
  issueDate?: string;
  thumbnailMode?: boolean;
  tokenId?: number | string;
  certId?: string;
  qrUrl?: string;
  isRevoked?: boolean;
}

/** Component render chứng chỉ chuẩn 100% hiển thị đầy đủ giao diện, viền, chữ ký Giám đốc và Mộc tròn StudyHub */
export function CertificateFullRender({
  cert,
  roadmapTitle,
  studentName: studentNameProp,
  issueDate: issueDateProp,
  thumbnailMode = false,
  tokenId,
  certId,
  qrUrl,
  isRevoked = false,
}: CertificateFullRenderProps) {
  let theme = cert.template_id || "theme-classic";
  if (theme === "tpl-01" || theme === "ornate") theme = "theme-classic";
  else if (theme === "tpl-02" || theme === "wave") theme = "theme-modern";
  else if (theme === "tpl-03" || theme === "double-border") theme = "theme-premium";
  else if (theme === "tpl-04" || theme === "minimal-line") theme = "theme-mono";

  const adv = cert.advanced_settings || {};
  const kicker = adv.kicker || "StudyHub trân trọng trao tặng";
  const certTitle = adv.cert_title || (cert as any).cert_title || cert.title || "Chứng chỉ hoàn thành lộ trình";
  const studentName = studentNameProp || cert.student_name || "Nguyễn Văn A";

  // Xác định tên lộ trình để thế vào nội dung chứng chỉ
  const targetRoadmapName = (roadmapTitle?.trim()) || cert.course_name || "Lộ trình Chuyên sâu";

  let rawBody =
    adv.body_text ||
    "đã hoàn thành xuất sắc toàn bộ lộ trình <b>{roadmap_name}</b>, đạt yêu cầu về kiến thức và kỹ năng theo chương trình đào tạo của StudyHub.";

  // Thay thế linh hoạt các placeholder hoặc text mẫu cũ
  if (rawBody.includes("{roadmap_name}")) {
    rawBody = rawBody.replace(/\{roadmap_name\}/g, `<b>${targetRoadmapName}</b>`);
  } else if (rawBody.includes("{Tên Lộ trình}")) {
    rawBody = rawBody.replace(/\{Tên Lộ trình\}/g, targetRoadmapName);
  } else if (rawBody.includes("<b>{Tên Lộ trình}</b>")) {
    rawBody = rawBody.replace(/<b>\{Tên Lộ trình\}<\/b>/g, `<b>${targetRoadmapName}</b>`);
  } else if (rawBody.toLowerCase().includes("fullstack web developer")) {
    rawBody = rawBody.replace(/<b>.*?<\/b>/gi, `<b>${targetRoadmapName}</b>`);
    rawBody = rawBody.replace(/fullstack web developer/gi, `<b>${targetRoadmapName}</b>`);
  } else if (targetRoadmapName) {
    if (rawBody.includes("<b>")) {
      rawBody = rawBody.replace(/<b>.*?<\/b>/gi, `<b>${targetRoadmapName}</b>`);
    } else {
      rawBody = `đã hoàn thành xuất sắc toàn bộ lộ trình <b>${targetRoadmapName}</b>, đạt yêu cầu về kiến thức và kỹ năng theo chương trình đào tạo của StudyHub.`;
    }
  }

  const bodyText = rawBody;
  const issueDate = issueDateProp || cert.issue_date || new Date().toLocaleDateString("vi-VN");
  const signName = cert.instructor_name || adv.sign_name || "Giám đốc";
  const signTitle = adv.sign_title || "Giám đốc đào tạo, StudyHub";
  const signatureImg = adv.signature_img || (cert as any).signature_url || null;
  // Bắt buộc luôn hiển thị mộc đỏ tròn StudyHub
  const showStamp = true;

  return (
    <div className="cert-stage-wrapper w-full flex justify-center select-none font-sans">
      <style>{`
        .cert-rendered {
          width: 100%; aspect-ratio: 1.42/1; position: relative; overflow: hidden; border-radius: 4px;
          box-shadow: 0 2px 10px rgba(0,0,0,.10);
          display: flex; align-items: center; justify-content: center;
          transition: background .2s;
        }
        .cert-rendered .cert-border { position: absolute; inset: 14px; }
        .cert-rendered .cert-border::after { content: ''; position: absolute; inset: 6px; }
        .cert-rendered .cert-corner { position: absolute; width: 16px; height: 16px; opacity: 0; transition: opacity .2s; }
        .cert-rendered .cert-corner.tl { top: 14px; left: 14px; border-top: 2px solid; border-left: 2px solid; }
        .cert-rendered .cert-corner.tr { top: 14px; right: 14px; border-top: 2px solid; border-right: 2px solid; }
        .cert-rendered .cert-corner.bl { bottom: 14px; left: 14px; border-bottom: 2px solid; border-left: 2px solid; }
        .cert-rendered .cert-corner.br { bottom: 14px; right: 14px; border-bottom: 2px solid; border-right: 2px solid; }

        .cert-rendered .cert-content { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: space-between; text-align: center; padding: 7% 8% 6%; }
        .cert-rendered .cert-kicker { font-size: clamp(8px, 1.2vw, 10px); letter-spacing: .16em; text-transform: uppercase; font-weight: 600; margin: 0 0 6px; }
        .cert-rendered .cert-title { font-size: clamp(14px, 2.4vw, 22px); font-weight: 700; margin: 0 0 8px; line-height: 1.15; }
        .cert-rendered .cert-name { font-size: clamp(12px, 2vw, 18px); font-weight: 600; margin: 0 0 6px; border-bottom: 1px solid; padding-bottom: 6px; min-width: 55%; }
        .cert-rendered .cert-body { font-size: clamp(8px, 1.1vw, 11px); line-height: 1.55; max-width: 84%; margin: 4px 0 4px; }
        .cert-rendered .cert-body b { font-weight: 700; }
        .cert-rendered .cert-date { font-size: clamp(7px, 0.95vw, 9px); margin: 0 0 6px; opacity: .75; }

        .cert-rendered .cert-footer-row { display: flex; justify-content: space-between; align-items: flex-end; width: 100%; margin-top: 6px; padding: 0 8%; gap: 24px; }
        .cert-rendered .cert-footer-col { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; flex: 1; max-width: 170px; }
        .cert-rendered .sig-slot-preview, .cert-rendered .stamp-slot-preview { height: clamp(20px, 3.5vw, 34px); display: flex; align-items: flex-end; justify-content: center; margin-bottom: 4px; position: relative; width: 100%; }
        .cert-rendered .sig-slot-preview img { max-height: 100%; max-width: 130px; object-fit: contain; }
        .cert-rendered .sig-slot-preview .sig-script, .cert-rendered .stamp-slot-preview .sig-script { font-family: "Dancing Script", cursive, Georgia, serif; font-weight: 700; font-size: clamp(13px, 2.1vw, 21px); line-height: 1; white-space: nowrap; }
        .cert-rendered .cert-sign-line { border-top: 1px solid; margin-bottom: 4px; width: 100%; }
        .cert-rendered .cert-sign-name { font-size: clamp(7.5px, 1vw, 10px); font-weight: 600; white-space: nowrap; }
        .cert-rendered .cert-sign-title { font-size: clamp(6px, 0.85vw, 8.5px); opacity: .75; white-space: nowrap; }

        
        /* THUMBNAIL MODE OVERRIDES */
        .cert-rendered.thumbnail-mode .cert-content { padding: 4% 5% 3%; }
        .cert-rendered.thumbnail-mode .cert-border { inset: 8px; }
        .cert-rendered.thumbnail-mode .cert-border::after { inset: 3px; }
        .cert-rendered.thumbnail-mode .cert-kicker { font-size: 7.5px; letter-spacing: .08em; margin: 0 0 2px; }
        .cert-rendered.thumbnail-mode .cert-title { font-size: 11px; font-weight: 700; margin: 0 0 2px; line-height: 1.2; max-height: 28px; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
        .cert-rendered.thumbnail-mode .cert-name { font-size: 10px; font-weight: 600; margin: 0 0 2px; padding-bottom: 2px; min-width: 50%; max-width: 85%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cert-rendered.thumbnail-mode .cert-body { font-size: 7.5px; line-height: 1.35; max-width: 90%; margin: 1px 0 2px; max-height: 22px; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
        .cert-rendered.thumbnail-mode .cert-date { font-size: 6.5px; margin: 0 0 2px; }
        .cert-rendered.thumbnail-mode .cert-footer-row { margin-top: 2px; padding: 0 2%; gap: 6px; }
        .cert-rendered.thumbnail-mode .sig-slot-preview, .cert-rendered.thumbnail-mode .stamp-slot-preview { height: 14px; margin-bottom: 1px; }
        .cert-rendered.thumbnail-mode .sig-slot-preview .sig-script, .cert-rendered.thumbnail-mode .stamp-slot-preview .sig-script { font-size: 10px; }
        .cert-rendered.thumbnail-mode .cert-sign-line { margin-bottom: 2px; }
        .cert-rendered.thumbnail-mode .cert-sign-name { font-size: 7px; }
        .cert-rendered.thumbnail-mode .cert-sign-title { font-size: 5.5px; }
        .cert-rendered.thumbnail-mode .cert-stamp { width: 34px; height: 34px; top: 42%; left: 50%; }

        .cert-rendered .cert-stamp { position: absolute; top: 40%; left: 50%; transform: translate(-50%, -50%) rotate(-14deg); width: clamp(52px, 9vw, 78px); height: clamp(52px, 9vw, 78px); opacity: 0; mix-blend-mode: multiply; transition: opacity .2s; pointer-events: none; z-index: 30; }
        .cert-rendered .cert-stamp.show { opacity: .88; }
        .cert-rendered .cert-stamp svg { width: 100%; height: 100%; }

        /* THEME Classic */
        .cert-rendered.theme-classic { background: #FFFDF8; }
        .cert-rendered.theme-classic .cert-border { border: 1.5px solid #B4740B; }
        .cert-rendered.theme-classic .cert-border::after { border: 0.5px solid #B4740B; opacity: .5; }
        .cert-rendered.theme-classic .cert-kicker, .cert-rendered.theme-classic .cert-date { color: #B4740B; }
        .cert-rendered.theme-classic .cert-title { font-family: "Cormorant Garamond", Georgia, serif; color: #22262F; }
        .cert-rendered.theme-classic .cert-name { font-family: "Cormorant Garamond", Georgia, serif; color: #B4740B; border-color: #CBD5E1; }
        .cert-rendered.theme-classic .cert-body { color: #4B5060; }
        .cert-rendered.theme-classic .cert-body b { color: #22262F; }
        .cert-rendered.theme-classic .cert-sign-line { border-color: #94A3B8; }
        .cert-rendered.theme-classic .cert-sign-name { color: #22262F; }
        .cert-rendered.theme-classic .cert-sign-title { color: #64748B; }
        .cert-rendered.theme-classic .sig-slot-preview .sig-script, .cert-rendered.theme-classic .stamp-script { color: #22262F; }

        /* THEME Modern */
        .cert-rendered.theme-modern { background: #FCFCFF; }
        .cert-rendered.theme-modern .cert-border { border: 1.5px solid #3D4EF2; }
        .cert-rendered.theme-modern .cert-border::after { display: none; }
        .cert-rendered.theme-modern .cert-kicker, .cert-rendered.theme-modern .cert-date { color: #3D4EF2; }
        .cert-rendered.theme-modern .cert-title { font-family: "Inter", sans-serif; font-weight: 800; color: #181C2A; letter-spacing: -.01em; }
        .cert-rendered.theme-modern .cert-name { font-family: "Inter", sans-serif; color: #3D4EF2; border-color: #CBD5E1; }
        .cert-rendered.theme-modern .cert-body { color: #4B5060; }
        .cert-rendered.theme-modern .cert-body b { color: #181C2A; }
        .cert-rendered.theme-modern .cert-sign-line { border-color: #94A3B8; }
        .cert-rendered.theme-modern .cert-sign-name { color: #181C2A; }
        .cert-rendered.theme-modern .cert-sign-title { color: #64748B; }
        .cert-rendered.theme-modern .sig-slot-preview .sig-script, .cert-rendered.theme-modern .stamp-script { color: #181C2A; }

        /* THEME Premium */
        .cert-rendered.theme-premium { background: radial-gradient(ellipse at 50% 30%, #1B4738, #0E2A22 75%); }
        .cert-rendered.theme-premium .cert-border { border: 1.5px solid #C9A227; }
        .cert-rendered.theme-premium .cert-border::after { border: 0.5px solid #C9A227; opacity: .6; }
        .cert-rendered.theme-premium .cert-corner { opacity: 1; border-color: #C9A227; }
        .cert-rendered.theme-premium .cert-kicker { color: #D9BE6B; letter-spacing: .22em; }
        .cert-rendered.theme-premium .cert-title { font-family: "Playfair Display", Georgia, serif; color: #F4EFDD; }
        .cert-rendered.theme-premium .cert-name { font-family: "Playfair Display", Georgia, serif; color: #E7C766; border-color: rgba(231,199,102,.4); }
        .cert-rendered.theme-premium .cert-body { color: #CBD6CE; }
        .cert-rendered.theme-premium .cert-body b { color: #F4EFDD; }
        .cert-rendered.theme-premium .cert-date { color: #D9BE6B; }
        .cert-rendered.theme-premium .cert-sign-line { border-color: rgba(231,199,102,.5); }
        .cert-rendered.theme-premium .cert-sign-name { color: #F4EFDD; }
        .cert-rendered.theme-premium .cert-sign-title { color: #9FB0A6; }
        .cert-rendered.theme-premium .sig-slot-preview .sig-script, .cert-rendered.theme-premium .stamp-script { color: #E7C766 !important; }
        .cert-rendered.theme-premium .sig-slot-preview img { filter: invert(1) brightness(1.6) sepia(0.8) hue-rotate(5deg); }
        .cert-rendered.theme-premium .cert-stamp { mix-blend-mode: screen !important; opacity: .95 !important; }
        .cert-rendered.theme-premium .cert-stamp svg circle.stamp-ink,
        .cert-rendered.theme-premium .cert-stamp svg path.stamp-ink { stroke: #E7C766 !important; fill: none !important; }
        .cert-rendered.theme-premium .cert-stamp svg text.stamp-ink { stroke: none !important; fill: #E7C766 !important; }

        /* THEME Mono */
        .cert-rendered.theme-mono { background: #FFFFFF; }
        .cert-rendered.theme-mono .cert-border { border: 1.5px solid #1B1F2A; }
        .cert-rendered.theme-mono .cert-border::after { display: none; }
        .cert-rendered.theme-mono .cert-kicker, .cert-rendered.theme-mono .cert-date { color: #64748B; }
        .cert-rendered.theme-mono .cert-title { font-family: "Inter", sans-serif; font-weight: 700; color: #1B1F2A; }
        .cert-rendered.theme-mono .cert-name { font-family: "Inter", sans-serif; color: #1B1F2A; border-color: #1B1F2A; }
        .cert-rendered.theme-mono .cert-body { color: #4B5060; }
        .cert-rendered.theme-mono .cert-body b { color: #1B1F2A; }
        .cert-rendered.theme-mono .cert-sign-line { border-color: #1B1F2A; }
        .cert-rendered.theme-mono .cert-sign-name { color: #1B1F2A; }
        .cert-rendered.theme-mono .cert-sign-title { color: #64748B; }
        .cert-rendered.theme-mono .sig-slot-preview .sig-script, .cert-rendered.theme-mono .stamp-script { color: #1B1F2A; }
      `}</style>

      <div className={`cert-rendered ${theme} ${thumbnailMode ? "thumbnail-mode" : ""}`}>
        <div className="cert-border"></div>
        <div className="cert-corner tl"></div>
        <div className="cert-corner tr"></div>
        <div className="cert-corner bl"></div>
        <div className="cert-corner br"></div>

        <div className="cert-content">
          <p className="cert-kicker">{kicker}</p>
          <h2 className="cert-title">{certTitle}</h2>
          <p className="cert-name">{studentName}</p>
          <p
            className="cert-body"
            dangerouslySetInnerHTML={{ __html: bodyText }}
          />
          <p className="cert-date">{formatDateVN(issueDate)}</p>

          <div className="cert-footer-row">
            {/* LEFT COLUMN: Chữ ký Giám đốc */}
            <div className="cert-footer-col left-col">
              <div className="sig-slot-preview">
                {signatureImg ? (
                  <img src={signatureImg} alt="Chữ ký" />
                ) : (
                  <span className="sig-script">{signName}</span>
                )}
              </div>
              <div className="cert-sign-line"></div>
              <div className="cert-sign-name">{signName}</div>
              <div className="cert-sign-title">{signTitle}</div>
            </div>

            {/* RIGHT COLUMN: Mộc StudyHub đè lên chữ */}
            <div className="cert-footer-col right-col">
              <div className="stamp-slot-preview">
                <span className="sig-script stamp-script">StudyHub</span>
              </div>
              <div className="cert-sign-line"></div>
              <div className="cert-sign-name">StudyHub</div>
              <div className="cert-sign-title">Nền tảng đào tạo trực tuyến</div>

              {/* Mộc đỏ tròn StudyHub luôn hiển thị */}
              {showStamp && (
                <div className="cert-stamp show">
                  <svg viewBox="0 0 120 120">
                    <defs>
                      <path id="arcTop" d="M 14,60 A 46,46 0 1,1 106,60" fill="none" />
                      <path id="arcBottom" d="M 106,62 A 46,46 0 1,1 14,62" fill="none" />
                    </defs>
                    <circle className="stamp-ink" cx="60" cy="60" r="52" fill="none" stroke="#C23B3B" strokeWidth="2.5" />
                    <circle className="stamp-ink" cx="60" cy="60" r="43" fill="none" stroke="#C23B3B" strokeWidth="1" />
                    <text fontSize="9" fill="#C23B3B" letterSpacing="1.5" className="stamp-ink">
                      <textPath href="#arcTop" startOffset="50%" textAnchor="middle">
                        CÔNG TY STUDYHUB
                      </textPath>
                    </text>
                    <text fontSize="8" fill="#C23B3B" letterSpacing="1" className="stamp-ink">
                      <textPath href="#arcBottom" startOffset="50%" textAnchor="middle">
                        ĐÀO TẠO TRỰC TUYẾN
                      </textPath>
                    </text>
                    <text x="60" y="57" fontSize="17" fill="#C23B3B" textAnchor="middle" fontWeight="700" className="stamp-ink" fontFamily="Georgia, serif">
                      SH
                    </text>
                    <text x="60" y="72" fontSize="7.5" fill="#C23B3B" textAnchor="middle" className="stamp-ink">
                      ★ EST. 2024 ★
                    </text>
                  </svg>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Con dấu mộc đỏ ĐÃ THU HỒI / REVOKED nếu chứng nhận bị thu hồi */}
        {isRevoked && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30 overflow-hidden select-none">
            <div className="border-[3px] sm:border-[6px] border-rose-600/75 text-rose-600/80 font-black text-xl sm:text-4xl uppercase tracking-[0.2em] px-6 py-2 sm:px-10 sm:py-3.5 -rotate-12 rounded-xl sm:rounded-2xl shadow-2xl bg-white/40 backdrop-blur-[0.5px]">
              ĐÃ THU HỒI
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
