import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Layers, Calendar, Clock, CheckCircle2, ChevronRight, FileText, Search, X, RefreshCw, Coins } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { fieldService, FieldData } from "@/services/course/field.service";
import { examEventService, ExamEventData, EventFieldItem } from "@/services/quiz/examEvent.service";
import { toast } from "sonner";

export default function EventDetailPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();

  const [eventData, setEventData] = useState<ExamEventData | null>(null);
  const [fieldsList, setFieldsList] = useState<FieldData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Modal: Add fields to event
  const [isAddFieldModalOpen, setIsAddFieldModalOpen] = useState(false);
  const [selectedFieldNamesToAdd, setSelectedFieldNamesToAdd] = useState<string[]>([]);
  const [isSubmittingAdd, setIsSubmittingAdd] = useState(false);

  const fetchEventDetail = async () => {
    if (!eventId) return;
    setLoading(true);
    try {
      const data = await examEventService.getExamEventById(eventId);
      if (data) {
        setEventData(data);
      } else {
        toast.error("Không tìm thấy thông tin sự kiện");
      }
    } catch {
      toast.error("Có lỗi khi tải thông tin sự kiện");
    } finally {
      setLoading(false);
    }
  };

  const fetchAvailableFields = async () => {
    try {
      const list = await fieldService.getFields();
      setFieldsList(list);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchEventDetail();
    fetchAvailableFields();
  }, [eventId]);

  // Fields already in this event
  const existingFieldNames = useMemo(() => {
    return (eventData?.fields || []).map((f) => f.name);
  }, [eventData]);

  // Available fields to add (not yet in this event)
  const unassignedFields = useMemo(() => {
    return fieldsList.filter((f) => !existingFieldNames.includes(f.name));
  }, [fieldsList, existingFieldNames]);

  const handleAddFields = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventId || selectedFieldNamesToAdd.length === 0) {
      toast.error("Vui lòng chọn ít nhất 1 lĩnh vực để thêm");
      return;
    }

    setIsSubmittingAdd(true);
    try {
      const fieldsPayload = selectedFieldNamesToAdd.map((name) => {
        const f = fieldsList.find((item) => item.name === name);
        return {
          name,
          fieldId: f?._id,
          description: f?.description || "",
        };
      });

      const updated = await examEventService.addFieldsToEvent(eventId, fieldsPayload);
      if (updated) {
        toast.success(`Đã thêm ${selectedFieldNamesToAdd.length} lĩnh vực vào sự kiện!`);
        setIsAddFieldModalOpen(false);
        setSelectedFieldNamesToAdd([]);
        await fetchEventDetail();
      } else {
        toast.error("Không thể thêm lĩnh vực vào sự kiện");
      }
    } catch {
      toast.error("Có lỗi khi thêm lĩnh vực");
    } finally {
      setIsSubmittingAdd(false);
    }
  };

  const toggleFieldToAdd = (fieldName: string) => {
    setSelectedFieldNamesToAdd((prev) =>
      prev.includes(fieldName) ? prev.filter((n) => n !== fieldName) : [...prev, fieldName]
    );
  };

  // Filtered fields list in the table
  const eventFields = eventData?.fields || [];
  const filteredFields = useMemo(() => {
    return eventFields.filter((f) =>
      searchQuery === "" || f.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [eventFields, searchQuery]);

  const handleRemoveField = async (fieldName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!eventId || !eventData) return;

    if (eventData.status === "ongoing" || eventData.status === "completed") {
      toast.error("Không thể xóa lĩnh vực khỏi sự kiện đang diễn ra hoặc đã kết thúc");
      return;
    }

    if (eventData.fields && eventData.fields.length <= 1) {
      toast.error("Sự kiện phải có ít nhất 1 lĩnh vực tham gia, không thể xóa hết.");
      return;
    }

    if (!window.confirm(`Bạn có chắc chắn muốn xóa lĩnh vực "${fieldName}" khỏi sự kiện này?`)) {
      return;
    }

    try {
      const remainingFields = (eventData.fields || []).filter(
        (f) => f.name !== fieldName
      );

      const res = await examEventService.updateExamEvent(eventId, {
        fields: remainingFields as any,
      });

      if (res.success) {
        toast.success(`Đã xóa lĩnh vực "${fieldName}" khỏi sự kiện`);
        await fetchEventDetail();
      } else {
        toast.error(res.message || "Không thể xóa lĩnh vực");
      }
    } catch {
      toast.error("Có lỗi khi xóa lĩnh vực");
    }
  };

  // Stats calculation
  const totalFields = eventFields.length;
  const totalExams = eventData?.totalExams || 0;
  const submittedExams = eventData?.submittedExams || 0;
  const approvedExams = eventData?.approvedExams || 0;

  return (
    <div className="space-y-6 font-sans pb-16 text-slate-900">
      {/* ── Navigation Header ── */}
      <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {eventData?.name || "Sự kiện kiểm tra"}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Chọn lĩnh vực để quản lý phân công đề thi cho giảng viên và thẩm định ngân hàng câu hỏi.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate(-1)}
          className="h-9 px-3.5 flex items-center gap-1.5 rounded-[7px] border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 text-xs font-bold transition-all cursor-pointer shrink-0 shadow-2xs"
        >
          <ArrowLeft className="h-4 w-4 text-slate-600" />
          <span>Quay lại</span>
        </button>
      </div>

      {/* ── Event Overview Info Banner ── */}
      {eventData && (
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-4 shadow-2xs flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-6 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-[6px] bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0 text-[#0056D2]">
                <Calendar className="h-4 w-4" />
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold leading-tight">Hạn GV nộp đề</span>
                <span className="font-bold text-slate-800 text-xs">
                  {eventData.teacherDeadline ? new Date(eventData.teacherDeadline).toLocaleString("vi-VN") : "Chưa đặt"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-[6px] bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0 text-emerald-600">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold leading-tight">Thời gian thi học viên</span>
                <span className="font-bold text-slate-800 text-xs">
                  {eventData.studentStart ? new Date(eventData.studentStart).toLocaleDateString("vi-VN") : "--"} -{" "}
                  {eventData.studentEnd ? new Date(eventData.studentEnd).toLocaleDateString("vi-VN") : "--"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-[6px] bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0 text-amber-600">
                <FileText className="h-4 w-4" />
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold leading-tight">Thời lượng bài thi</span>
                <span className="font-bold text-slate-800 text-xs">{eventData.duration || 60} phút</span>
              </div>
            </div>

            {!!eventData.rewardCoinTop1 && eventData.rewardCoinTop1 > 0 && (
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-[6px] bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0 text-amber-600">
                  <Coins className="h-4 w-4 text-amber-500" />
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold leading-tight">Thưởng Top 1</span>
                  <span className="font-bold text-amber-700 text-xs">{eventData.rewardCoinTop1.toLocaleString()} Coin</span>
                </div>
              </div>
            )}
          </div>

          {eventData.note && (
            <div className="text-slate-500 italic bg-slate-50 px-3 py-1.5 rounded-[7px] border border-slate-200 text-xs">
              "{eventData.note}"
            </div>
          )}
        </div>
      )}

      {/* ── Stat Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Số lĩnh vực trong kỳ</span>
            <Layers className="h-4 w-4 text-[#0056D2]" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">{totalFields}</div>
          <div className="text-[11px] text-slate-400 mt-1">Lĩnh vực được cấu hình</div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-[7px] p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Tổng đề thi đã giao</span>
            <FileText className="h-4 w-4 text-slate-400" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">{totalExams}</div>
          <div className="text-[11px] text-slate-400 mt-1">Phân công cho các GV</div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-[7px] p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Đã nộp chờ duyệt</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <div className="text-2xl font-extrabold text-amber-700 mt-2">{submittedExams}</div>
          <div className="text-[11px] text-amber-600/80 mt-1">Cần thẩm định nội dung</div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-[7px] p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Đề thi đã duyệt</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-2">
            {approvedExams} <span className="text-xs font-normal text-slate-400">/ {totalExams}</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {totalExams > 0 ? Math.round((approvedExams / totalExams) * 100) : 0}% hoàn thành
          </div>
        </div>
      </div>

      {/* ── Search & Filter Bar ── */}
      <div className="bg-white border border-slate-200/80 rounded-[7px] p-3 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <Input
            placeholder="Tìm theo tên lĩnh vực..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-8 text-xs rounded-[7px] border-slate-200 bg-slate-50/50"
          />
        </div>

        <div className="text-xs font-semibold text-slate-500">
          Tổng cộng <span className="text-slate-900 font-bold">{filteredFields.length}</span> lĩnh vực
        </div>
      </div>

      {/* ── Table Container: Danh sách Lĩnh vực trong Sự kiện ── */}
      <div className="overflow-x-auto border border-slate-200/80 rounded-[7px] bg-white shadow-2xs">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider text-[11px]">
              <th className="py-3.5 px-4 text-center w-12 font-extrabold">STT</th>
              <th className="py-3.5 px-4 font-extrabold">TÊN LĨNH VỰC</th>
              <th className="py-3.5 px-4 font-extrabold">MÔ TẢ / ĐẶC ĐIỂM</th>
              <th className="py-3.5 px-4 font-extrabold text-center">SỐ ĐỀ THI</th>
              <th className="py-3.5 px-4 font-extrabold text-center">TIẾN ĐỘ THỰC HIỆN</th>
              <th className="py-3.5 px-4 font-extrabold text-center">TRẠNG THÁI</th>
              <th className="py-3.5 px-4 font-extrabold text-center">THAO TÁC</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400 font-normal">
                  <div className="flex items-center justify-center gap-2">
                    <RefreshCw className="h-4 w-4 animate-spin text-[#0056D2]" />
                    Đang tải danh sách lĩnh vực...
                  </div>
                </td>
              </tr>
            ) : filteredFields.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400 font-normal">
                  Chưa có lĩnh vực nào trong sự kiện này. Bấm "+ Thêm lĩnh vực" để bắt đầu.
                </td>
              </tr>
            ) : (
              filteredFields.map((f: EventFieldItem, idx: number) => {
                const targetKey = f.fieldId || f._id || encodeURIComponent(f.name);
                const fieldTotalExams = f.totalExams || 0;
                const fieldApprovedExams = f.approvedExams || 0;
                const fieldSubmittedExams = f.submittedExams || 0;
                const pct = fieldTotalExams > 0 ? Math.round((fieldApprovedExams / fieldTotalExams) * 100) : 0;

                // Status calculation
                let statusLabel = "Chưa giao đề";
                let statusBadge = "bg-slate-100 text-slate-600 border-slate-200";

                if (fieldTotalExams > 0) {
                  if (fieldApprovedExams >= 1) {
                    statusLabel = "Đã duyệt đề";
                    statusBadge = "bg-emerald-50 text-emerald-700 border-emerald-200";
                  } else if (fieldSubmittedExams > 0) {
                    statusLabel = "Có đề chờ duyệt";
                    statusBadge = "bg-blue-50 text-[#0056D2] border-blue-200";
                  } else {
                    statusLabel = "Đang soạn";
                    statusBadge = "bg-amber-50 text-amber-700 border-amber-200";
                  }
                }

                return (
                  <tr
                    key={f._id || idx}
                    onClick={() => navigate(`/admin/monthly-exams/${eventId}/fields/${targetKey}`)}
                    className="hover:bg-slate-50/70 transition-colors border-b border-slate-100 cursor-pointer group"
                  >
                    <td className="py-3.5 px-4 text-center font-bold text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 group-hover:text-[#0056D2] transition-colors">
                        {f.name}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">Lĩnh vực chuyên môn</div>
                    </td>
                    <td className="py-3.5 px-4 max-w-[280px]">
                      <div className="text-slate-600 truncate">
                        {f.description || "Bộ đề thi và thẩm định chuyên sâu theo chương trình"}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className="px-2.5 py-0.5 rounded-[7px] text-[11px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
                        {fieldTotalExams} đề thi
                      </span>
                    </td>
                    <td className="py-3.5 px-4 min-w-[140px]">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 mb-1">
                        <span>Đã duyệt</span>
                        <span className="text-slate-900">{fieldApprovedExams}/{fieldTotalExams} đề</span>
                      </div>
                      <div className="h-1.5 w-full rounded-[7px] bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-[7px] bg-[#0056D2] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className={`px-2.5 py-0.5 rounded-[7px] text-[11px] font-bold border ${statusBadge}`}>
                        {statusLabel}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/monthly-exams/${eventId}/fields/${targetKey}`)}
                          className="h-7 px-3 text-xs font-semibold rounded-[6px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-all cursor-pointer shadow-2xs"
                        >
                          Chi tiết
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleRemoveField(f.name, e)}
                          className="h-7 px-3 text-xs font-semibold rounded-[6px] border border-red-200 bg-red-50/60 hover:bg-red-100 text-red-600 transition-all cursor-pointer shadow-2xs"
                        >
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* ── MODAL: THÊM LĨNH VỰC VÀO SỰ KIỆN ── */}
      {isAddFieldModalOpen && createPortal(
        <div
          onClick={() => setIsAddFieldModalOpen(false)}
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[100] flex items-center justify-center p-4 font-sans cursor-pointer"
        >
          <Card
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-[7px] shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150 cursor-default"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-base font-bold text-slate-900">Thêm lĩnh vực vào sự kiện</h3>
                <p className="text-xs text-slate-500 font-normal">{eventData?.name}</p>
              </div>
              <button
                onClick={() => setIsAddFieldModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-[7px] hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddFields} className="p-6 space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700">
                  Chọn lĩnh vực bổ sung ({selectedFieldNamesToAdd.length} đã chọn)
                </label>

                {unassignedFields.length === 0 ? (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-[7px] text-center text-xs text-slate-500">
                    Tất cả các lĩnh vực hiện có trong hệ thống đã được thêm vào sự kiện này.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 bg-slate-50/70 border border-slate-200 rounded-[7px] max-h-56 overflow-y-auto">
                    {unassignedFields.map((f) => {
                      const isChecked = selectedFieldNamesToAdd.includes(f.name);
                      return (
                        <label
                          key={f._id}
                          className={`flex items-center gap-2.5 p-2 rounded-[7px] border cursor-pointer text-xs transition-colors ${
                            isChecked
                              ? "bg-blue-50/60 border-blue-200 text-[#0056D2] font-bold"
                              : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100/50"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleFieldToAdd(f.name)}
                            className="rounded text-[#0056D2] focus:ring-0 cursor-pointer h-3.5 w-3.5"
                          />
                          <span className="truncate">{f.name}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsAddFieldModalOpen(false)}
                  className="h-9 px-4 text-xs font-medium rounded-[7px] border-slate-200 text-slate-700 cursor-pointer"
                >
                  Hủy
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmittingAdd || unassignedFields.length === 0}
                  className="h-9 px-5 bg-[#0056D2] hover:bg-[#0041a3] text-white font-medium text-xs rounded-[7px] cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingAdd ? "Đang thêm..." : "Thêm vào sự kiện"}
                </Button>
              </div>
            </form>
          </Card>
        </div>,
        document.body
      )}
    </div>
  );
}
