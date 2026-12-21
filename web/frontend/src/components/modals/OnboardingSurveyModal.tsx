import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { X, ArrowRight, ArrowLeft, Check, Sparkles, Loader2, Rocket } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { roadmapService } from "@/services/roadmap.service";
import { useAuth } from "@/context/AuthContext";

interface OnboardingSurveyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function OnboardingSurveyModal({ isOpen, onClose }: OnboardingSurveyModalProps) {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCompletedScreen, setIsCompletedScreen] = useState(false);

  // Form State
  const [goal, setGoal] = useState("Tìm việc trong ngành IT");
  const [interests, setInterests] = useState<string[]>([]);
  const [level, setLevel] = useState("Biết cơ bản");
  const [source, setSource] = useState("Google Search");
  const [weeklyTime, setWeeklyTime] = useState("3 - 5 giờ / tuần");
  const [duration, setDuration] = useState("3 - 6 tháng");

  // Dynamic Roadmaps from Admin (Quản lý Lộ trình)
  const [adminRoadmaps, setAdminRoadmaps] = useState<string[]>([]);
  const [isLoadingRoadmaps, setIsLoadingRoadmaps] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    async function loadRoadmaps() {
      setIsLoadingRoadmaps(true);
      try {
        // Fetch only Roadmaps created by Admin from MongoDB Atlas DB / LocalStorage
        const roadmaps = (await roadmapService.getRoadmapsAsync()) || [];
        const roadmapTitles = roadmaps.map((r) => r.title);

        if (isMounted && roadmapTitles.length > 0) {
          setAdminRoadmaps(roadmapTitles);
          setInterests((prev) => {
            const validSelected = prev.filter((item) => roadmapTitles.includes(item));
            return validSelected.length > 0 ? validSelected : [roadmapTitles[0]];
          });
        }
      } catch (err) {
        console.warn("Lỗi khi tải danh sách lộ trình từ Admin:", err);
      } finally {
        if (isMounted) setIsLoadingRoadmaps(false);
      }
    }

    loadRoadmaps();
    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const totalSteps = 6;

  const handleNext = () => {
    if (currentStep < totalSteps) {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const toggleInterest = (val: string) => {
    setInterests([val]);
  };

  const { user, updateUser } = useAuth();

  const saveUserSurveyPayload = (surveyPayload: any) => {
    const userId = user?.id || (user as any)?._id;
    if (userId) {
      localStorage.setItem(`user_onboarding_survey_${userId}`, JSON.stringify(surveyPayload));
    }
    // Remove global un-scoped legacy key to prevent leaking to other accounts
    localStorage.removeItem("user_onboarding_survey");

    if (updateUser) {
      updateUser({ onboarding_survey: surveyPayload } as any);
    }
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    const surveyPayload = {
      goal,
      interests,
      level,
      source,
      weekly_time: weeklyTime,
      duration,
    };

    try {
      const token = localStorage.getItem("auth_token") || localStorage.getItem("token") || localStorage.getItem("studyhub_token");
      await fetch(
        `${import.meta.env.VITE_API_URL || "http://localhost:5000/api"}/student/onboarding-survey`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(surveyPayload),
        }
      );

      saveUserSurveyPayload(surveyPayload);
      toast.success("Cảm ơn bạn đã khảo sát! Đã lưu kết quả thành công.");
      setIsCompletedScreen(true);
    } catch (err) {
      console.warn("Lỗi khi gửi khảo sát:", err);
      saveUserSurveyPayload(surveyPayload);
      toast.success("Cảm ơn bạn đã khảo sát! Đã ghi nhận câu trả lời.");
      setIsCompletedScreen(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getSuggestedRoadmaps = () => {
    const rawRoadmaps = roadmapService.getRoadmaps() || [];
    if (interests.length > 0) {
      const filtered = rawRoadmaps.filter((r) => interests.includes(r.title));
      if (filtered.length > 0) {
        return filtered.map((r) => ({
          id: r.id,
          title: r.title,
          stepsCount: r.steps?.length || 0,
          targetRole: r.targetRole || "Lộ trình đào tạo chuẩn"
        }));
      }
    }
    return rawRoadmaps.slice(0, 1).map((r) => ({
      id: r.id,
      title: r.title,
      stepsCount: r.steps?.length || 0,
      targetRole: r.targetRole || "Lộ trình đào tạo chuẩn"
    }));
  };

  const handleSelectRoadmap = (roadmapTitle: string) => {
    const surveyPayload = {
      goal,
      interests: [roadmapTitle],
      selectedRoadmap: roadmapTitle,
      level,
      source,
      weekly_time: weeklyTime,
      duration,
    };
    saveUserSurveyPayload(surveyPayload);
    toast.success(`Đã chọn lộ trình: ${roadmapTitle}`);
    onClose();
    setIsCompletedScreen(false);
    setCurrentStep(1);
    navigate("/student/roadmap");
  };

  const handleFinishAndRedirect = () => {
    const rawRoadmaps = roadmapService.getRoadmaps() || [];
    const firstTitle = rawRoadmaps[0]?.title || "Lộ trình đào tạo";
    const surveyPayload = {
      goal,
      interests,
      selectedRoadmap: interests[0] || firstTitle,
      level,
      source,
      weekly_time: weeklyTime,
      duration,
    };
    saveUserSurveyPayload(surveyPayload);
    onClose();
    setIsCompletedScreen(false);
    setCurrentStep(1);
    navigate("/student/roadmap");
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[99999] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full max-w-lg rounded-[7px] border border-slate-200 shadow-xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200 cursor-default text-slate-900"
      >
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-slate-100 flex items-center justify-between relative">
          <div className="w-full text-center pr-6 pl-6">
            <span className="text-xs font-bold text-[#0056D2] uppercase tracking-wider block">
              {isCompletedScreen ? "Hoàn tất khảo sát" : `Khảo sát lộ trình (${currentStep}/${totalSteps})`}
            </span>
          </div>
          <button
            onClick={onClose}
            className="absolute right-4 top-5 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {isCompletedScreen ? (
          <div className="p-6 space-y-5">
            <div className="text-center space-y-2 flex flex-col items-center">
              <div className="h-12 w-12 rounded-full bg-amber-50 text-amber-600 border border-amber-200/80 flex items-center justify-center shadow-2xs">
                <Rocket className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-black text-slate-900">
                Đã tìm thấy lộ trình phù hợp!
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 font-medium leading-relaxed max-w-sm mx-auto">
                Dựa trên câu trả lời của bạn, đây là gợi ý lộ trình phù hợp từ StudyHub
              </p>
            </div>

            {/* List of recommended roadmaps */}
            <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
              {getSuggestedRoadmaps().map((rm) => (
                <div
                  key={rm.id || rm.title}
                  onClick={() => handleSelectRoadmap(rm.title)}
                  className="p-4 rounded-[7px] border-2 border-blue-600/30 hover:border-[#0056D2] bg-blue-50/40 hover:bg-blue-50 flex items-center justify-between transition cursor-pointer group shadow-xs"
                >
                  <div className="space-y-1">
                    <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 group-hover:text-[#0056D2] transition">
                      {rm.title}
                    </h4>
                    <p className="text-[11px] text-slate-500 font-medium">
                      {rm.stepsCount} khóa học · {rm.targetRole || "Lộ trình đào tạo chuẩn"}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Footer Actions */}
            <div className="pt-3 flex items-center justify-between gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setIsCompletedScreen(false);
                  setCurrentStep(1);
                }}
                className="px-4 py-2.5 rounded-[7px] border border-slate-200 bg-white text-slate-700 font-bold text-xs hover:bg-slate-50 transition cursor-pointer"
              >
                Làm lại khảo sát
              </button>
              <button
                type="button"
                onClick={handleFinishAndRedirect}
                className="px-5 py-2.5 rounded-[7px] bg-[#0056D2] hover:bg-blue-700 text-white font-extrabold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                <span>Bắt đầu lộ trình</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Progress Bar */}
            <div className="h-1 w-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-[#0056D2] transition-all duration-300"
                style={{ width: `${(currentStep / totalSteps) * 100}%` }}
              />
            </div>

            {/* Body Content by Step */}
            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              {/* ── STEP 1: Mục tiêu học tập ── */}
              {currentStep === 1 && (
                <div className="space-y-4">
                  <div>
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Bước 1/6</p>
                    <h3 className="text-base sm:text-lg font-black text-slate-900">
                      Mục tiêu học tập của bạn là gì?
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">Chọn mục tiêu phù hợp nhất với bạn</p>
                  </div>

                  <div className="space-y-2.5">
                    {[
                      { icon: "💼", title: "Tìm việc trong ngành IT" },
                      { icon: "🎓", title: "Chuẩn bị cho kỳ thực tập" },
                      { icon: "🚀", title: "Nâng cao kỹ năng hiện tại" },
                      { icon: "🔄", title: "Chuyển ngành sang IT" },
                      { icon: "❤️", title: "Học vì sở thích" },
                      { icon: "💻", title: "Làm dự án cá nhân" },
                    ].map((item) => {
                      const selected = goal === item.title;
                      return (
                        <button
                          key={item.title}
                          type="button"
                          onClick={() => setGoal(item.title)}
                          className={`w-full p-3.5 rounded-[7px] border text-left flex items-center justify-between transition cursor-pointer ${
                            selected
                              ? "border-[#0056D2] bg-blue-50/70 text-[#0056D2] shadow-xs"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-lg">{item.icon}</span>
                            <span className="text-xs sm:text-sm font-bold">{item.title}</span>
                          </div>
                          {selected && <Check className="h-4 w-4 text-[#0056D2]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ── STEP 2: Lộ trình hứng thú ── */}
              {currentStep === 2 && (
                <div className="space-y-4">
                  <div>
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Bước 2/6</p>
                    <h3 className="text-base sm:text-lg font-black text-slate-900">
                      Bạn hứng thú với lộ trình nào?
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">Chọn 1 lộ trình bạn hứng thú nhất</p>
                  </div>

                  {isLoadingRoadmaps ? (
                    <div className="py-8 flex flex-col items-center justify-center gap-2 text-slate-400">
                      <Loader2 className="h-6 w-6 animate-spin text-[#0056D2]" />
                      <span className="text-xs font-semibold">Đang tải danh sách lộ trình từ Admin...</span>
                    </div>
                  ) : adminRoadmaps.length === 0 ? (
                    <div className="p-6 text-center text-slate-500 text-xs font-medium bg-slate-50 rounded-[7px] border border-slate-200">
                      Chưa có lộ trình nào được Admin tạo trong hệ thống.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {adminRoadmaps.map((roadmapTitle) => {
                        const selected = interests.includes(roadmapTitle);
                        return (
                          <button
                            key={roadmapTitle}
                            type="button"
                            onClick={() => toggleInterest(roadmapTitle)}
                            className={`w-full p-3.5 rounded-[7px] border text-left flex items-center justify-between transition cursor-pointer ${
                              selected
                                ? "border-[#0056D2] bg-blue-50/70 text-[#0056D2] shadow-xs"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <span className="text-xs sm:text-sm font-bold">{roadmapTitle}</span>
                            <div
                              className={`h-5 w-5 rounded-md border flex items-center justify-center ${
                                selected
                                  ? "bg-[#0056D2] border-[#0056D2] text-white"
                                  : "border-slate-300 bg-white"
                              }`}
                            >
                              {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ── STEP 3: Trình độ hiện tại ── */}
              {currentStep === 3 && (
                <div className="space-y-4">
                  <div>
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Bước 3/6</p>
                    <h3 className="text-base sm:text-lg font-black text-slate-900">
                      Trình độ hiện tại của bạn?
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">Chọn mức độ phù hợp nhất</p>
                  </div>

                  <div className="space-y-2.5">
                    {[
                      "Chưa biết lập trình",
                      "Biết cơ bản",
                      "Đã làm vài project",
                      "Có thể tự xây dựng project",
                      "Đã có kinh nghiệm thực tế",
                    ].map((lvl) => {
                      const selected = level === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setLevel(lvl)}
                          className={`w-full p-3.5 rounded-[7px] border text-left flex items-center justify-between transition cursor-pointer ${
                            selected
                              ? "border-[#0056D2] bg-blue-50/70 text-[#0056D2] shadow-xs"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span className="text-xs sm:text-sm font-bold">{lvl}</span>
                          <div
                            className={`h-4 w-4 rounded-full border-2 flex items-center justify-center ${
                              selected
                                ? "border-[#0056D2] bg-white"
                                : "border-slate-300"
                            }`}
                          >
                            {selected && <div className="h-2 w-2 rounded-full bg-[#0056D2]" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ── STEP 4: Nguồn biết đến StudyHub ── */}
              {currentStep === 4 && (
                <div className="space-y-4">
                  <div>
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Bước 4/6</p>
                    <h3 className="text-base sm:text-lg font-black text-slate-900">
                      Bạn biết đến StudyHub từ đâu?
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">Chọn kênh bạn tìm thấy chúng tôi</p>
                  </div>

                  <div className="space-y-2.5">
                    {[
                      { icon: "🌐", title: "Facebook / Mạng xã hội" },
                      { icon: "🔍", title: "Google Search" },
                      { icon: "🎬", title: "Youtube / Video" },
                      { icon: "👥", title: "Bạn bè, đồng nghiệp giới thiệu" },
                      { icon: "🏫", title: "Trường đại học / Trung tâm" },
                      { icon: "📰", title: "Bài báo, truyền thông" },
                    ].map((item) => {
                      const selected = source === item.title;
                      return (
                        <button
                          key={item.title}
                          type="button"
                          onClick={() => setSource(item.title)}
                          className={`w-full p-3.5 rounded-[7px] border text-left flex items-center justify-between transition cursor-pointer ${
                            selected
                              ? "border-[#0056D2] bg-blue-50/70 text-[#0056D2] shadow-xs"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-lg">{item.icon}</span>
                            <span className="text-xs sm:text-sm font-bold">{item.title}</span>
                          </div>
                          {selected && <Check className="h-4 w-4 text-[#0056D2]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ── STEP 5: Thời gian học mỗi tuần ── */}
              {currentStep === 5 && (
                <div className="space-y-4">
                  <div>
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Bước 5/6</p>
                    <h3 className="text-base sm:text-lg font-black text-slate-900">
                      Thời gian bạn có thể học mỗi tuần?
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">Chọn thời gian bạn sẵn sàng cam kết</p>
                  </div>

                  <div className="space-y-2.5">
                    {[
                      "1 - 3 giờ / tuần",
                      "3 - 5 giờ / tuần",
                      "5 - 10 giờ / tuần",
                      "Trên 10 giờ / tuần",
                    ].map((t) => {
                      const selected = weeklyTime === t;
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setWeeklyTime(t)}
                          className={`w-full p-3.5 rounded-[7px] border text-left flex items-center justify-between transition cursor-pointer ${
                            selected
                              ? "border-[#0056D2] bg-blue-50/70 text-[#0056D2] shadow-xs"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span className="text-xs sm:text-sm font-bold">{t}</span>
                          <div
                            className={`h-4 w-4 rounded-full border-2 flex items-center justify-center ${
                              selected
                                ? "border-[#0056D2] bg-white"
                                : "border-slate-300"
                            }`}
                          >
                            {selected && <div className="h-2 w-2 rounded-full bg-[#0056D2]" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ── STEP 6: Thời gian hoàn thành ── */}
              {currentStep === 6 && (
                <div className="space-y-4">
                  <div>
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Bước 6/6</p>
                    <h3 className="text-base sm:text-lg font-black text-slate-900">
                      Bạn muốn hoàn thành lộ trình trong bao lâu?
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">Chọn mục tiêu hoàn thành của bạn</p>
                  </div>

                  <div className="space-y-2.5">
                    {[
                      "1 - 3 tháng",
                      "3 - 6 tháng",
                      "6 - 12 tháng",
                      "Hơn 12 tháng",
                      "Không giới hạn",
                    ].map((dur) => {
                      const selected = duration === dur;
                      return (
                        <button
                          key={dur}
                          type="button"
                          onClick={() => setDuration(dur)}
                          className={`w-full p-3.5 rounded-[7px] border text-left flex items-center justify-between transition cursor-pointer ${
                            selected
                              ? "border-[#0056D2] bg-blue-50/70 text-[#0056D2] shadow-xs"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span className="text-xs sm:text-sm font-bold">{dur}</span>
                          <div
                            className={`h-4 w-4 rounded-full border-2 flex items-center justify-center ${
                              selected
                                ? "border-[#0056D2] bg-white"
                                : "border-slate-300"
                            }`}
                          >
                            {selected && <div className="h-2 w-2 rounded-full bg-[#0056D2]" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-slate-50/50">
              {currentStep > 1 ? (
                <button
                  type="button"
                  onClick={handleBack}
                  className="px-4 py-2 rounded-[7px] border border-slate-200 bg-white text-slate-700 font-bold text-xs hover:bg-slate-50 transition cursor-pointer flex items-center gap-1.5"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Quay lại
                </button>
              ) : (
                <div />
              )}

              {currentStep < totalSteps ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="px-5 py-2.5 rounded-[7px] bg-[#0056D2] hover:bg-blue-700 text-white font-extrabold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-xs"
                >
                  <span>Tiếp tục</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleSubmit}
                  className="px-6 py-2.5 rounded-[7px] bg-[#0056D2] hover:bg-blue-700 text-white font-extrabold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-xs disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <span>Đang xử lý...</span>
                  ) : (
                    <>
                      <span>Xem kết quả lộ trình</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
