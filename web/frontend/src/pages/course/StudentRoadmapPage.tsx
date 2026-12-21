import { useState, useEffect } from "react";
import {
  RotateCcw,
  ChevronRight,
  Check,
  CheckCircle2,
  Play,
  ListFilter,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { roadmapService } from "@/services/roadmap.service";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import type { Roadmap, RoadmapStep } from "@/types/roadmap.types";
import type { UdemyCourse } from "@/types";
import OnboardingSurveyModal from "@/components/modals/OnboardingSurveyModal";
import { certificateService } from "@/services/certificate/certificate.service";
import { toast } from "sonner";

export default function StudentRoadmapPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();

  const [allRoadmaps, setAllRoadmaps] = useState<Roadmap[]>([]);
  const [activeRoadmap, setActiveRoadmap] = useState<Roadmap | null>(null);
  const [enrolledCourses, setEnrolledCourses] = useState<Array<UdemyCourse & { progress?: number }>>([]);
  const [isSurveyModalOpen, setIsSurveyModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isClaiming, setIsClaiming] = useState(false);
  const [claimedRoadmapIds, setClaimedRoadmapIds] = useState<string[]>([]);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const roadmaps = (await roadmapService.getRoadmapsAsync()) || [];
        setAllRoadmaps(roadmaps);

        let survey = null;
        const userId = user?.id || (user as any)?._id;
        if (userId) {
          certificateService.getMyIssuedCertificates().then((certs) => {
            const roadmapCerts = (certs || []).filter((c) => c.cert_type === "roadmap");
            setClaimedRoadmapIds(roadmapCerts.map((c) => c.reference_id));
          }).catch(() => {});

          const raw = localStorage.getItem(`user_onboarding_survey_${userId}`);
          if (raw) {
            try {
              survey = JSON.parse(raw);
            } catch {}
          }
        }

        if (!survey && (user as any)?.onboarding_survey && Object.keys((user as any).onboarding_survey).length > 0) {
          survey = (user as any).onboarding_survey;
        }

        // 1. Resolve matching roadmap from URL parameters (id, slug, role, title)
        const urlId = searchParams.get("id");
        const urlSlug = searchParams.get("slug");
        const urlRole = searchParams.get("role") || searchParams.get("targetRole");
        const urlTitle = searchParams.get("title");

        let matchedRoadmap: Roadmap | null = null;
        if (urlId) {
          matchedRoadmap = roadmaps.find((r) => String(r.id) === String(urlId) || String((r as any)._id) === String(urlId)) || null;
        }
        if (!matchedRoadmap && urlSlug) {
          matchedRoadmap = roadmaps.find((r) => r.slug && r.slug.toLowerCase() === urlSlug.toLowerCase()) || null;
        }
        if (!matchedRoadmap && urlTitle) {
          matchedRoadmap = roadmaps.find(
            (r) =>
              r.title.toLowerCase().includes(urlTitle.toLowerCase()) ||
              urlTitle.toLowerCase().includes(r.title.toLowerCase())
          ) || null;
        }
        if (!matchedRoadmap && urlRole) {
          matchedRoadmap = roadmaps.find(
            (r) =>
              (r.targetRole && r.targetRole.toLowerCase().includes(urlRole.toLowerCase())) ||
              r.title.toLowerCase().includes(urlRole.toLowerCase())
          ) || null;
        }

        // 2. If no URL param match, fallback to onboarding survey or first roadmap
        if (!matchedRoadmap && roadmaps.length > 0) {
          const targetTitle = survey?.selectedRoadmap || survey?.interests?.[0];
          if (targetTitle) {
            matchedRoadmap = roadmaps.find(
              (r) =>
                r.title.toLowerCase() === targetTitle.toLowerCase() ||
                r.targetRole?.toLowerCase() === targetTitle.toLowerCase()
            ) || null;
          }
        }

        const chosen = matchedRoadmap || roadmaps[0] || null;
        setActiveRoadmap(chosen);

        if (chosen) {
          const rId = chosen.id || (chosen as any)._id;
          if (rId && !searchParams.get("id")) {
            setSearchParams({ id: rId }, { replace: true });
          }
        }

        try {
          const myCourses = await udemyCourseService.getMyEnrolledCourses();
          setEnrolledCourses(myCourses || []);
        } catch (e) {
          console.warn("Could not load enrolled courses:", e);
        }
      } catch (err) {
        console.warn("Error loading roadmap page:", err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [user, isSurveyModalOpen]);

  // Synchronize when searchParams changes (e.g. user clicked roadmap card from AI modal)
  useEffect(() => {
    if (allRoadmaps.length === 0) return;

    const urlId = searchParams.get("id");
    const urlSlug = searchParams.get("slug");
    const urlRole = searchParams.get("role") || searchParams.get("targetRole");
    const urlTitle = searchParams.get("title");

    if (!urlId && !urlSlug && !urlRole && !urlTitle) return;

    let matched: Roadmap | undefined;
    if (urlId) {
      matched = allRoadmaps.find(
        (r) => String(r.id) === String(urlId) || String((r as any)._id) === String(urlId)
      );
    }
    if (!matched && urlSlug) {
      matched = allRoadmaps.find(
        (r) => r.slug && r.slug.toLowerCase() === urlSlug.toLowerCase()
      );
    }
    if (!matched && urlTitle) {
      matched = allRoadmaps.find(
        (r) =>
          r.title.toLowerCase().includes(urlTitle.toLowerCase()) ||
          urlTitle.toLowerCase().includes(r.title.toLowerCase())
      );
    }
    if (!matched && urlRole) {
      matched = allRoadmaps.find(
        (r) =>
          (r.targetRole && r.targetRole.toLowerCase().includes(urlRole.toLowerCase())) ||
          r.title.toLowerCase().includes(urlRole.toLowerCase())
      );
    }

    if (matched) {
      const currentId = activeRoadmap ? (activeRoadmap.id || (activeRoadmap as any)._id) : null;
      const newId = matched.id || (matched as any)._id;
      if (currentId !== newId) {
        setActiveRoadmap(matched);
      }
    }
  }, [searchParams, allRoadmaps]);

  // Support custom event for immediate responsive switching from chat modal
  useEffect(() => {
    const handleCustomSelect = (e: any) => {
      const { id, slug, title } = e.detail || {};
      if (!allRoadmaps.length) return;
      const matched = allRoadmaps.find(
        (r) =>
          (id && (String(r.id) === String(id) || String((r as any)._id) === String(id))) ||
          (slug && r.slug && r.slug.toLowerCase() === slug.toLowerCase()) ||
          (title && r.title.toLowerCase() === title.toLowerCase())
      );
      if (matched) {
        setActiveRoadmap(matched);
        const rId = matched.id || (matched as any)._id;
        if (rId) setSearchParams({ id: rId });
      }
    };

    window.addEventListener("studyhub_select_roadmap", handleCustomSelect);
    return () => window.removeEventListener("studyhub_select_roadmap", handleCustomSelect);
  }, [allRoadmaps]);

  useEffect(() => {
    if (activeRoadmap) {
      try {
        if (activeRoadmap.title) localStorage.setItem("studyhub_selected_roadmap", activeRoadmap.title);
        const rId = activeRoadmap.id || (activeRoadmap as any)._id;
        if (rId) localStorage.setItem("studyhub_selected_roadmap_id", rId);
      } catch {}
    }
  }, [activeRoadmap]);

  const handleSelectRoadmap = (roadmapId: string) => {
    const selected = allRoadmaps.find((r) => r.id === roadmapId || (r as any)._id === roadmapId);
    if (selected) {
      setActiveRoadmap(selected);
      setSearchParams({ id: roadmapId });

      try {
        localStorage.setItem("studyhub_selected_roadmap", selected.title);
        localStorage.setItem("studyhub_selected_roadmap_id", selected.id || (selected as any)._id || "");
        const existingSurvey = localStorage.getItem("studyhub_user_survey");
        if (existingSurvey) {
          const parsed = JSON.parse(existingSurvey);
          parsed.selectedRoadmap = selected.title;
          localStorage.setItem("studyhub_user_survey", JSON.stringify(parsed));
        }
      } catch {}
    }
  };

  const getStepStatus = (step: RoadmapStep) => {
    const rawCourseId =
      typeof step.courseId === "object" && step.courseId !== null
        ? (step.courseId as any)._id || (step.courseId as any).id
        : step.courseId;

    if (!enrolledCourses || enrolledCourses.length === 0) {
      return {
        isEnrolled: false,
        isCompleted: false,
        inProgress: false,
        progress: 0,
        matchedCourse: null,
        courseId: rawCourseId || undefined,
      };
    }

    const matched = enrolledCourses.find(
      (c) =>
        (rawCourseId && (c.id === rawCourseId || (c as any)._id === rawCourseId)) ||
        c.title.toLowerCase().includes(step.courseTitle.toLowerCase()) ||
        step.courseTitle.toLowerCase().includes(c.title.toLowerCase())
    );

    if (!matched) {
      return {
        isEnrolled: false,
        isCompleted: false,
        inProgress: false,
        progress: 0,
        matchedCourse: null,
        courseId: rawCourseId || undefined,
      };
    }

    const prog = matched.progress || 0;
    const isCompleted = prog >= 100;
    const inProgress = prog > 0 && prog < 100;

    return {
      isEnrolled: true,
      isCompleted,
      inProgress,
      progress: prog,
      matchedCourse: matched,
      courseId: matched.id || (matched as any)._id || rawCourseId || undefined,
    };
  };

  const handleNavigateToStepCourse = (
    step: RoadmapStep,
    resolvedCourseId?: string,
    isEnrolled?: boolean
  ) => {
    if (resolvedCourseId) {
      navigate(
        isEnrolled
          ? `/student/courses/${resolvedCourseId}`
          : `/student/courses/${resolvedCourseId}/detail`
      );
    } else if (step.courseTitle) {
      navigate(`/student/courses?search=${encodeURIComponent(step.courseTitle)}`);
    } else {
      navigate("/student/courses");
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-2 text-slate-400">
        <div className="h-7 w-7 border-3 border-[#0056D2] border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-medium text-slate-500">Đang tải dữ liệu lộ trình...</p>
      </div>
    );
  }

  if (!activeRoadmap || allRoadmaps.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <div className="bg-white rounded-[7px] border border-slate-200 p-8 text-center space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900">Chưa có Lộ trình học tập nào</h2>
            <p className="text-xs text-slate-500">
              Hãy thực hiện khảo sát ngắn để mở lộ trình cá nhân hoặc chọn lộ trình do Admin cấu hình.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsSurveyModalOpen(true)}
            className="px-4 py-2 rounded-[7px] bg-[#0056D2] hover:bg-blue-700 text-white font-semibold text-xs transition cursor-pointer"
          >
            Bắt đầu khảo sát lộ trình ngay
          </button>
        </div>

        <OnboardingSurveyModal
          isOpen={isSurveyModalOpen}
          onClose={() => setIsSurveyModalOpen(false)}
        />
      </div>
    );
  }

  const steps = activeRoadmap.steps || [];
  const completedStepsCount = steps.filter((s) => getStepStatus(s).isCompleted).length;
  const inProgressStepsCount = steps.filter((s) => getStepStatus(s).inProgress).length;
  const minRequired = activeRoadmap.minRequiredCourses || 1;
  const isEligibleForCertificate = completedStepsCount >= minRequired;
  const progressPercent = Math.min(100, Math.round((completedStepsCount / (minRequired || 1)) * 100));

  const currentRoadmapId = activeRoadmap.id || (activeRoadmap as any)._id || "";
  const isAlreadyClaimed = claimedRoadmapIds.includes(currentRoadmapId);

  const handleClaimRoadmap = async () => {
    if (!activeRoadmap || !currentRoadmapId) return;
    setIsClaiming(true);
    try {
      const res = await certificateService.claimRoadmapCertificate(currentRoadmapId);
      toast.success(
        `🎉 Chúc mừng ${res.studentName}! Bạn đã nhận Chứng chỉ "${res.roadmapTitle}" thành công!`
      );
      setClaimedRoadmapIds((prev) => [...prev, currentRoadmapId]);
      navigate("/student/profile?tab=certificates");
    } catch (err: any) {
      toast.error(err.message || "Không thể cấp chứng chỉ lộ trình vào lúc này");
    } finally {
      setIsClaiming(false);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto space-y-6 p-4 md:p-6 w-full font-sans text-slate-900">
      {/* ── Page Header Bar ── */}
      <div className="border-b border-slate-200 pb-3 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Lộ trình học tập cá nhân</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Theo dõi tiến độ hoàn thành các khóa học theo mục tiêu định hướng nghề nghiệp
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-48 sm:w-64">
            <ListFilter className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
            <select
              value={activeRoadmap.id || (activeRoadmap as any)._id}
              onChange={(e) => handleSelectRoadmap(e.target.value)}
              className="w-full pl-9 pr-8 py-2 rounded-[7px] border border-slate-200 bg-white text-slate-800 text-xs font-bold focus:outline-none focus:border-[#0056D2] focus:ring-2 focus:ring-[#0056D2]/20 cursor-pointer appearance-none shadow-2xs"
            >
              {allRoadmaps.map((r) => (
                <option key={r.id || (r as any)._id} value={r.id || (r as any)._id}>
                  {r.title} ({r.steps?.length || 0} khóa)
                </option>
              ))}
            </select>
            <ChevronRight className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 rotate-90 pointer-events-none" />
          </div>

          <button
            type="button"
            onClick={() => setIsSurveyModalOpen(true)}
            title="Làm lại khảo sát định hướng"
            className="p-2.5 rounded-[7px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition cursor-pointer shadow-2xs"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Summary Card */}
      <div className="bg-white rounded-[7px] border border-slate-200 p-6 space-y-5 shadow-2xs">
        <div className="flex items-center justify-between text-xs sm:text-sm border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">Mục tiêu nghề nghiệp:</span>
            <span className="font-bold text-slate-900 bg-blue-50 text-[#0056D2] px-2.5 py-0.5 rounded-[5px] border border-blue-100">
              {activeRoadmap.targetRole || activeRoadmap.title}
            </span>
          </div>
          <span className="text-slate-500 font-semibold">{steps.length} khóa học trong lộ trình</span>
        </div>

        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs sm:text-sm">
            <span className="text-slate-700 font-bold">
              Tiến độ nhận chứng chỉ ({completedStepsCount}/{minRequired} khóa tối thiểu)
            </span>
            <span className="font-extrabold text-[#0056D2] text-sm sm:text-base">{progressPercent}%</span>
          </div>
          <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#0056D2] rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Counters */}
        <div className="grid grid-cols-3 gap-3 text-center text-xs">
          <div className="p-3 rounded-[7px] bg-slate-50 border border-slate-200/80">
            <span className="text-slate-500 text-[11px] font-medium block">Đã hoàn thành</span>
            <span className="font-extrabold text-slate-900 text-sm">{completedStepsCount} khóa</span>
          </div>
          <div className="p-3 rounded-[7px] bg-blue-50/50 border border-blue-100">
            <span className="text-[#0056D2] text-[11px] font-medium block">Đang học</span>
            <span className="font-extrabold text-[#0056D2] text-sm">{inProgressStepsCount} khóa</span>
          </div>
          <div className="p-3 rounded-[7px] bg-slate-50 border border-slate-200/80">
            <span className="text-slate-500 text-[11px] font-medium block">Cần học tiếp</span>
            <span className="font-extrabold text-slate-900 text-sm">{Math.max(0, steps.length - completedStepsCount)} khóa</span>
          </div>
        </div>
      </div>

      {/* Certificate Notice */}
      {isEligibleForCertificate ? (
        <div className="p-4 rounded-[7px] bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold shadow-2xs">
          <span>🎉 Chúc mừng! Bạn đã hoàn thành đủ {minRequired} khóa học để nhận Chứng chỉ Lộ trình!</span>
          {isAlreadyClaimed ? (
            <button
              type="button"
              onClick={() => navigate("/student/profile?tab=certificates")}
              className="px-4 py-2 rounded-[7px] bg-emerald-700 text-white font-bold hover:bg-emerald-800 transition cursor-pointer whitespace-nowrap shadow-xs flex items-center gap-1.5"
            >
              <CheckCircle2 className="h-4 w-4" />
              Đã nhận chứng chỉ • Xem ngay
            </button>
          ) : (
            <button
              type="button"
              disabled={isClaiming}
              onClick={handleClaimRoadmap}
              className="px-4 py-2 rounded-[7px] bg-emerald-600 text-white font-bold hover:bg-emerald-700 disabled:opacity-60 transition cursor-pointer whitespace-nowrap shadow-xs flex items-center gap-1.5"
            >
              {isClaiming ? (
                <>
                  <span className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Đang cấp chứng chỉ...
                </>
              ) : (
                "Nhận chứng chỉ"
              )}
            </button>
          )}
        </div>
      ) : (
        <div className="p-4 rounded-[7px] bg-slate-50 border border-slate-200 text-slate-600 text-xs sm:text-sm font-medium">
           Cần hoàn thành thêm <strong className="text-slate-900 font-bold">{Math.max(0, minRequired - completedStepsCount)} khóa học nữa</strong> để tự động nhận Chứng chỉ Lộ trình.
        </div>
      )}

      {/* Visual Roadmap Tree */}
      <div className="bg-white rounded-[7px] border border-slate-200 p-6 space-y-6 shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-sm font-bold text-slate-900">Sơ đồ Cây Lộ trình ({steps.length} chặng)</h2>
        </div>

        <div className="relative pl-9 space-y-4 before:absolute before:left-4 before:top-4 before:bottom-4 before:w-0.5 before:bg-slate-200">
          {steps.map((step, index) => {
            const { isEnrolled, isCompleted, inProgress, progress, courseId } = getStepStatus(step);
            const stepNum = index + 1;

            return (
              <div key={step.id || index} className="relative">
                {/* Connector Circle */}
                <div
                  className={`absolute -left-9 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full text-xs font-bold flex items-center justify-center z-10 shadow-xs ${
                    isCompleted
                      ? "bg-emerald-600 text-white ring-4 ring-white"
                      : inProgress
                      ? "bg-[#0056D2] text-white ring-4 ring-white"
                      : "bg-slate-100 text-slate-500 border border-slate-300 ring-4 ring-white"
                  }`}
                >
                  {isCompleted ? (
                    <Check className="h-4 w-4 stroke-[3]" />
                  ) : inProgress ? (
                    <Play className="h-3.5 w-3.5 fill-white ml-0.5" />
                  ) : (
                    <span>{stepNum}</span>
                  )}
                </div>

                {/* Step Item */}
                <div
                  onClick={() => handleNavigateToStepCourse(step, courseId, isEnrolled)}
                  className={`p-3.5 rounded-[7px] border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all cursor-pointer ${
                    isCompleted
                      ? "bg-emerald-50/40 border-emerald-300 hover:border-emerald-400 shadow-2xs"
                      : inProgress
                      ? "bg-blue-50/40 border-blue-200 hover:border-blue-400 shadow-2xs"
                      : "bg-white border-slate-200 hover:border-[#0056D2] hover:bg-blue-50/20 shadow-2xs"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-bold text-slate-500">Chặng {stepNum}</span>
                      {step.fieldCategory && (
                        <span className="px-1.5 py-0.5 rounded-[5px] bg-slate-100 text-slate-600 font-medium">
                          {step.fieldCategory}
                        </span>
                      )}
                      {isCompleted && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] bg-emerald-100 text-emerald-800 font-bold border border-emerald-200">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          Đã hoàn thành (100%)
                        </span>
                      )}
                      {inProgress && (
                        <span className="inline-flex items-center gap-1 text-[#0056D2] font-semibold">
                          • Đang học ({progress}%)
                        </span>
                      )}
                    </div>

                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug group-hover:text-[#0056D2]">
                      {step.courseTitle}
                    </h3>
                  </div>

                  <div className="shrink-0">
                    {isCompleted ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleNavigateToStepCourse(step, courseId, isEnrolled);
                        }}
                        className="px-3.5 py-1.5 rounded-[7px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-white" />
                        <span>Đã hoàn thành</span>
                      </button>
                    ) : inProgress ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleNavigateToStepCourse(step, courseId, isEnrolled);
                        }}
                        className="px-3.5 py-1.5 rounded-[7px] bg-[#0056D2] hover:bg-blue-700 text-white text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 shadow-xs"
                      >
                        <Play className="h-3 w-3 fill-white ml-0.5" />
                        <span>Học tiếp</span>
                      </button>
                    ) : isEnrolled ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleNavigateToStepCourse(step, courseId, isEnrolled);
                        }}
                        className="px-3.5 py-1.5 rounded-[7px] bg-[#0056D2] hover:bg-blue-700 text-white text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 shadow-xs"
                      >
                        <Play className="h-3 w-3 fill-white ml-0.5" />
                        <span>Vào học</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleNavigateToStepCourse(step, courseId, isEnrolled);
                        }}
                        className="px-3.5 py-1.5 rounded-[7px] border border-slate-300 bg-white hover:border-[#0056D2] hover:text-[#0056D2] text-slate-700 text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
                      >
                        <span>Mua khóa học</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <OnboardingSurveyModal
        isOpen={isSurveyModalOpen}
        onClose={() => setIsSurveyModalOpen(false)}
      />
    </div>
  );
}
