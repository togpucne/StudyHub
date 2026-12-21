import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import {
  Plus,
  Search,
  ArrowUp,
  ArrowDown,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  CheckCircle2,
  X,
  Award,
  Clock,
  Sparkles,
} from "lucide-react";
import {
  roadmapService,
  type RealDBCourseItem,
} from "@/services/roadmap.service";
import { certificateService, type CertificateData } from "@/services/certificate/certificate.service";
import { aiAdvisorService } from "@/services/aiAdvisor/aiAdvisor.service";
import { CertificateFullRender } from "@/components/certificate/CertificateFullRender";
import type { Roadmap, RoadmapStep } from "@/types/roadmap.types";
import type { AIRoadmapProposal } from "@/types/aiAdvisor.types";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function AdminRoadmapsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") === "ai-proposals" ? "ai-proposals" : "roadmaps";

  const handleTabChange = (tab: "roadmaps" | "ai-proposals") => {
    if (tab === "ai-proposals") {
      setSearchParams({ tab: "ai-proposals" });
    } else {
      setSearchParams({});
    }
  };

  // ── Official Roadmaps State ──
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [dbCourses, setDbCourses] = useState<RealDBCourseItem[]>([]);
  const [certificatesList, setCertificatesList] = useState<CertificateData[]>([]);

  // ── AI Proposals State ──
  const [proposals, setProposals] = useState<AIRoadmapProposal[]>([]);
  const [aiProposalStatus] = useState<string>("PENDING");
  const [aiSearchTerm, setAiSearchTerm] = useState<string>("");
  const [isLoadingProposals, setIsLoadingProposals] = useState<boolean>(false);
  const [approvingProposalId, setApprovingProposalId] = useState<string | null>(null);
  const [selectedProposalIds, setSelectedProposalIds] = useState<string[]>([]);
  const [isBatchDeleteModalOpen, setIsBatchDeleteModalOpen] = useState<boolean>(false);
  const [isBatchDeleting, setIsBatchDeleting] = useState<boolean>(false);

  // Modal Create / Edit State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRoadmapId, setEditingRoadmapId] = useState<string | null>(null);
  const [rejectingProposalId, setRejectingProposalId] = useState<string | null>(null);
  const [deletingRoadmapId, setDeletingRoadmapId] = useState<string | null>(null);

  // Modal View Detail State
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedRoadmapDetail, setSelectedRoadmapDetail] = useState<Roadmap | null>(null);

  // Form Fields
  const [title, setTitle] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [minRequiredCourses, setMinRequiredCourses] = useState<number>(3);
  const [roadmapCertificateId, setRoadmapCertificateId] = useState<string>("");
  const [roadmapCertificateTitle, setRoadmapCertificateTitle] = useState<string>("");
  const [description, setDescription] = useState("");
  const [steps, setSteps] = useState<RoadmapStep[]>([]);

  // Form Step Add Controls
  const [selectedCourseId, setSelectedCourseId] = useState<string>("");
  const [customFieldCategory, setCustomFieldCategory] = useState<string>("");

  const fetchRoadmaps = async () => {
    try {
      const data = await roadmapService.getRoadmapsAsync();
      setRoadmaps(data);
    } catch {
      setRoadmaps(roadmapService.getRoadmaps());
    }
  };

  const fetchAIProposals = async () => {
    setIsLoadingProposals(true);
    try {
      const data = await aiAdvisorService.getAdminProposals(aiProposalStatus, aiSearchTerm);
      setProposals(data);
    } catch (e: any) {
      console.warn("Could not load AI proposals:", e);
    } finally {
      setIsLoadingProposals(false);
    }
  };

  const loadDBCourses = async () => {
    const courses = await roadmapService.fetchRealDatabaseCourses();
    setDbCourses(courses);
  };

  const loadCertificates = async () => {
    try {
      const data = await certificateService.getCertificates({ type: "roadmap", status: "active" });
      setCertificatesList((data || []).filter((c: any) => c.status === "active"));
    } catch (e) {
      console.warn("Could not load certificates list:", e);
    }
  };

  useEffect(() => {
    fetchRoadmaps();
    loadDBCourses();
    loadCertificates();
    fetchAIProposals();
  }, []);

  useEffect(() => {
    fetchAIProposals();
  }, [aiProposalStatus, aiSearchTerm]);

  // Tự động hủy chọn nếu mẫu chứng chỉ đã chọn không còn hoạt động hoặc đã bị xóa
  useEffect(() => {
    if (roadmapCertificateId && certificatesList.length > 0) {
      const exists = certificatesList.some(
        (c) => (c._id || c.id) === roadmapCertificateId && c.status === "active"
      );
      if (!exists) {
        setRoadmapCertificateId("");
        setRoadmapCertificateTitle("");
      }
    }
  }, [certificatesList, roadmapCertificateId]);

  // Lọc ra các khóa học CHƯA có trong lộ trình
  const availableDBCourses = dbCourses.filter(
    (c) => !steps.some((s) => s.courseId === c.id)
  );

  // Tự động chọn khóa học đầu tiên còn khả dụng khi danh sách thay đổi
  useEffect(() => {
    if (availableDBCourses.length > 0) {
      if (!availableDBCourses.some((c) => c.id === selectedCourseId)) {
        setSelectedCourseId(availableDBCourses[0].id);
        setCustomFieldCategory(availableDBCourses[0].fieldCategory);
      }
    } else {
      setSelectedCourseId("");
      setCustomFieldCategory("");
    }
  }, [steps, dbCourses]);

  const resetForm = () => {
    setEditingRoadmapId(null);
    setApprovingProposalId(null);
    setTitle("");
    setTargetRole("Fullstack Web Developer");
    setMinRequiredCourses(3);
    setRoadmapCertificateId("");
    setRoadmapCertificateTitle("");
    setDescription("");
    setSteps([]);
    if (dbCourses.length > 0) {
      setSelectedCourseId(dbCourses[0].id);
      setCustomFieldCategory(dbCourses[0].fieldCategory);
    }
  };

  const handleOpenCreateModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (roadmap: Roadmap) => {
    setIsDetailModalOpen(false);
    setEditingRoadmapId(roadmap.id);
    setApprovingProposalId(null);
    setTitle(roadmap.title);
    setTargetRole(roadmap.targetRole);
    setMinRequiredCourses(roadmap.minRequiredCourses || 1);
    const certId = roadmap.certificateId || (roadmap as any).certificate_id || "";
    const isActive = certificatesList.some((c) => (c._id || c.id) === certId && c.status === "active");
    setRoadmapCertificateId(isActive ? certId : "");
    const foundCert = certificatesList.find((c) => (c._id || c.id) === certId && c.status === "active");
    setRoadmapCertificateTitle(foundCert ? foundCert.title : (isActive ? (roadmap.certificateTitle || "") : ""));
    setDescription(roadmap.description || "");
    setSteps(roadmap.steps || []);
    setIsModalOpen(true);
  };

  const handleOpenApproveProposalModal = (prop: AIRoadmapProposal) => {
    resetForm();
    setApprovingProposalId(prop._id);
    setTitle((prop.title || "").replace(/\s*\([Gg]ợi ý\)/g, "").trim());
    setTargetRole((prop.targetRole || prop.title || "").replace(/\s*\([Gg]ợi ý\)/g, "").trim());
    setDescription(prop.description || "");
    setMinRequiredCourses(Math.min(3, Math.max(1, prop.items?.length || 1)));

    // Map ALL courses from proposal items (including proposed missing courses)
    const initialSteps: RoadmapStep[] = [];
    (prop.items || []).forEach((item, idx) => {
      const courseObj = typeof item.courseId === "object" && item.courseId ? item.courseId : null;
      let cId = courseObj?._id || (typeof item.courseId === "string" ? item.courseId : "");
      let cTitle = item.courseTitle || item.missingCourseTitle || courseObj?.title || "";

      // Try matching by exact title from dbCourses if cId is not directly attached
      if (!cId && cTitle) {
        const found = dbCourses.find((c) => c.title.toLowerCase().trim() === cTitle.toLowerCase().trim());
        if (found) {
          cId = found.id;
          cTitle = found.title;
        }
      }

      const isItemMissing = !cId || !!item.isMissing;
      const missingPropObj =
        typeof item.missingCourseProposalId === "object" && item.missingCourseProposalId
          ? item.missingCourseProposalId
          : null;
      const missingPropId =
        missingPropObj?._id ||
        (typeof item.missingCourseProposalId === "string" ? item.missingCourseProposalId : undefined);
      const missingStatus = missingPropObj?.status;

      initialSteps.push({
        id: `step-${idx + 1}-${Date.now()}-${idx}`,
        courseId: cId || "",
        courseTitle: cTitle || `Khóa học bước ${idx + 1}`,
        fieldCategory: item.fieldCategory || courseObj?.category || "Chuyên môn",
        order: item.order || idx + 1,
        description: item.missingCourseDescription || "",
        certificateId: "",
        certificateTitle: "",
        isMissing: isItemMissing,
        missingCourseProposalId: missingPropId,
        missingCourseStatus: missingStatus,
      });
    });

    setSteps(initialSteps);
    setIsModalOpen(true);
  };

  const handleViewDetail = (roadmap: Roadmap) => {
    setSelectedRoadmapDetail(roadmap);
    setIsDetailModalOpen(true);
  };

  const handleAddStep = () => {
    if (!selectedCourseId) {
      toast.error("Vui lòng chọn khóa học để thêm");
      return;
    }
    const foundCourse = dbCourses.find((c) => c.id === selectedCourseId);
    if (!foundCourse) return;

    const newStep: RoadmapStep = {
      id: `step-${steps.length + 1}-${Date.now()}`,
      courseId: foundCourse.id,
      courseTitle: foundCourse.title,
      fieldCategory: customFieldCategory.trim() || foundCourse.fieldCategory || "Chuyên môn",
      order: steps.length + 1,
      description: "",
      certificateId: "",
      certificateTitle: "",
    };

    setSteps([...steps, newStep]);
  };

  const handleRemoveStep = (index: number) => {
    const newSteps = steps.filter((_, idx) => idx !== index);
    newSteps.forEach((s, idx) => {
      s.order = idx + 1;
    });
    setSteps(newSteps);
  };

  const handleMoveStep = (index: number, direction: "up" | "down") => {
    if (direction === "up" && index === 0) return;
    if (direction === "down" && index === steps.length - 1) return;

    const newSteps = [...steps];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    const temp = newSteps[index];
    newSteps[index] = newSteps[targetIndex];
    newSteps[targetIndex] = temp;

    newSteps.forEach((s, idx) => {
      s.order = idx + 1;
    });
    setSteps(newSteps);
  };

  const handleSaveRoadmap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Vui lòng nhập Tên Lộ trình");
      return;
    }
    if (!targetRole.trim()) {
      toast.error("Vui lòng nhập Nghề nghiệp / Vị trí mục tiêu");
      return;
    }
    if (steps.length === 0) {
      toast.error("Vui lòng chọn ít nhất 1 khóa học từ CSDL vào Lộ trình");
      return;
    }

    const payload: Partial<Roadmap> = {
      title,
      targetRole,
      minRequiredCourses: Number(minRequiredCourses) || 1,
      certificateId: roadmapCertificateId,
      certificateTitle: roadmapCertificateTitle,
      description,
      steps,
      status: "published",
    };

    try {
      if (approvingProposalId) {
        const missingSteps = steps.filter((s) => !s.courseId || s.isMissing);
        if (missingSteps.length > 0) {
          toast.error(
            `Không thể xuất bản lộ trình: Còn ${missingSteps.length} khóa học ở dạng đề xuất chưa được Giảng viên tạo trên hệ thống StudyHub!`
          );
          return;
        }

        // Approve proposal endpoint
        await aiAdvisorService.approveRoadmapProposal(approvingProposalId, {
          title,
          targetRole,
          description,
          minRequiredCourses,
          certificateId: roadmapCertificateId,
          certificateTitle: roadmapCertificateTitle,
          steps,
        });
        toast.success("🎉 Đã duyệt và chuyển vào Danh sách lộ trình chính thức!");
        setIsModalOpen(false);
        resetForm();
        await fetchRoadmaps();
        await fetchAIProposals();
        handleTabChange("roadmaps");
        return;
      } else if (editingRoadmapId) {
        await roadmapService.updateRoadmapAsync(editingRoadmapId, payload);
        toast.success("Đã cập nhật Lộ trình!");
      } else {
        await roadmapService.createRoadmapAsync(payload);
        toast.success("Tạo Lộ trình mới thành công!");
      }

      setIsModalOpen(false);
      resetForm();
      await fetchRoadmaps();
    } catch (err: any) {
      toast.error("Lỗi: " + (err.message || ""));
    }
  };

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const filteredRoadmaps = roadmaps.filter((rm) => {
    return (
      rm.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rm.targetRole.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const totalPages = Math.ceil(filteredRoadmaps.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedRoadmaps = filteredRoadmaps.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  // Pending proposals count for badge
  const pendingProposalsCount = proposals.filter((p) => p.status === "PENDING").length;

  const activeProposals = proposals.filter((p) => p.status !== "APPROVED");
  const isAllProposalsSelected =
    activeProposals.length > 0 && selectedProposalIds.length === activeProposals.length;
  const isSomeProposalsSelected =
    selectedProposalIds.length > 0 && selectedProposalIds.length < activeProposals.length;

  const handleToggleSelectAllProposals = () => {
    if (isAllProposalsSelected) {
      setSelectedProposalIds([]);
    } else {
      setSelectedProposalIds(activeProposals.map((p) => p._id));
    }
  };

  const handleToggleSelectProposal = (id: string) => {
    setSelectedProposalIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBatchDeleteProposals = async () => {
    if (selectedProposalIds.length === 0) return;
    try {
      setIsBatchDeleting(true);
      await aiAdvisorService.deleteRoadmapProposals(selectedProposalIds);
      toast.success(`Đã xóa ${selectedProposalIds.length} đề xuất lộ trình thành công!`);
      setSelectedProposalIds([]);
      setIsBatchDeleteModalOpen(false);
      await fetchAIProposals();
    } catch (err: any) {
      toast.error("Lỗi khi xóa các đề xuất: " + (err.message || ""));
    } finally {
      setIsBatchDeleting(false);
    }
  };

  return (
    <div className="space-y-6 font-sans pb-16 text-slate-900">
      {/* ── 1. Top Header Banner ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Quản lý Lộ trình Học tập
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Quản lý các lộ trình học nghề nghiệp chính thức và xem xét các đề xuất lộ trình tự động từ AI.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleOpenCreateModal}
            className="bg-[#0056D2] hover:bg-[#0046b0] text-white font-bold py-2.5 px-5 rounded-[7px] text-xs sm:text-sm shadow-xs transition-all flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" /> Tạo Lộ trình Mới
          </button>
        </div>
      </div>

      {/* ── 2. Main Tab Navigation Bar ── */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => handleTabChange("roadmaps")}
          className={`px-4 py-2 rounded-[7px] text-xs font-bold transition cursor-pointer border ${activeTab === "roadmaps"
            ? "bg-[#0056D2] text-white border-[#0056D2]"
            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
        >
          Danh sách
        </button>

        <button
          type="button"
          onClick={() => handleTabChange("ai-proposals")}
          className={`px-4 py-2 rounded-[7px] text-xs font-bold transition cursor-pointer border ${activeTab === "ai-proposals"
            ? "bg-[#0056D2] text-white border-[#0056D2]"
            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
        >
          Đề xuất{pendingProposalsCount > 0 ? ` (${pendingProposalsCount})` : ""}
        </button>
      </div>

      {/* ── 3. TAB 1: DANH SÁCH LỘ TRÌNH CHÍNH THỨC ── */}
      {activeTab === "roadmaps" && (
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-5">
          {/* Top Filter & Search Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm kiếm lộ trình, nghề nghiệp..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-[7px] pl-9 pr-3 py-2 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all placeholder:text-slate-400 font-medium"
              />
            </div>

            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="text-xs font-bold text-[#0056D2] hover:text-[#0046b0] cursor-pointer transition-colors"
              >
                Xóa tìm kiếm
              </button>
            )}
          </div>

          {/* Main Data Table */}
          <div className="overflow-x-auto border border-slate-200/80 rounded-[7px]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider whitespace-nowrap">
                  <th className="py-3.5 px-4 font-extrabold w-12 text-center">STT</th>
                  <th className="py-3.5 px-4 font-extrabold">TÊN LỘ TRÌNH</th>
                  <th className="py-3.5 px-4 font-extrabold hidden lg:table-cell">MÔ TẢ</th>
                  <th className="py-3.5 px-4 font-extrabold text-center w-28 whitespace-nowrap">SỐ KHÓA</th>
                  <th className="py-3.5 px-4 font-extrabold text-center w-44 hidden md:table-cell whitespace-nowrap">YÊU CẦU CHỨNG CHỈ</th>
                  <th className="py-3.5 px-4 font-extrabold text-center w-32 whitespace-nowrap">CẬP NHẬT</th>
                  <th className="py-3.5 px-4 font-extrabold text-center w-28 whitespace-nowrap">THAO TÁC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedRoadmaps.length > 0 ? (
                  paginatedRoadmaps.map((rm, idx) => {
                    const stepCount = rm.steps ? rm.steps.length : 0;
                    const minReq = rm.minRequiredCourses || 3;
                    const dateFormatted = rm.updatedAt
                      ? new Date(rm.updatedAt).toLocaleDateString("vi-VN")
                      : "28/9/2026";

                    return (
                      <tr
                        key={rm.id || idx}
                        onClick={() => handleViewDetail(rm)}
                        className="hover:bg-blue-50/40 transition-colors group cursor-pointer"
                      >
                        <td className="py-3.5 px-4 text-center font-bold text-slate-400">
                          {startIndex + idx + 1}
                        </td>
                        <td className="py-3.5 px-4 font-extrabold text-slate-900 group-hover:text-[#0056D2] transition-colors">
                          <div>{rm.title}</div>
                          <div className="text-[11px] font-medium text-slate-400">
                            Vị trí: {rm.targetRole}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 max-w-xs truncate hidden lg:table-cell">
                          {rm.description || "Lộ trình giúp sinh viên xây dựng nền tảng chuyên môn vững chắc."}
                        </td>
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <span className="font-bold text-slate-700">{stepCount} khóa</span>
                        </td>
                        <td className="py-3.5 px-4 text-center hidden md:table-cell whitespace-nowrap">
                          <span className="text-slate-600 font-medium text-[11px]">
                            Tối thiểu <strong className="text-[#0056D2]">{minReq}/{stepCount}</strong> khóa
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center text-slate-400 font-medium whitespace-nowrap">
                          {dateFormatted}
                        </td>
                        <td className="py-3.5 px-4 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => handleOpenEditModal(rm)}
                              className="px-2.5 py-1 text-[11px] font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-[5px] border border-amber-200 transition-colors cursor-pointer"
                            >
                              Sửa
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingRoadmapId(rm.id)}
                              className="px-2.5 py-1 text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-[5px] border border-rose-200 transition-colors cursor-pointer"
                            >
                              Xóa
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Không tìm thấy lộ trình nào phù hợp.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500 pt-2 font-medium">
            <div>
              Hiển thị <strong className="text-slate-900">{filteredRoadmaps.length > 0 ? startIndex + 1 : 0}</strong> -{" "}
              <strong className="text-slate-900">{Math.min(startIndex + ITEMS_PER_PAGE, filteredRoadmaps.length)}</strong> /{" "}
              <strong className="text-slate-900">{filteredRoadmaps.length}</strong> lộ trình
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1 self-center">
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(1)}
                  className="p-1.5 rounded-[5px] border border-slate-200 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronsLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-[5px] border border-slate-200 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="px-3 py-1 font-bold text-white bg-[#0056D2] rounded-[5px]">
                  {currentPage}
                </span>
                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded-[5px] border border-slate-200 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(totalPages)}
                  className="p-1.5 rounded-[5px] border border-slate-200 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronsRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── 4. TAB 2: ĐỀ XUẤT TỪ AI ── */}
      {activeTab === "ai-proposals" && (
        <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs space-y-5">
          {/* Search Bar & Bulk Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm kiếm đề xuất, nghề nghiệp..."
                value={aiSearchTerm}
                onChange={(e) => setAiSearchTerm(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-[7px] pl-9 pr-3 py-2 text-xs text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all placeholder:text-slate-400 font-medium"
              />
            </div>

            {selectedProposalIds.length > 0 && (
              <div className="flex items-center gap-2 animate-in fade-in duration-150">
                <span className="text-xs text-slate-600 font-medium">
                  Đã chọn <strong className="text-slate-900 font-bold">{selectedProposalIds.length}</strong> đề xuất
                </span>
                <button
                  type="button"
                  onClick={() => setIsBatchDeleteModalOpen(true)}
                  className="px-3 py-1.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-[7px] cursor-pointer transition-colors flex items-center gap-1.5 shadow-2xs"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Xóa đã chọn ({selectedProposalIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedProposalIds([])}
                  className="px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-[7px] cursor-pointer transition-colors"
                >
                  Bỏ chọn
                </button>
              </div>
            )}
          </div>

          {/* Proposals Data Table */}
          {isLoadingProposals ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Đang tải danh sách đề xuất từ AI...
            </div>
          ) : activeProposals.length === 0 ? (
            <div className="rounded-[7px] border border-dashed border-slate-200 p-12 text-center">
              <h4 className="font-bold text-slate-800 text-sm">Chưa có đề xuất lộ trình nào cần xử lý</h4>
              <p className="text-xs text-slate-400 mt-1">
                Các đề xuất sau khi được duyệt sẽ tự động chuyển sang tab Danh sách lộ trình chính thức.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200/80 rounded-[7px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider whitespace-nowrap">
                    <th className="py-3.5 px-3 font-extrabold w-10 text-center">
                      <input
                        type="checkbox"
                        aria-label="Chọn tất cả đề xuất"
                        checked={isAllProposalsSelected}
                        ref={(el) => {
                          if (el) el.indeterminate = isSomeProposalsSelected;
                        }}
                        onChange={handleToggleSelectAllProposals}
                        className="h-4 w-4 rounded border-slate-300 text-[#0056D2] focus:ring-[#0056D2] accent-[#0056D2] cursor-pointer align-middle"
                      />
                    </th>
                    <th className="py-3.5 px-4 font-extrabold w-12 text-center">STT</th>
                    <th className="py-3.5 px-4 font-extrabold">TÊN LỘ TRÌNH</th>
                    <th className="py-3.5 px-4 font-extrabold hidden lg:table-cell">MÔ TẢ</th>
                    <th className="py-3.5 px-4 font-extrabold text-center w-28 whitespace-nowrap">SỐ KHÓA</th>
                    <th className="py-3.5 px-4 font-extrabold text-center w-28 whitespace-nowrap">NHU CẦU</th>
                    <th className="py-3.5 px-4 font-extrabold text-center w-32 whitespace-nowrap">TRẠNG THÁI</th>
                    <th className="py-3.5 px-4 font-extrabold text-center w-28 whitespace-nowrap">THAO TÁC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeProposals
                    .map((prop, idx) => {
                      const stepCount = prop.items?.length || 0;
                      return (
                        <tr
                          key={prop._id || idx}
                          onClick={() => handleOpenApproveProposalModal(prop)}
                          className={cn(
                            "transition-colors cursor-pointer",
                            selectedProposalIds.includes(prop._id) ? "bg-blue-50/70" : "hover:bg-blue-50/40"
                          )}
                        >
                          <td
                            className="py-4 px-3 text-center w-10"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              aria-label={`Chọn đề xuất ${prop.title}`}
                              checked={selectedProposalIds.includes(prop._id)}
                              onChange={() => handleToggleSelectProposal(prop._id)}
                              className="h-4 w-4 rounded border-slate-300 text-[#0056D2] focus:ring-[#0056D2] accent-[#0056D2] cursor-pointer align-middle"
                            />
                          </td>
                          <td className="py-4 px-4 text-center font-bold text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-4 px-4">
                            <div className="font-extrabold text-slate-900 text-xs">
                              {(prop.title || "").replace(/\s*\([Gg]ợi ý\)/g, "").trim()}
                            </div>
                            <div className="text-[11px] text-slate-400 font-medium">
                              Vị trí: {(prop.targetRole || prop.roleSlug || "").replace(/\s*\([Gg]ợi ý\)/g, "").trim()}
                            </div>
                          </td>
                          <td className="py-4 px-4 text-slate-500 hidden lg:table-cell max-w-xs truncate">
                            {prop.description || "Lộ trình đề xuất tự động từ AI"}
                          </td>
                          <td className="py-4 px-4 text-center font-bold text-slate-700 whitespace-nowrap">
                            {stepCount} khóa
                          </td>
                          <td className="py-4 px-4 text-center font-bold text-slate-700 whitespace-nowrap">
                            {prop.distinctStudentCount || prop.demandCount || 1} sinh viên
                          </td>
                          <td className="py-4 px-4 text-center whitespace-nowrap">
                            <span
                              className={cn(
                                "px-2.5 py-1 rounded-[5px] text-[11px] font-bold inline-block",
                                prop.status === "PENDING" && "bg-amber-50 text-amber-700 border border-amber-200",
                                prop.status === "APPROVED" && "bg-emerald-50 text-emerald-700 border border-emerald-200",
                                prop.status === "REJECTED" && "bg-slate-100 text-slate-500 border border-slate-200"
                              )}
                            >
                              {prop.status === "PENDING"
                                ? "Chờ duyệt"
                                : prop.status === "APPROVED"
                                  ? "Đã duyệt"
                                  : "Đã từ chối"}
                            </span>
                          </td>
                          <td className="py-4 px-4 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-center gap-1.5">
                              {prop.status === "PENDING" ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenApproveProposalModal(prop)}
                                    className="px-2.5 py-1 text-[11px] font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-[5px] cursor-pointer transition-colors"
                                  >
                                    Duyệt
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setRejectingProposalId(prop._id)}
                                    className="px-2.5 py-1 text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-[5px] cursor-pointer transition-colors"
                                  >
                                    Xóa
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleOpenApproveProposalModal(prop)}
                                  className="px-2.5 py-1 text-[11px] font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-[5px] cursor-pointer transition-colors"
                                >
                                  Xem lại
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── 5. MODAL TẠO / SỬA / DUYỆT LỘ TRÌNH ── */}
      {isModalOpen &&
        createPortal(
          <div
            onClick={() => setIsModalOpen(false)}
            className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 font-sans cursor-pointer overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[7px] max-w-2xl w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col my-auto max-h-[90vh] animate-in fade-in zoom-in-95 duration-150 cursor-default"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-extrabold text-slate-900">
                      {approvingProposalId
                        ? "Đề xuất từ AI"
                        : editingRoadmapId
                          ? "Chỉnh sửa Lộ trình Học tập"
                          : "Tạo Lộ trình Học tập Mới"}
                    </h3>
                    {approvingProposalId && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-blue-100 text-[#0056D2] border border-blue-200 flex items-center gap-1">
                        <Sparkles className="h-3 w-3" />
                        AI Đề xuất
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 font-normal mt-0.5">
                    {approvingProposalId
                      ? "Xem danh sách các khóa học do AI gợi ý. Cần Giảng viên tạo đủ các khóa học trước khi xuất bản."
                      : "Kiểm tra các bước khóa học trước khi lưu vào CSDL chính thức."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 p-1.5 rounded-[7px] hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Form Body */}
              <form onSubmit={handleSaveRoadmap} className="flex flex-col flex-1 overflow-hidden">
                <div className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
                  <div>
                    <label className="font-extrabold text-slate-700">Tên Lộ trình *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ví dụ: Frontend Web Developer Toàn Diện"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="mt-1 w-full border border-slate-200 rounded-[7px] px-3 py-2 text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-extrabold text-slate-700">Vị trí mục tiêu *</label>
                      <input
                        type="text"
                        required
                        placeholder="Ví dụ: Frontend Developer"
                        value={targetRole}
                        onChange={(e) => setTargetRole(e.target.value)}
                        className="mt-1 w-full border border-slate-200 rounded-[7px] px-3 py-2 text-xs font-medium text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="font-extrabold text-slate-700">Số khóa học tối thiểu</label>
                      <input
                        type="number"
                        min={1}
                        value={minRequiredCourses}
                        onChange={(e) => setMinRequiredCourses(Number(e.target.value))}
                        className="mt-1 w-full border border-slate-200 rounded-[7px] px-3 py-2 text-xs font-medium text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-extrabold text-slate-700">Chứng chỉ trao tặng (Tùy chọn)</label>
                    <select
                      value={roadmapCertificateId}
                      onChange={(e) => {
                        const certId = e.target.value;
                        setRoadmapCertificateId(certId);
                        const found = certificatesList.find((c) => (c._id || (c as any).id) === certId);
                        setRoadmapCertificateTitle(found ? found.title : "");
                      }}
                      className="mt-1 w-full border border-slate-200 rounded-[7px] px-3 py-2 text-xs font-medium text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none"
                    >
                      <option value="">-- Không gán chứng chỉ --</option>
                      {certificatesList.map((cert) => (
                        <option key={cert._id || (cert as any).id} value={cert._id || (cert as any).id}>
                          {cert.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-extrabold text-slate-700">Mô tả tổng quan</label>
                    <textarea
                      rows={2}
                      placeholder="Mô tả mục tiêu, kiến thức thu được sau khi học..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="mt-1 w-full border border-slate-200 rounded-[7px] px-3 py-2 text-xs font-medium text-slate-900 focus:ring-2 focus:ring-[#0056D2] focus:outline-none"
                    />
                  </div>

                  {/* Steps Management List */}
                  <div className="border-t border-slate-100 pt-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="font-extrabold text-slate-700">
                        Danh sách các bước khóa học ({steps.length} bước)
                      </label>
                      {approvingProposalId && (
                        <span className="text-[11px] font-semibold text-slate-500">
                          {steps.filter((s) => s.courseId && !s.isMissing).length}/{steps.length} khóa đã có sẵn
                        </span>
                      )}
                    </div>

                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {steps.map((step, idx) => {
                        const isStepMissing = !step.courseId || !!step.isMissing;
                        return (
                          <div
                            key={step.id || idx}
                            className={cn(
                              "flex flex-col sm:flex-row sm:items-center justify-between gap-2 border rounded-[7px] p-2.5 transition-colors",
                              isStepMissing
                                ? "border-amber-200 bg-amber-50/50"
                                : "border-slate-200 bg-slate-50"
                            )}
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <span
                                className={cn(
                                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white font-extrabold text-[10px]",
                                  isStepMissing ? "bg-amber-500" : "bg-[#0056D2]"
                                )}
                              >
                                {idx + 1}
                              </span>
                              <div className="truncate flex-1 min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-extrabold text-slate-900 truncate">
                                    {step.courseTitle}
                                  </span>
                                  <span className="text-[10px] text-slate-400">
                                    ({step.fieldCategory})
                                  </span>
                                </div>

                                <div className="mt-0.5 flex items-center gap-2 flex-wrap">
                                  {isStepMissing ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-100/70 border border-amber-300 px-1.5 py-0.5 rounded">
                                      <Clock className="h-3 w-3" />
                                      Đang đề xuất • Chờ Giảng viên tạo khóa
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-100/70 border border-emerald-300 px-1.5 py-0.5 rounded">
                                      <CheckCircle2 className="h-3 w-3" />
                                      Đã có trong hệ thống
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveStep(idx, "up")}
                                className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === steps.length - 1}
                                onClick={() => handleMoveStep(idx, "down")}
                                className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveStep(idx)}
                                className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Add Step Selection (Only for manual roadmap creation / editing) */}
                    {!approvingProposalId && (
                      <div className="flex items-center gap-2 pt-1">
                        <select
                          value={selectedCourseId}
                          onChange={(e) => setSelectedCourseId(e.target.value)}
                          className="flex-1 min-w-0 border border-slate-200 rounded-[7px] px-3 py-2 text-xs text-slate-900 font-medium truncate"
                        >
                          <option value="">-- Chọn khóa học từ Database để thêm --</option>
                          {availableDBCourses.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.title} ({c.fieldCategory})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={handleAddStep}
                          className="shrink-0 px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-[7px] text-xs transition-colors cursor-pointer"
                        >
                          + Thêm bước
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Modal Footer */}
                {(() => {
                  const missingStepsCount = steps.filter((s) => !s.courseId || s.isMissing).length;
                  const canPublishRoadmap =
                    steps.length > 0 && (!approvingProposalId || missingStepsCount === 0);

                  return (
                    <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50 shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsModalOpen(false)}
                        className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-[7px] cursor-pointer transition-colors"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        disabled={!canPublishRoadmap}
                        className={cn(
                          "px-5 py-2 text-xs font-bold rounded-[7px] shadow-xs flex items-center gap-1.5 transition-colors",
                          canPublishRoadmap
                            ? "bg-[#0056D2] hover:bg-[#0046b0] text-white cursor-pointer"
                            : "bg-slate-200 text-slate-400 cursor-not-allowed border border-slate-300"
                        )}
                        title={
                          !canPublishRoadmap && approvingProposalId && missingStepsCount > 0
                            ? `Cần giảng viên tạo xong ${missingStepsCount} khóa học đề xuất trước khi xuất bản lộ trình`
                            : undefined
                        }
                      >
                        <span>{approvingProposalId ? "Duyệt" : "Lưu"}</span>
                      </button>
                    </div>
                  );
                })()}
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ── 6. MODAL XEM CHI TIẾT LỘ TRÌNH ── */}
      {isDetailModalOpen && selectedRoadmapDetail &&
        createPortal(
          <div
            onClick={() => setIsDetailModalOpen(false)}
            className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 font-sans cursor-pointer overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[7px] max-w-xl w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col my-auto max-h-[90vh] animate-in fade-in zoom-in-95 duration-150 cursor-default"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0056D2]">
                    Chi tiết Lộ trình
                  </span>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {selectedRoadmapDetail.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDetailModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 p-1.5 rounded-[7px] hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="p-6 space-y-4 overflow-y-auto flex-1 text-xs text-slate-600">
                <p>{selectedRoadmapDetail.description || "Chưa có mô tả chi tiết."}</p>
                <div className="flex items-center gap-4 text-[11px] font-medium text-slate-500 bg-slate-50 p-2.5 rounded-[7px] border border-slate-200/80">
                  <span>Vị trí: <strong className="text-slate-900">{selectedRoadmapDetail.targetRole}</strong></span>
                  <span>Số khóa: <strong className="text-slate-900">{selectedRoadmapDetail.steps?.length || 0}</strong></span>
                </div>


              {/* Certificate Box */}
              <div className="p-3.5 rounded-[7px] bg-slate-50 border border-slate-200 text-xs space-y-2.5">
                <div>
                  <span className="font-semibold text-slate-900">Điều kiện nhận Chứng chỉ Lộ trình: </span>
                  <span className="text-slate-600">
                    Học viên cần học và hoàn thành tối thiểu <strong className="text-[#0056D2]">{selectedRoadmapDetail.minRequiredCourses} / {selectedRoadmapDetail.steps.length} khóa học</strong>.
                  </span>
                </div>

                {(() => {
                  const certId = selectedRoadmapDetail.certificateId || (selectedRoadmapDetail as any).certificate_id;
                  const attachedCert = certificatesList.find((c) => (c._id || c.id) === certId);
                  if (!attachedCert) return null;

                  return (
                    <div className="pt-2 border-t border-slate-200/80 space-y-1.5">
                      <p className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                        <Award className="h-3.5 w-3.5 text-indigo-600" />
                        Mẫu chứng chỉ cấp: <span className="text-[#0056D2]">{attachedCert.title}</span>
                      </p>
                      <div className="bg-slate-100 p-3 rounded-lg border border-slate-200 max-w-lg mx-auto">
                        <CertificateFullRender
                          cert={attachedCert}
                          roadmapTitle={selectedRoadmapDetail.title}
                        />
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Steps List */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-900">
                  Thứ tự Khóa học trong Lộ trình ({selectedRoadmapDetail.steps.length} khóa):
                </p>

                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {(selectedRoadmapDetail.steps || []).map((step, idx) => (
                    <div
                      key={step.id || idx}
                      className="p-2.5 rounded-[7px] bg-slate-50 border border-slate-200 flex items-center justify-between text-xs gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="h-4 w-4 rounded-full bg-[#0056D2] text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="truncate font-extrabold text-slate-900">{step.courseTitle}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

              <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsDetailModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-[7px] cursor-pointer transition-colors"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenEditModal(selectedRoadmapDetail)}
                  className="px-5 py-2 text-xs font-bold bg-[#0056D2] hover:bg-[#0046b0] text-white rounded-[7px] shadow-xs cursor-pointer transition-colors"
                >
                  Chỉnh sửa
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ── 7. MODAL XÁC NHẬN XÓA ĐỀ XUẤT ── */}
      {rejectingProposalId &&
        createPortal(
          <div
            onClick={() => setRejectingProposalId(null)}
            className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 font-sans cursor-pointer"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white rounded-[7px] shadow-2xl overflow-hidden border border-slate-200 p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150 cursor-default"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900">
                  Xác nhận xóa đề xuất lộ trình
                </h3>
                <button
                  type="button"
                  onClick={() => setRejectingProposalId(null)}
                  className="text-slate-400 hover:text-slate-600 p-1.5 rounded-[7px] hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                Bạn có chắc chắn muốn xóa đề xuất lộ trình này khỏi hệ thống? Thao tác này sẽ loại bỏ vĩnh viễn đề xuất và không thể hoàn tác.
              </p>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectingProposalId(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-[7px] transition-colors cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const id = rejectingProposalId;
                    setRejectingProposalId(null);
                    try {
                      await aiAdvisorService.deleteRoadmapProposal(id);
                      toast.success("Đã xóa đề xuất lộ trình thành công!");
                      setSelectedProposalIds((prev) => prev.filter((item) => item !== id));
                      await fetchAIProposals();
                    } catch (err: any) {
                      toast.error("Lỗi: " + (err.message || ""));
                    }
                  }}
                  className="px-5 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-[7px] shadow-xs transition-colors cursor-pointer"
                >
                  Xác nhận xóa
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ── 7.1. MODAL XÁC NHẬN XÓA NHIỀU ĐỀ XUẤT ── */}
      {isBatchDeleteModalOpen &&
        createPortal(
          <div
            onClick={() => setIsBatchDeleteModalOpen(false)}
            className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 font-sans cursor-pointer"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white rounded-[7px] shadow-2xl overflow-hidden border border-slate-200 p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150 cursor-default"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900">
                  Xác nhận xóa {selectedProposalIds.length} đề xuất đã chọn
                </h3>
                <button
                  type="button"
                  onClick={() => setIsBatchDeleteModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 p-1.5 rounded-[7px] hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                Bạn có chắc chắn muốn xóa <strong>{selectedProposalIds.length}</strong> đề xuất lộ trình đã chọn? Thao tác này sẽ loại bỏ vĩnh viễn các đề xuất này khỏi hệ thống và không thể hoàn tác.
              </p>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsBatchDeleteModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-[7px] transition-colors cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  disabled={isBatchDeleting}
                  onClick={handleBatchDeleteProposals}
                  className="px-5 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-[7px] shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isBatchDeleting ? "Đang xóa..." : `Xác nhận xóa (${selectedProposalIds.length})`}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ── 8. MODAL XÁC NHẬN XÓA LỘ TRÌNH ── */}
      {deletingRoadmapId &&
        createPortal(
          <div
            onClick={() => setDeletingRoadmapId(null)}
            className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 font-sans cursor-pointer"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white rounded-[7px] shadow-2xl overflow-hidden border border-slate-200 p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150 cursor-default"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900">
                  Xác nhận xóa lộ trình
                </h3>
                <button
                  type="button"
                  onClick={() => setDeletingRoadmapId(null)}
                  className="text-slate-400 hover:text-slate-600 p-1.5 rounded-[7px] hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                Bạn có chắc chắn muốn xóa lộ trình học tập này khỏi hệ thống? Thao tác này không thể hoàn tác.
              </p>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeletingRoadmapId(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-[7px] transition-colors cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const id = deletingRoadmapId;
                    setDeletingRoadmapId(null);
                    try {
                      await roadmapService.deleteRoadmapAsync(id);
                      toast.success("Đã xóa lộ trình!");
                      await fetchRoadmaps();
                    } catch (err: any) {
                      toast.error("Lỗi: " + (err.message || ""));
                    }
                  }}
                  className="px-5 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-[7px] shadow-xs transition-colors cursor-pointer"
                >
                  Xác nhận xóa
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
