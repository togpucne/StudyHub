import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { certificateService } from "@/services/certificate/certificate.service";
import { CertificateFullRender } from "@/components/certificate/CertificateFullRender";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export default function AdminCertificateCreatePage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  // Theme selection: "theme-classic" | "theme-modern" | "theme-premium" | "theme-mono"
  const [theme, setTheme] = useState<string>("theme-classic");

  // Form fields
  const [title, setTitle] = useState<string>("Mẫu 1 - Phong cách Cổ điển");
  const [kicker, setKicker] = useState<string>("StudyHub trân trọng trao tặng");
  const [certTitle, setCertTitle] = useState<string>("Chứng chỉ hoàn thành lộ trình");
  const [bodyText, setBodyText] = useState<string>(
    "đã hoàn thành xuất sắc toàn bộ lộ trình <b>{Tên Lộ trình}</b>, đạt yêu cầu về kiến thức và kỹ năng theo chương trình đào tạo của StudyHub."
  );
  const [issueDate, setIssueDate] = useState<string>("2026-08-25");

  // Fixed signer & seal (mặc định bắt buộc có Giám đốc và Mộc tròn đỏ StudyHub)
  const signName = "Giám đốc";
  const signTitle = "Giám đốc đào tạo, StudyHub";

  const [status, setStatus] = useState<"active" | "inactive">("active");
  const [saving, setSaving] = useState<boolean>(false);
  const [loadingData, setLoadingData] = useState<boolean>(false);

  // Fetch certificate details if editing existing ID
  useEffect(() => {
    const certId = id;
    if (!certId) return;
    async function loadCert() {
      setLoadingData(true);
      try {
        const data = await certificateService.getCertificateById(certId as string);
        if (data) {
          setTitle(data.title || "");
          setTheme(data.template_id || "theme-classic");
          if (data.issue_date) setIssueDate(data.issue_date);
          if (data.status) setStatus(data.status === "inactive" ? "inactive" : "active");

          const adv = data.advanced_settings || {};
          if (adv.kicker) setKicker(adv.kicker);
          if (adv.cert_title) setCertTitle(adv.cert_title);
          if (adv.body_text) setBodyText(adv.body_text);
        }
      } catch (e) {
        console.error(e);
        toast.error("Không thể tải chi tiết mẫu chứng chỉ");
      } finally {
        setLoadingData(false);
      }
    }
    loadCert();
  }, [id]);

  const handleSave = async (targetStatus?: "active" | "inactive") => {
    if (!title.trim()) {
      toast.error("Vui lòng nhập tên mẫu chứng chỉ");
      return;
    }

    const saveStatus = targetStatus || status;
    setSaving(true);
    const payload = {
      title,
      template_id: theme,
      color_id: theme === "theme-premium" ? "gold" : theme === "theme-modern" ? "navy" : "classic",
      course_name: "Lộ trình Chuyên sâu",
      issue_date: issueDate,
      instructor_name: signName,
      status: saveStatus,
      type: "roadmap" as const,
      advanced_settings: {
        kicker,
        cert_title: certTitle,
        body_text: bodyText,
        sign_title: signTitle,
        show_stamp: true,
      },
    };

    try {
      if (id) {
        await certificateService.updateCertificate(id, payload);
        toast.success("Cập nhật mẫu chứng chỉ thành công!");
      } else {
        await certificateService.createCertificate(payload);
        toast.success("Tạo mới mẫu chứng chỉ thành công!");
      }
      navigate("/admin/certificates");
    } catch (e: any) {
      toast.error(e.message || "Không thể lưu mẫu chứng chỉ");
    } finally {
      setSaving(false);
    }
  };

  if (loadingData) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center p-8 text-xs font-semibold text-slate-500 font-sans">
        Đang nạp dữ liệu mẫu chứng chỉ...
      </div>
    );
  }

  // Object preview ảo để truyền vào CertificateFullRender
  const previewCertData = {
    title,
    template_id: theme,
    color_id: theme === "theme-premium" ? "gold" : theme === "theme-modern" ? "navy" : "classic",
    student_name: "Nguyễn Văn A",
    course_name: "Fullstack Web Developer",
    issue_date: issueDate,
    instructor_name: signName,
    advanced_settings: {
      kicker,
      cert_title: certTitle,
      body_text: bodyText,
      sign_title: signTitle,
      show_stamp: true,
    },
  };

  return (
    <div className="admin-cert-builder text-slate-900 bg-[#F6F7F9] min-h-screen font-sans">
      <style>{`
        .admin-cert-builder {
          --ink:#1B1F2A; --ink-soft:#5B6270; --ink-faint:#9BA1AC;
          --line:#E4E6EA; --line-strong:#CBCED5;
          --bg:#F6F7F9; --card:#FFFFFF;
          --primary:#0056D2; --primary-dark:#0046b0;
          --font: "Inter", -apple-system, BlinkMacSystemFont, sans-serif;
        }

        .wrap { max-width: 1200px; margin: 0 auto; padding: 24px 28px 60px; }
        .grid-layout { display: grid; grid-template-columns: minmax(0, 420px) minmax(0, 1fr); gap: 24px; align-items: start; }
        @media (max-width: 960px) { .grid-layout { grid-template-columns: 1fr; } }

        .form-card { background: var(--card); border: 1px solid var(--line); border-radius: 7px; padding: 20px 22px; }
        .section-label { font-size: 11.5px; font-weight: 700; color: var(--ink-faint); text-transform: uppercase; letter-spacing: .05em; margin: 0 0 14px; }
        .section-label:not(:first-child) { margin-top: 22px; padding-top: 18px; border-top: 1px solid var(--line); }
        .field { margin-bottom: 14px; }
        .field label { display: block; font-size: 12.5px; font-weight: 600; color: var(--ink-soft); margin-bottom: 6px; }
        .field input, .field select, .field textarea {
          width: 100%; border: 1px solid var(--line-strong); border-radius: 7px; padding: 9px 12px;
          font-size: 13px; font-family: var(--font); color: var(--ink); background: var(--card);
        }
        .field input:focus, .field select:focus, .field textarea:focus { outline: 2px solid var(--primary); outline-offset: 1px; border-color: var(--primary); }
        .field textarea { resize: vertical; min-height: 72px; }
        .field-hint { font-size: 11.5px; color: var(--ink-faint); margin-top: 5px; line-height: 1.45; }

        .theme-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 6px; }
        .theme-card { border: 1.5px solid var(--line); border-radius: 8px; padding: 8px; cursor: pointer; position: relative; transition: all .15s; }
        .theme-card.selected { border-color: var(--primary); box-shadow: 0 0 0 1px var(--primary); background: #F8FAFF; }
        .theme-swatch { height: 42px; border-radius: 6px; margin-bottom: 7px; }
        .theme-swatch.t-classic { background: linear-gradient(135deg,#FFFDF8,#F3E6C8); border: 1px solid #B4740B; }
        .theme-swatch.t-modern { background: linear-gradient(135deg,#F5F7FF,#E3E8FF); border: 1px solid #3D4EF2; }
        .theme-swatch.t-premium { background: linear-gradient(135deg,#0E2A22,#1E4638); border: 1px solid #C9A227; }
        .theme-swatch.t-mono { background: linear-gradient(135deg,#FFFFFF,#EDEDED); border: 1px solid #1B1F2A; }
        .theme-name { font-size: 12px; font-weight: 700; margin: 0; }
        .theme-tag { font-size: 10.5px; color: var(--ink-faint); margin: 1px 0 0; }
        .premium-flag { position: absolute; top: 6px; right: 6px; background: #C9A227; color: #1B1F2A; font-size: 9px; font-weight: 800; padding: 2px 6px; border-radius: 99px; letter-spacing: .02em; }

        .preview-col { position: sticky; top: 24px; }
        .preview-label { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
        .preview-label p { margin: 0; font-size: 13px; font-weight: 700; color: var(--ink); }
        .zoom-note { font-size: 11px; color: var(--ink-faint); }
      `}</style>

      <div className="wrap">
        {/* Topbar Banner có Nút Trở lại rõ ràng */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4 mb-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/admin/certificates")}
              className="p-2.5 rounded-[7px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold transition-all cursor-pointer shadow-2xs flex items-center gap-1.5 shrink-0"
              title="Trở lại danh sách chứng chỉ"
            >
              <ArrowLeft className="h-4 w-4 text-slate-600" />
              <span className="text-xs">Trở lại</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight whitespace-nowrap">
                  {id ? "Chỉnh sửa mẫu chứng chỉ" : "Tạo mẫu chứng chỉ"}
                </h1>
                <Select
                  value={status}
                  onValueChange={(val: "active" | "inactive") => setStatus(val)}
                >
                  <SelectTrigger
                    className={cn(
                      "h-7 w-auto shrink-0 text-xs font-bold px-2.5 rounded-[7px] border cursor-pointer outline-none transition shadow-2xs gap-1.5",
                      status === "active"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100/50"
                        : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200/50"
                    )}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-[7px] border border-slate-200 shadow-md p-1 min-w-[145px]">
                    <SelectItem
                      value="active"
                      className="text-xs font-semibold text-slate-700 rounded-[5px] cursor-pointer hover:bg-emerald-50 hover:text-emerald-700 focus:bg-emerald-50 focus:text-emerald-700"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        <span>Hoạt động</span>
                      </div>
                    </SelectItem>
                    <SelectItem
                      value="inactive"
                      className="text-xs font-semibold text-slate-700 rounded-[5px] cursor-pointer hover:bg-slate-100 hover:text-slate-800 focus:bg-slate-100 focus:text-slate-800"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-slate-400" />
                        <span>Ngừng hoạt động</span>
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                <span className="cursor-pointer hover:text-[#0056D2]" onClick={() => navigate("/admin/certificates")}>Chứng chỉ Lộ trình</span> / {id ? "Chỉnh sửa mẫu" : "Tạo mẫu mới"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              className="bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold py-2.5 px-5 rounded-[7px] text-xs shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
              onClick={() => handleSave()}
              disabled={saving}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{saving ? "Đang lưu..." : "Lưu mẫu chứng chỉ"}</span>
            </button>
          </div>
        </div>

        {/* Grid layout */}
        <div className="grid-layout">
          {/* FORM */}
          <div className="form-card">
            {/* Giao diện Template */}
            <p className="section-label">Giao diện phôi</p>
            <div className="theme-grid" id="theme-grid">
              <div
                className={`theme-card ${theme === "theme-classic" ? "selected" : ""}`}
                onClick={() => setTheme("theme-classic")}
              >
                <div className="theme-swatch t-classic"></div>
                <p className="theme-name">Cổ điển</p>
                <p className="theme-tag">Vàng đồng, viền hoa văn</p>
              </div>

              <div
                className={`theme-card ${theme === "theme-modern" ? "selected" : ""}`}
                onClick={() => setTheme("theme-modern")}
              >
                <div className="theme-swatch t-modern"></div>
                <p className="theme-name">Hiện đại</p>
                <p className="theme-tag">Navy, tối giản</p>
              </div>

              <div
                className={`theme-card ${theme === "theme-premium" ? "selected" : ""}`}
                onClick={() => setTheme("theme-premium")}
              >
                <span className="premium-flag">Cao cấp</span>
                <div className="theme-swatch t-premium"></div>
                <p className="theme-name">Cao cấp</p>
                <p className="theme-tag">Nền ngọc bích, ánh vàng</p>
              </div>

              <div
                className={`theme-card ${theme === "theme-mono" ? "selected" : ""}`}
                onClick={() => setTheme("theme-mono")}
              >
                <div className="theme-swatch t-mono"></div>
                <p className="theme-name">Tối giản</p>
                <p className="theme-tag">Đen trắng, thanh lịch</p>
              </div>
            </div>
            <div className="field-hint">
              Mẫu phôi độc lập — bạn có thể áp dụng mẫu này cho bất kỳ Lộ trình học tập nào trong tab <strong>Lộ trình</strong>.
            </div>

            {/* Thông tin chung (Đã bỏ chọn Lộ trình áp dụng) */}
            <p className="section-label">Thông tin chung</p>
            <div className="field">
              <label>Tên mẫu chứng chỉ (nội bộ) *</label>
              <input
                type="text"
                placeholder="VD: Mẫu 1 - Phong cách Cổ điển (Classic Gold)..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <div className="field-hint">
                Tên dùng để quản lý và hiển thị trong danh sách lựa chọn của Quản trị viên.
              </div>
            </div>

            {/* Nội dung hiển thị */}
            <p className="section-label">Nội dung hiển thị</p>
            <div className="field">
              <label>Dòng nhỏ phía trên</label>
              <input
                type="text"
                value={kicker}
                onChange={(e) => setKicker(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Tiêu đề chứng chỉ</label>
              <input
                type="text"
                value={certTitle}
                onChange={(e) => setCertTitle(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Nội dung mô tả</label>
              <textarea
                rows={3}
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                placeholder="Nhập nội dung mô tả chứng chỉ (dùng {Tên Lộ trình} để hệ thống tự điền)..."
              />
              <div className="field-hint text-indigo-700 bg-indigo-50/70 p-2 rounded-[6px] border border-indigo-100 mt-1.5">
                💡 Từ khóa <strong>&#123;Tên Lộ trình&#125;</strong> sẽ tự động được thay thế bằng <strong>Tên Lộ trình Học tập</strong> thật khi bạn gán mẫu chứng chỉ này vào Lộ trình.
              </div>
            </div>
            <div className="field">
              <label>Ngày cấp (mẫu minh họa)</label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
              />
              <div className="field-hint">
                Hệ thống sẽ tự động điền ngày hoàn thành thực tế khi sinh viên hoàn thành đủ số khóa học của lộ trình.
              </div>
            </div>

            {/* Chữ ký & con dấu cố định (Không cần vẽ canvas hay upload) */}
            <p className="section-label">Chữ ký &amp; Con dấu (Mặc định)</p>
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-[7px] text-xs space-y-2 text-slate-600">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Người ký bằng:</span>
                <span className="font-bold text-slate-900">{signName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Chức danh:</span>
                <span className="font-bold text-slate-900">{signTitle}</span>
              </div>
              <div className="pt-2 border-t border-slate-200/80 flex items-center gap-1.5 text-emerald-700 font-semibold text-[11px]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>Mộc tròn đỏ StudyHub luôn được đóng bảo chứng cố định trên chứng chỉ.</span>
              </div>
            </div>
          </div>

          {/* PREVIEW */}
          <div className="preview-col space-y-3">
            <div className="preview-label">
              <p>Xem trước mẫu chứng chỉ</p>
              <span className="zoom-note">Tên học viên và ngày cấp sẽ thay bằng dữ liệu thật</span>
            </div>

            <div className="bg-white border border-slate-200 rounded-[7px] p-4 sm:p-5 shadow-2xs">
              <CertificateFullRender
                cert={previewCertData as any}
                roadmapTitle="Fullstack Web Developer"
              />
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500 justify-end">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span>Xem trước tự động cập nhật thời gian thực</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
