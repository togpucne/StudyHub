import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { X, AlertCircle, Info, Coins } from "lucide-react";
import { FieldData } from "@/services/course/field.service";
import { examEventService, ExamEventData } from "@/services/quiz/examEvent.service";
import { toast } from "sonner";

interface EventFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  eventToEdit?: ExamEventData | null;
  fieldsList: FieldData[];
}

function formatDateForInput(dateStr?: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export default function EventFormModal({
  isOpen,
  onClose,
  onSuccess,
  eventToEdit,
  fieldsList,
}: EventFormModalProps) {
  const isEdit = !!eventToEdit;

  const [eventName, setEventName] = useState("");
  const [eventType, setEventType] = useState<"Tháng" | "Quý" | "Năm">("Tháng");
  const [eventMonth, setEventMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const [eventPeriod, setEventPeriod] = useState("");
  const [selectedFieldNames, setSelectedFieldNames] = useState<string[]>([]);
  const [rewardCoinTop1, setRewardCoinTop1] = useState<number>(0);
  const [teacherDeadline, setTeacherDeadline] = useState("");
  const [studentStart, setStudentStart] = useState("");
  const [studentEnd, setStudentEnd] = useState("");
  const [eventDuration, setEventDuration] = useState(60);
  const [eventNote, setEventNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Status & permissions check for edit
  const isOngoing = isEdit && eventToEdit?.status === "ongoing";
  const isCompletedOrCancelled = isEdit && (eventToEdit?.status === "completed" || eventToEdit?.status === "cancelled");
  const isLockedFull = isCompletedOrCancelled;
  const isLockedCore = isOngoing; // Cannot change name, fields, teacherDeadline, studentStart, duration

  useEffect(() => {
    if (eventToEdit) {
      setEventName(eventToEdit.name || "");
      setEventType(eventToEdit.type || "Tháng");
      setEventMonth(eventToEdit.month || "");
      setEventPeriod(eventToEdit.period || "");
      const fNames = (eventToEdit.fields || []).map((f) => f.name || (f as any).fieldName || "");
      setSelectedFieldNames(fNames);
      setRewardCoinTop1(eventToEdit.rewardCoinTop1 || 0);
      setTeacherDeadline(formatDateForInput(eventToEdit.teacherDeadline));
      setStudentStart(formatDateForInput(eventToEdit.studentStart));
      setStudentEnd(formatDateForInput(eventToEdit.studentEnd));
      setEventDuration(eventToEdit.duration || 60);
      setEventNote(eventToEdit.note || "");
    } else {
      setEventName("");
      setEventType("Tháng");
      const d = new Date(Date.now() + 7 * 86400000);
      const mStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      setEventMonth(mStr);
      setEventPeriod(`${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`);
      if (fieldsList.length > 0) {
        setSelectedFieldNames(fieldsList.map((f) => f.name));
      } else {
        setSelectedFieldNames([]);
      }
      setRewardCoinTop1(0);
      
      const dTeacher = new Date(Date.now() + 3 * 86400000);
      setTeacherDeadline(formatDateForInput(dTeacher.toISOString()));
      setStudentStart(`${mStr}T08:00`);
      
      const dEnd = new Date(d.getTime() + 2 * 86400000);
      const endStr = `${dEnd.getFullYear()}-${String(dEnd.getMonth() + 1).padStart(2, "0")}-${String(dEnd.getDate()).padStart(2, "0")}`;
      setStudentEnd(`${endStr}T23:59`);
      
      setEventDuration(60);
      setEventNote("");
    }
  }, [eventToEdit, isOpen, fieldsList]);

  if (!isOpen) return null;

  const toggleFieldSelection = (fieldName: string) => {
    if (isLockedCore || isLockedFull) return;
    setSelectedFieldNames((prev) =>
      prev.includes(fieldName) ? prev.filter((name) => name !== fieldName) : [...prev, fieldName]
    );
  };

  const selectAllFields = () => {
    if (isLockedCore || isLockedFull) return;
    setSelectedFieldNames(fieldsList.map((f) => f.name));
  };

  const clearAllFields = () => {
    if (isLockedCore || isLockedFull) return;
    setSelectedFieldNames([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!eventName.trim()) {
      toast.error("Vui lòng nhập tên sự kiện");
      return;
    }

    if (!isLockedCore && !isLockedFull && selectedFieldNames.length === 0) {
      toast.error("Vui lòng chọn ít nhất một lĩnh vực cho sự kiện");
      return;
    }

    if (!eventDuration || eventDuration <= 0) {
      toast.error("Vui lòng nhập thời lượng làm bài hợp lệ");
      return;
    }

    // Date validations
    const dTeacher = teacherDeadline ? new Date(teacherDeadline) : null;
    const dStart = studentStart ? new Date(studentStart) : null;
    const dEnd = studentEnd ? new Date(studentEnd) : null;

    if (!dTeacher || isNaN(dTeacher.getTime())) {
      toast.error("Vui lòng chọn hạn giảng viên nộp đề hợp lệ");
      return;
    }
    if (!dStart || isNaN(dStart.getTime())) {
      toast.error("Vui lòng chọn thời gian mở thi học viên hợp lệ");
      return;
    }
    if (!dEnd || isNaN(dEnd.getTime())) {
      toast.error("Vui lòng chọn thời gian kết thúc kỳ thi hợp lệ");
      return;
    }

    // 1. Ràng buộc: Hạn nộp đề GV > Hiện tại (khi tạo mới hoặc sửa sự kiện chưa diễn ra)
    const now = new Date();
    if (!isEdit && dTeacher.getTime() <= now.getTime()) {
      toast.error("Hạn GV nộp đề phải lớn hơn thời gian hiện tại");
      return;
    }

    // 2. Ràng buộc: Mở thi học viên > Hạn nộp đề GV
    if (dStart.getTime() <= dTeacher.getTime()) {
      toast.error("Thời gian mở thi cho học viên phải sau hạn GV nộp đề");
      return;
    }

    // 3. Ràng buộc: Kết thúc kỳ thi > Mở thi học viên
    if (dEnd.getTime() <= dStart.getTime()) {
      toast.error("Thời gian kết thúc kỳ thi phải sau thời gian mở thi cho học viên");
      return;
    }

    const diffMinutes = (dEnd.getTime() - dStart.getTime()) / (1000 * 60);
    if (diffMinutes < eventDuration) {
      toast.error(`Khoảng thời gian mở thi (${Math.round(diffMinutes)} phút) phải lớn hơn hoặc bằng thời lượng làm bài (${eventDuration} phút)`);
      return;
    }

    if (!isLockedCore && !isLockedFull && (!rewardCoinTop1 || Number(rewardCoinTop1) <= 0)) {
      toast.error("Vui lòng nhập số coin thưởng cho Top 1 (lớn hơn 0)");
      return;
    }

    if (isOngoing && eventToEdit?.studentEnd) {
      const oldEnd = new Date(eventToEdit.studentEnd);
      if (dEnd.getTime() < oldEnd.getTime()) {
        toast.error("Khi gia hạn sự kiện đang diễn ra, thời gian kết thúc mới phải sau thời gian kết thúc hiện tại");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const payload: Partial<ExamEventData> = {
        name: eventName.trim(),
        type: eventType,
        month: eventMonth,
        period: eventPeriod || `Tháng ${eventMonth}`,
        fields: selectedFieldNames.map((name) => {
          const fieldObj = fieldsList.find((f) => f.name === name);
          return {
            name,
            fieldId: fieldObj?._id,
            description: fieldObj?.description || "",
          };
        }),
        teacherDeadline: dTeacher.toISOString(),
        studentStart: dStart.toISOString(),
        studentEnd: dEnd.toISOString(),
        duration: eventDuration,
        rewardCoinTop1: Number(rewardCoinTop1) || 0,
        note: eventNote,
      };

      if (isEdit && eventToEdit?._id) {
        const res = await examEventService.updateExamEvent(eventToEdit._id, payload);
        if (res.success) {
          toast.success(res.message || "Cập nhật sự kiện thành công!");
          onSuccess();
          onClose();
        } else {
          toast.error(res.message || "Cập nhật sự kiện thất bại");
        }
      } else {
        const res = await examEventService.createExamEvent(payload);
        if (res.success || res.event || res.data) {
          toast.success("Tạo sự kiện thành công!");
          onSuccess();
          onClose();
        } else {
          toast.error(res.message || "Tạo sự kiện thất bại");
        }
      }
    } catch (err: any) {
      toast.error(err.message || "Có lỗi xảy ra khi lưu sự kiện");
    } finally {
      setIsSubmitting(false);
    }
  };

  const coinTop1Num = Math.max(0, Number(rewardCoinTop1) || 0);
  const coinTop2Num = Math.round(coinTop1Num * 0.7);
  const coinTop3Num = Math.round(coinTop1Num * 0.5);

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[100] flex items-center justify-center p-4 font-sans cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white rounded-[7px] shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150 cursor-default"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {isEdit ? "Chỉnh sửa sự kiện kiểm tra" : "Tạo sự kiện kiểm tra mới"}
            </h3>
            <p className="text-xs text-slate-500 font-normal">
              {isEdit
                ? `Cập nhật thông tin cấu hình cho kỳ thi (${eventToEdit?.name})`
                : "Thiết lập sự kiện và chọn các lĩnh vực tham gia"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-[7px] hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* State Notice Banner */}
        {isOngoing && (
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 flex items-center gap-2 text-xs text-amber-800 font-medium">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Sự kiện <strong>Đang diễn ra</strong>. Bạn chỉ có thể cập nhật ghi chú hoặc <strong>gia hạn thêm thời gian kết thúc</strong>.</span>
          </div>
        )}
        {isCompletedOrCancelled && (
          <div className="bg-slate-100 border-b border-slate-200 px-6 py-2.5 flex items-center gap-2 text-xs text-slate-700 font-medium">
            <Info className="w-4 h-4 text-slate-500 shrink-0" />
            <span>Sự kiện <strong>{eventToEdit?.status === "cancelled" ? "Đã hủy" : "Đã kết thúc"}</strong>. Chỉ cho phép chỉnh sửa ghi chú lưu trữ.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">
              Tên sự kiện <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
              disabled={isLockedCore || isLockedFull}
              placeholder="Ví dụ: Đề thi Tháng 10/2026"
              className="w-full bg-white border border-slate-200 rounded-[7px] px-3 py-2 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all font-medium disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Loại sự kiện</label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value as any)}
                disabled={isLockedCore || isLockedFull}
                className="w-full h-9 rounded-[7px] px-3 text-xs font-semibold border border-slate-200 bg-white outline-none cursor-pointer disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
              >
                <option value="Tháng">Tháng</option>
                <option value="Quý">Quý</option>
                <option value="Năm">Năm</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Ngày áp dụng</label>
              <input
                type="date"
                value={eventMonth}
                disabled={isLockedCore || isLockedFull}
                onChange={(e) => {
                  const val = e.target.value;
                  setEventMonth(val);
                  const parts = val.split("-");
                  if (parts.length === 3) {
                    const [y, m, d] = parts;
                    setEventPeriod(`${d}/${m}/${y}`);
                  } else if (parts.length === 2) {
                    const [y, m] = parts;
                    setEventPeriod(`Tháng ${m}/${y}`);
                  } else {
                    setEventPeriod(val);
                  }

                  if (val && !isLockedCore && !isLockedFull) {
                    const timeStart = studentStart && studentStart.includes("T") ? studentStart.split("T")[1] : "08:00";
                    const newStart = `${val}T${timeStart}`;
                    setStudentStart(newStart);

                    const timeEnd = studentEnd && studentEnd.includes("T") ? studentEnd.split("T")[1] : "23:59";
                    const dStart = new Date(newStart);
                    const curEnd = studentEnd ? new Date(studentEnd) : null;
                    if (!curEnd || curEnd.getTime() <= dStart.getTime()) {
                      const dEnd = new Date(dStart.getTime() + 2 * 86400000);
                      const endStr = `${dEnd.getFullYear()}-${String(dEnd.getMonth() + 1).padStart(2, "0")}-${String(dEnd.getDate()).padStart(2, "0")}`;
                      setStudentEnd(`${endStr}T${timeEnd}`);
                    }
                  }
                }}
                className="w-full h-9 bg-white border border-slate-200 rounded-[7px] px-3 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all font-medium cursor-pointer disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Thời lượng thi (phút) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                value={eventDuration}
                disabled={isLockedCore || isLockedFull}
                onChange={(e) => setEventDuration(Number(e.target.value))}
                min={5}
                required
                className="w-full h-9 bg-white border border-slate-200 rounded-[7px] px-3 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all font-medium disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
              />
            </div>
          </div>

          {/* ── Multi-select Fields ── */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700">
                Chọn các lĩnh vực thuộc sự kiện <span className="text-red-500">*</span> ({selectedFieldNames.length} đã chọn)
              </label>
              {!isLockedCore && !isLockedFull && (
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={selectAllFields}
                    className="text-[#0056D2] hover:underline font-semibold cursor-pointer"
                  >
                    Chọn tất cả
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={clearAllFields}
                    className="text-slate-500 hover:underline font-semibold cursor-pointer"
                  >
                    Bỏ chọn hết
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 bg-slate-50/70 border border-slate-200 rounded-[7px] max-h-44 overflow-y-auto">
              {fieldsList.length === 0 ? (
                <div className="col-span-2 text-center text-xs text-slate-400 py-3">
                  Đang tải danh sách lĩnh vực...
                </div>
              ) : (
                fieldsList.map((f) => {
                  const isChecked = selectedFieldNames.includes(f.name);
                  return (
                    <label
                      key={f._id}
                      className={`flex items-center gap-2.5 p-2 rounded-[7px] border text-xs transition-colors ${
                        isLockedCore || isLockedFull ? "cursor-not-allowed opacity-80" : "cursor-pointer"
                      } ${
                        isChecked
                          ? "bg-blue-50/60 border-blue-200 text-[#0056D2] font-bold"
                          : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100/50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={isLockedCore || isLockedFull}
                        onChange={() => toggleFieldSelection(f.name)}
                        className="rounded text-[#0056D2] focus:ring-0 cursor-pointer h-3.5 w-3.5 disabled:cursor-not-allowed"
                      />
                      <span className="truncate">{f.name}</span>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          {/* ── Timelines ── */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Hạn GV nộp đề <span className="text-red-500">*</span>
              </label>
              <input
                type="datetime-local"
                value={teacherDeadline}
                min={!isEdit ? formatDateForInput(new Date().toISOString()) : undefined}
                disabled={isLockedCore || isLockedFull}
                onChange={(e) => setTeacherDeadline(e.target.value)}
                className="w-full h-9 bg-white border border-slate-200 rounded-[7px] px-3 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all font-medium disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Mở thi học viên <span className="text-red-500">*</span>
              </label>
              <input
                type="datetime-local"
                value={studentStart}
                min={teacherDeadline || (!isEdit ? formatDateForInput(new Date().toISOString()) : undefined)}
                disabled={isLockedCore || isLockedFull}
                onChange={(e) => {
                  const val = e.target.value;
                  setStudentStart(val);
                  if (val && val.includes("T")) {
                    const datePart = val.split("T")[0];
                    setEventMonth(datePart);
                    const parts = datePart.split("-");
                    if (parts.length === 3) {
                      setEventPeriod(`${parts[2]}/${parts[1]}/${parts[0]}`);
                    }
                  }
                }}
                className="w-full h-9 bg-white border border-slate-200 rounded-[7px] px-3 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all font-medium disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Kết thúc kỳ thi <span className="text-red-500">*</span> {isOngoing && <span className="text-[#0056D2] font-extrabold">(Gia hạn)</span>}
              </label>
              <input
                type="datetime-local"
                value={studentEnd}
                min={studentStart || teacherDeadline || (!isEdit ? formatDateForInput(new Date().toISOString()) : undefined)}
                disabled={isLockedFull}
                onChange={(e) => setStudentEnd(e.target.value)}
                className="w-full h-9 bg-white border border-slate-200 rounded-[7px] px-3 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all font-medium disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                required
              />
            </div>
          </div>

          {/* ── Thưởng Coin ── */}
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700">
                Thưởng Coin <span className="text-red-500">*</span>
              </label>
              <span className="text-[11px] text-slate-400 font-medium">Tự động nhận khi đóng đề</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <div className="sm:col-span-1">
                <input
                  type="number"
                  min={1}
                  step={1}
                  required
                  value={rewardCoinTop1 === 0 ? "" : rewardCoinTop1}
                  onChange={(e) => setRewardCoinTop1(Math.max(0, Number(e.target.value) || 0))}
                  disabled={isLockedCore || isLockedFull}
                  placeholder="Nhập coin Top 1..."
                  className="w-full h-9 bg-white border border-slate-200 rounded-[7px] px-3 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all font-semibold disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>
              <div className="sm:col-span-3 grid grid-cols-3 gap-2">
                <div className="h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-[7px] flex items-center justify-between text-xs">
                  <span className="text-slate-500 text-[11px] font-medium">Top 1</span>
                  <span className="font-bold text-slate-900">{coinTop1Num.toLocaleString()} <span className="text-[10px] text-slate-400 font-normal">coin</span></span>
                </div>
                <div className="h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-[7px] flex items-center justify-between text-xs">
                  <span className="text-slate-500 text-[11px] font-medium">Top 2</span>
                  <span className="font-bold text-slate-900">{coinTop2Num.toLocaleString()} <span className="text-[10px] text-slate-400 font-normal">coin</span></span>
                </div>
                <div className="h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-[7px] flex items-center justify-between text-xs">
                  <span className="text-slate-500 text-[11px] font-medium">Top 3</span>
                  <span className="font-bold text-slate-900">{coinTop3Num.toLocaleString()} <span className="text-[10px] text-slate-400 font-normal">coin</span></span>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-1.5 pt-1">
            <label className="text-xs font-bold text-slate-700">Ghi chú sự kiện (tùy chọn)</label>
            <textarea
              rows={2}
              value={eventNote}
              onChange={(e) => setEventNote(e.target.value)}
              placeholder="Thông báo, quy định hoặc lưu ý chung cho toàn sự kiện..."
              className="w-full rounded-[7px] border border-slate-200 p-2.5 text-xs outline-none bg-white focus:ring-2 focus:ring-[#0056D2]"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 text-xs font-bold rounded-[7px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-all cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-9 px-5 bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold text-xs rounded-[7px] shadow-xs cursor-pointer disabled:opacity-50 transition-all"
            >
              {isSubmitting ? "Đang lưu..." : isEdit ? "Lưu thay đổi" : "Tạo sự kiện"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
