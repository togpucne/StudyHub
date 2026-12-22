import { useState, useEffect } from "react";
import {
  X,
  Save,
  Trash2,
  Plus,
  Layers,
  Loader2,
  Upload,
  Coins
} from "lucide-react";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import { cloudinaryService } from "@/services/course/cloudinary.service";
import { fieldService, FieldData } from "@/services/course/field.service";
import { quizService, QuizData } from "@/services/quiz/quiz.service";
import type { UdemyCourse, UdemySection } from "@/types";
import { toast } from "sonner";

interface TeacherCourseEditModalProps {
  course: UdemyCourse | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updated: UdemyCourse) => void;
}

export default function TeacherCourseEditModal({
  course,
  isOpen,
  onClose,
  onSuccess
}: TeacherCourseEditModalProps) {
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [dbFields, setDbFields] = useState<FieldData[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSubCategories, setSelectedSubCategories] = useState<string[]>([]);
  const [level, setLevel] = useState("Tất cả cấp độ");
  const [price, setPrice] = useState(399000);
  const [coin, setCoin] = useState(50);
  const [originalPrice, setOriginalPrice] = useState(1699000);
  const [thumbnail, setThumbnail] = useState("");
  const [previewVideoUrl, setPreviewVideoUrl] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"published" | "draft">("published");
  const [whatYouWillLearn, setWhatYouWillLearn] = useState<string[]>([]);
  const [newObjective, setNewObjective] = useState("");
  const [sections, setSections] = useState<UdemySection[]>([]);
  const [quizzes, setQuizzes] = useState<QuizData[]>([]);
  const [finalQuizId, setFinalQuizId] = useState("");
  const [finalQuizTitle, setFinalQuizTitle] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadingThumbnail, setUploadingThumbnail] = useState(false);

  const handleUploadThumbnail = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingThumbnail(true);
    try {
      const url = await cloudinaryService.uploadImage(file);
      setThumbnail(url);
      toast.success("Tải ảnh đại diện lên Cloudinary thành công!");
    } catch (err: any) {
      toast.error(err.message || "Tải ảnh lên Cloudinary thất bại.");
    } finally {
      setUploadingThumbnail(false);
      if (e.target) e.target.value = "";
    }
  };

  useEffect(() => {
    async function loadFields() {
      try {
        const data = await fieldService.getFields();
        setDbFields(data);
      } catch {
        console.error("Failed to load fields from DB");
      }
    }
    loadFields();
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    async function loadQuizzes() {
      try {
        const data = await quizService.getQuizzes();
        setQuizzes(data);
      } catch {
        console.error("Failed to load quizzes from DB");
      }
    }
    loadQuizzes();
  }, [isOpen]);

  useEffect(() => {
    if (course) {
      setTitle(course.title || "");
      setSubtitle(course.subtitle || "");
      const cats = course.category ? course.category.split(",").map((c) => c.trim()) : [];
      const subCats = course.subCategory ? course.subCategory.split(",").map((s) => s.trim()) : [];
      setSelectedCategories(cats);
      setSelectedSubCategories(subCats);
      setLevel(course.level || "Tất cả cấp độ");
      setPrice(course.price ?? 399000);
      setCoin(course.coin ?? 50);
      setOriginalPrice(course.originalPrice ?? 1699000);
      setThumbnail(course.thumbnail || "");
      setPreviewVideoUrl(course.previewVideoUrl || "");
      setDescription(course.description || "");
      setStatus(course.status === "draft" ? "draft" : "published");
      setWhatYouWillLearn(course.whatYouWillLearn || []);
      setSections(course.sections || []);
      setFinalQuizId((course as any).finalQuizId || "");
      setFinalQuizTitle((course as any).finalQuizTitle || "");
    }
  }, [course]);

  if (!isOpen || !course) return null;

  const handleAddObjective = () => {
    if (!newObjective.trim()) return;
    setWhatYouWillLearn([...whatYouWillLearn, newObjective.trim()]);
    setNewObjective("");
  };

  const handleRemoveObjective = (index: number) => {
    setWhatYouWillLearn(whatYouWillLearn.filter((_, i) => i !== index));
  };

  const handleAddSection = () => {
    const newSec: UdemySection = {
      id: `sec-${Date.now()}`,
      title: `Phần ${sections.length + 1}: Nội dung bài học mới`,
      order: sections.length + 1,
      lectures: [
        {
          id: `lec-${Date.now()}-1`,
          title: `${sections.length + 1}.1 Bài giảng mở đầu`,
          duration: "05:00",
          durationSeconds: 300,
          videoUrl: previewVideoUrl || "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
          type: "video",
          isPreview: false,
          completed: false,
          resources: []
        }
      ]
    };
    setSections([...sections, newSec]);
  };

  const handleRemoveSection = (secId: string) => {
    if (sections.length <= 1) {
      toast.error("Khóa học cần có ít nhất 1 chương học!");
      return;
    }
    setSections(sections.filter((s) => s.id !== secId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Vui lòng nhập tên khóa học!");
      return;
    }

    if (!finalQuizId.trim()) {
      toast.error("Khóa học phải có ít nhất 1 bài tập / bài thi cuối kỳ!");
      return;
    }

    try {
      setIsSubmitting(true);
      const matchedFieldIds: string[] = dbFields
        .filter((f) => selectedCategories.includes(f.name) || (f._id && selectedCategories.includes(f._id)))
        .map((f) => f._id)
        .filter((id): id is string => Boolean(id));

      const payload: Partial<UdemyCourse> & { finalQuizId?: string; finalQuizTitle?: string } = {
        title,
        subtitle,
        category: selectedCategories.join(", ") || "Phát triển Web",
        subCategory: selectedSubCategories.join(", ") || "",
        fieldIds: matchedFieldIds,
        level,
        price: Number(price),
        coin: Number(coin),
        originalPrice: Number(originalPrice),
        thumbnail,
        previewVideoUrl,
        description,
        status,
        whatYouWillLearn,
        sections,
        finalQuizId,
        finalQuizTitle
      };

      const updated = await udemyCourseService.updateCourse(course.id, payload);
      toast.success("Cập nhật thông tin khóa học thành công!");
      onSuccess(updated);
      onClose();
    } catch (err: any) {
      toast.error(err.message || "Lỗi khi cập nhật khóa học!");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-purple-50 text-[#5624d0] flex items-center justify-center">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Chỉnh sửa Khóa học: {course.title}
              </h3>
              <p className="text-[11px] text-slate-500">
                Cập nhật thông tin xuất bản, nội dung bài giảng và định giá
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="h-8 w-8 rounded-lg hover:bg-slate-200 text-slate-500 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Body Scrollable */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
          {/* Row 1: Title & Subtitle */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                Tiêu đề khóa học *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full text-xs bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 focus:bg-white focus:ring-2 focus:ring-[#5624d0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                Phụ đề ngắn gọn
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full text-xs bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 focus:bg-white focus:ring-2 focus:ring-[#5624d0] focus:outline-none"
              />
            </div>
          </div>

          {/* Row 2: Level, Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                Trình độ học viên
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full text-xs bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 focus:bg-white focus:ring-2 focus:ring-[#5624d0] focus:outline-none"
              >
                <option value="Tất cả cấp độ">Tất cả cấp độ</option>
                <option value="Sơ cấp">Sơ cấp</option>
                <option value="Trung cấp">Trung cấp</option>
                <option value="Nâng cao">Nâng cao</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                Trạng thái xuất bản
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as "published" | "draft")}
                className="w-full text-xs bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 focus:bg-white focus:ring-2 focus:ring-[#5624d0] focus:outline-none font-bold"
              >
                <option value="published">Đã xuất bản (Công khai)</option>
                <option value="draft">Bản nháp (Riêng tư)</option>
              </select>
            </div>
          </div>

          {/* Multi-Select Lĩnh vực */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <label className="block text-xs font-bold text-slate-800">
              Lĩnh vực đào tạo (Chọn 1 hoặc nhiều lĩnh vực) *
            </label>
            <div className="flex flex-wrap gap-2">
              {dbFields.map((f) => {
                const isSelected = selectedCategories.includes(f.name);
                return (
                  <button
                    key={f._id || f.name}
                    type="button"
                    onClick={() => {
                      if (isSelected) {
                        setSelectedCategories(selectedCategories.filter((c) => c !== f.name));
                      } else {
                        setSelectedCategories([...selectedCategories, f.name]);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                      isSelected
                        ? "bg-[#0056D2] text-white border-[#0056D2] shadow-xs"
                        : "bg-slate-50 text-slate-700 border-slate-300 hover:bg-white"
                    }`}
                  >
                    {isSelected ? "✓ " : "+ "}{f.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sub-categories */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <label className="block text-xs font-bold text-slate-800">
              Thể loại con / Chuyên ngành chi tiết
            </label>
            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2.5 bg-slate-50 rounded-xl border border-slate-200">
              {dbFields
                .filter((f) => selectedCategories.includes(f.name))
                .flatMap((f) => (f.description ? f.description.split(",").map((s) => s.trim()) : [f.name]))
                .map((sub: string) => {
                  const isSubSelected = selectedSubCategories.includes(sub);
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => {
                        if (isSubSelected) {
                          setSelectedSubCategories(selectedSubCategories.filter((s) => s !== sub));
                        } else {
                          setSelectedSubCategories([...selectedSubCategories, sub]);
                        }
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer border ${
                        isSubSelected
                          ? "bg-[#0056D2]/15 text-[#0056D2] border-[#0056D2]/40 font-bold"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {isSubSelected ? "✓ " : ""}{sub}
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Row 3: Pricing & Coin */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-purple-50/50 p-4 rounded-xl border border-purple-100">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                Giá bán ưu đãi (VNĐ)
              </label>
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                min={0}
                step={10000}
                className="w-full text-xs bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-[#5624d0] focus:outline-none font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5 flex items-center gap-1">
                <Coins size={13} className="text-amber-500" />
                <span>Coin thưởng</span>
              </label>
              <input
                type="number"
                value={coin}
                onChange={(e) => setCoin(Math.max(0, Number(e.target.value)))}
                min={0}
                className="w-full text-xs bg-white border border-amber-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-none font-bold text-amber-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                Giá gốc ban đầu (VNĐ)
              </label>
              <input
                type="number"
                value={originalPrice}
                onChange={(e) => setOriginalPrice(Number(e.target.value))}
                min={0}
                step={10000}
                className="w-full text-xs bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-[#5624d0] focus:outline-none text-slate-500"
              />
            </div>
          </div>

          {/* Row 4: Thumbnail & Video Preview */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                Link ảnh đại diện (Thumbnail URL)
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={thumbnail}
                  onChange={(e) => setThumbnail(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 text-xs bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 focus:bg-white focus:ring-2 focus:ring-[#5624d0] focus:outline-none"
                />
                <label className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer shrink-0 inline-flex items-center gap-1.5 justify-center min-w-[110px]">
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleUploadThumbnail}
                    disabled={uploadingThumbnail}
                  />
                  {uploadingThumbnail ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Đang tải...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-3.5 w-3.5" />
                      <span>Tải file</span>
                    </>
                  )}
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                Link video giới thiệu (MP4/HLS)
              </label>
              <input
                type="url"
                value={previewVideoUrl}
                onChange={(e) => setPreviewVideoUrl(e.target.value)}
                placeholder="https://..."
                className="w-full text-xs bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 focus:bg-white focus:ring-2 focus:ring-[#5624d0] focus:outline-none"
              />
            </div>
          </div>

          {/* Row 5: Description */}
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">
              Mô tả chi tiết khóa học
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-300 rounded-xl p-3.5 focus:bg-white focus:ring-2 focus:ring-[#5624d0] focus:outline-none"
            />
          </div>

          {/* Row 6: Learning Objectives */}
          <div className="space-y-3">
            <label className="block text-xs font-bold text-slate-800">
              Mục tiêu học tập (Học viên sẽ học được gì?)
            </label>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Thêm mục tiêu học tập mới..."
                value={newObjective}
                onChange={(e) => setNewObjective(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddObjective();
                  }
                }}
                className="flex-1 text-xs bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 focus:bg-white focus:ring-2 focus:ring-[#5624d0] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddObjective}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Thêm
              </button>
            </div>

            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {whatYouWillLearn.map((obj, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700"
                >
                  <span className="line-clamp-1">✓ {obj}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveObjective(i)}
                    className="text-slate-400 hover:text-rose-600 transition-colors p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Row 7: Final Exam / Assignment (Required) */}
          <div className={`space-y-2 p-4 rounded-xl border ${finalQuizId ? "bg-slate-50 border-slate-200" : "bg-amber-50/50 border-amber-300"}`}>
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-800">
                Bài tập / Bài thi cuối kỳ <span className="text-rose-600">*</span>
              </label>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                  finalQuizId
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }`}
              >
                {finalQuizId ? "Đã chọn" : "Bắt buộc"}
              </span>
            </div>
            <select
              value={finalQuizId}
              onChange={(e) => {
                const val = e.target.value;
                setFinalQuizId(val);
                const found = quizzes.find((q) => q._id === val);
                setFinalQuizTitle(found ? found.title : "");
              }}
              className="w-full text-xs bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-[#0056D2] focus:outline-none font-semibold cursor-pointer"
            >
              <option value="">-- Chọn bài tập / bài thi cuối kỳ --</option>
              {quizzes
                .filter((q) => {
                  if (q._id === finalQuizId) return true;
                  return !sections.some((sec) =>
                    sec.lectures.some((lec) => lec.quizId === q._id)
                  );
                })
                .map((q) => (
                  <option key={q._id} value={q._id}>
                    {q.title} ({q.quiz_type === "essay" ? "Tự luận" : q.quiz_type === "project" ? "Đồ án" : "Trắc nghiệm"})
                  </option>
                ))}
            </select>
          </div>

          {/* Row 8: Sections & Lectures management */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-[#5624d0]" />
                Quản lý chương & bài giảng ({sections.length} phần)
              </label>
              <button
                type="button"
                onClick={handleAddSection}
                className="text-xs font-bold text-[#5624d0] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Thêm phần mới
              </button>
            </div>

            <div className="space-y-2.5 max-h-48 overflow-y-auto">
              {sections.map((sec, idx) => (
                <div
                  key={sec.id}
                  className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={sec.title}
                      onChange={(e) => {
                        const updated = [...sections];
                        updated[idx].title = e.target.value;
                        setSections(updated);
                      }}
                      className="flex-1 text-xs font-bold bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 focus:ring-2 focus:ring-[#5624d0]"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveSection(sec.id)}
                      className="text-slate-400 hover:text-rose-600 p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="text-[11px] text-slate-500 pl-1">
                    Gồm {sec.lectures.length} bài giảng video
                  </div>
                </div>
              ))}
            </div>
          </div>
        </form>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-3 bg-slate-50/80">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-200/60 rounded-xl transition-colors cursor-pointer"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#5624d0] hover:bg-[#461da8] text-white rounded-xl text-xs font-bold shadow-md shadow-purple-500/20 transition-all disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {isSubmitting ? "Đang lưu..." : "Lưu thay đổi"}
          </button>
        </div>
      </div>
    </div>
  );
}
