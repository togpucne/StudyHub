import { useState, useEffect, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import {
  User as UserIcon,
  Mail,
  Phone,
  Laptop,
  Eye,
  EyeOff,
  Camera,
  Loader2,
  X,
  Flame,
  AlertTriangle,
  Download,
  XCircle,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { courseService } from "@/services/course/course.service";
import { certificateService, CertificateData, IssuedCertificate as BlockchainIssuedCert } from "@/services/certificate/certificate.service";
import { levelService, xpRequired, coinReward, LevelInfoData } from "@/services/level.service";
import { streakService, DailyCheckInStatusData } from "@/services/streak.service";
import DailyCheckInModal from "@/components/modals/DailyCheckInModal";
import { CertificatePreview, getColorHex, resolveTemplateVariant } from "@/pages/teacher/certificate/CertificateDesignEditor";
import { CertificateFullRender } from "@/components/certificate/CertificateFullRender";
import { usePermission } from "@/hooks/usePermission";
import { fieldService, FieldData } from "@/services/course/field.service";
import { toast } from "sonner";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const getHeaders = () => {
  const token = localStorage.getItem("studyhub_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const pathname = typeof window !== "undefined" ? window.location.pathname : "";
  const isAdmin = user?.role === "admin" || pathname.startsWith("/admin");
  const isTeacher = (user?.role === "teacher" || pathname.startsWith("/teacher")) && !isAdmin;
  const isStaff = isTeacher || isAdmin;

  const { canAccess: canAccessBadges } = usePermission("s_badges");

  // Tab state: "info" | "teacher_profile" | "streak_xp" | "security" | "badges" | "certificates" | "blockchain_certs"
  const defaultTab = (searchParams.get("tab") as any) || "info";
  const [activeTab, setActiveTab] = useState<"info" | "teacher_profile" | "streak_xp" | "security" | "badges" | "certificates" | "blockchain_certs">(
    (isStaff || !canAccessBadges) && (defaultTab === "badges" || defaultTab === "certificates") ? "info" : defaultTab
  );

  useEffect(() => {
    if (!canAccessBadges && (activeTab === "badges" || activeTab === "certificates")) {
      setActiveTab("info");
    }
  }, [canAccessBadges, activeTab]);

  // Default avatar is /default-avatar.svg
  const defaultAvatar = "/default-avatar.svg";

  // Form states
  const defaultName = user?.name || (isAdmin ? "Quản Trị Viên" : isTeacher ? "Nguyễn Giáo Viên" : "Trần Văn Phú");
  const [name, setName] = useState(defaultName);
  const [phone, setPhone] = useState(user?.phone || "");
  const [major, setMajor] = useState(
    user?.major || user?.department || (isAdmin ? "Ban Quản lý Hệ thống" : isTeacher ? "Khoa Công nghệ thông tin" : "Công nghệ thông tin")
  );
  const [avatar, setAvatar] = useState(user?.avatar || defaultAvatar);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [availableFields, setAvailableFields] = useState<FieldData[]>([]);
  const [teacherFieldId, setTeacherFieldId] = useState<string>("");

  // Blockchain Web3 States
  const [blockchainCerts, setBlockchainCerts] = useState<BlockchainIssuedCert[]>([]);
  const [loadingBlockchainCerts, setLoadingBlockchainCerts] = useState(false);
  const [walletAddress, setWalletAddress] = useState((user as any)?.walletAddress || "");

  const fetchBlockchainCerts = async () => {
    setLoadingBlockchainCerts(true);
    try {
      const data = await certificateService.getMyIssuedCertificates();
      setBlockchainCerts(data);
    } catch (e) {
      console.warn("Lỗi nạp chứng chỉ blockchain:", e);
    } finally {
      setLoadingBlockchainCerts(false);
    }
  };

  useEffect(() => {
    fetchBlockchainCerts();
  }, [user?.id, (user as any)?._id]);

  useEffect(() => {
    fieldService.getFields().then((data) => {
      if (data) setAvailableFields(data);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (user) {
      if (user.name) setName(user.name);
      if (user.phone !== undefined) setPhone(user.phone || "");
      if (user.major !== undefined || user.department !== undefined) {
        setMajor(user.major || user.department || "");
      }
      if (user.avatar) setAvatar(user.avatar);

      const uId = user.id || (user as any)._id || "teacher-1";
      let savedProfile: any = null;
      try {
        const raw = localStorage.getItem(`studyhub_teacher_profile_${uId}`) || localStorage.getItem("studyhub_teacher_profile_global");
        if (raw) savedProfile = JSON.parse(raw);
      } catch {}

      const isDefaultTeacher = user.name?.toLowerCase().includes("nguyễn giáo viên");
      const deg = (user as any)?.degree || savedProfile?.degree || (isDefaultTeacher ? "Tiến sĩ CNTT - IUH" : "");
      const specArr = (user as any)?.specialties || savedProfile?.specialties;
      const spec = specArr
        ? (Array.isArray(specArr) ? specArr.join(", ") : specArr)
        : (isDefaultTeacher ? "Web, ReactJS, Node.js" : "");
      const defaultBio = "Tôi là giảng viên chuyên ngành Kỹ Thuật Phần Mềm, có kinh nghiệm 10 năm làm Leader Fullstack, từng đi du học ở Korean, Japan, Germany, hiện tại tôi đang làm giảng viên tại IUH.";
      const bioVal = (user as any)?.bio || savedProfile?.bio || (isDefaultTeacher ? defaultBio : "");
      const expVal = (user as any)?.experience || savedProfile?.experience || (isDefaultTeacher ? "10 năm Senior Engineer" : "");
      const locVal = (user as any)?.location || savedProfile?.location || (isDefaultTeacher ? "TP. HCM" : "");
      const webVal = (user as any)?.website || savedProfile?.website || (isDefaultTeacher ? "https://iuh.edu.vn" : "");
      const rawFId = (user as any)?.fieldId || (user as any)?.field_id || savedProfile?.fieldId || "";
      let fIdVal = typeof rawFId === "object" && rawFId !== null ? (rawFId._id || rawFId.id || "") : String(rawFId || "");
      if (availableFields.length > 0) {
        if (fIdVal) {
          const matchedField = availableFields.find((f) => f._id === fIdVal || (f as any).id === fIdVal || f.name === fIdVal);
          if (matchedField) {
            fIdVal = matchedField._id || (matchedField as any).id || matchedField.name;
          }
        } else if (isDefaultTeacher) {
          const defaultField = availableFields.find((f) =>
            f.name.toLowerCase().includes("web") ||
            f.name.toLowerCase().includes("công nghệ thông tin") ||
            f.name.toLowerCase().includes("phần mềm")
          ) || availableFields[0];
          if (defaultField) {
            fIdVal = defaultField._id || (defaultField as any).id || defaultField.name;
          }
        }
      }

      setTeacherDegree(deg);
      setTeacherSpecialties(spec);
      setTeacherBio(bioVal);
      setTeacherExperience(expVal);
      setTeacherLocation(locVal);
      setTeacherWebsite(webVal);
      setTeacherFieldId(fIdVal);
    }
  }, [user, availableFields]);

  // Teacher Professional Profile state (Only for teacher role)
  const userIdKey = user?.id || (user as any)?._id || "teacher-1";

  const [teacherDegree, setTeacherDegree] = useState("");
  const [teacherSpecialties, setTeacherSpecialties] = useState("");
  const [teacherBio, setTeacherBio] = useState("");
  const [teacherExperience, setTeacherExperience] = useState("");
  const [teacherLocation, setTeacherLocation] = useState("");
  const [teacherWebsite, setTeacherWebsite] = useState("");
  const [isSavingTeacherProfile, setIsSavingTeacherProfile] = useState(false);

  const handleSaveTeacherProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingTeacherProfile(true);

    try {
      const specialtiesArr = teacherSpecialties
        .split(",")
        .map((s: string) => s.trim())
        .filter(Boolean);

      const profilePayload = {
        degree: teacherDegree.trim(),
        specialties: specialtiesArr,
        fieldId: teacherFieldId,
        bio: teacherBio.trim(),
        experience: teacherExperience.trim(),
        location: teacherLocation.trim(),
        website: teacherWebsite.trim(),
        major: major.trim(),
        updatedAt: new Date().toISOString(),
      };

      localStorage.setItem(`studyhub_teacher_profile_${userIdKey}`, JSON.stringify(profilePayload));
      localStorage.setItem("studyhub_teacher_profile_global", JSON.stringify(profilePayload));

      updateUser({
        degree: teacherDegree.trim(),
        specialties: specialtiesArr,
        fieldId: teacherFieldId,
        bio: teacherBio.trim(),
        experience: teacherExperience.trim(),
        location: teacherLocation.trim(),
        major: major.trim(),
        department: major.trim(),
      } as any);

      // API update to MongoDB database
      try {
        const token = localStorage.getItem("studyhub_token");
        const res = await fetch(`${API_URL}/user/profile`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            degree: teacherDegree.trim(),
            specialties: specialtiesArr,
            fieldId: teacherFieldId || null,
            bio: teacherBio.trim(),
            experience: teacherExperience.trim(),
            location: teacherLocation.trim(),
            website: teacherWebsite.trim(),
            major: major.trim(),
          }),
        });

        if (res.ok) {
          const resData = await res.json();
          if (resData.user) {
            updateUser(resData.user);
          }
        }
      } catch (apiErr) {
        console.warn("API profile save error:", apiErr);
      }

      toast.success("Đã cập nhật hồ sơ chuyên môn Giảng viên thành công vào hệ thống!");
    } catch {
      toast.error("Không thể lưu hồ sơ giảng viên.");
    } finally {
      setIsSavingTeacherProfile(false);
    }
  };

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [isChangingPass, setIsChangingPass] = useState(false);
  const [isSavingInfo, setIsSavingInfo] = useState(false);

  // Badges & Certificates state dynamically fetched
  const [earnedBadges, setEarnedBadges] = useState<any[]>([]);
  const [earnedCertificates, setEarnedCertificates] = useState<any[]>([]);
  const [allTemplates, setAllTemplates] = useState<CertificateData[]>([]);
  const [selectedCertBadge, setSelectedCertBadge] = useState<any | null>(null);
  const [modalCertData, setModalCertData] = useState<CertificateData | null>(null);
  const [isModalCertLoading, setIsModalCertLoading] = useState(false);
  const [levelData, setLevelData] = useState<LevelInfoData | null>(null);
  const [streakStatus, setStreakStatus] = useState<DailyCheckInStatusData | null>(null);
  const [isProfileCheckInOpen, setIsProfileCheckInOpen] = useState(false);

  useEffect(() => {
    if (user?.role !== "student") return;
    levelService.getLevelInfo().then((data) => {
      if (data) setLevelData(data);
    });
    streakService.getStatus().then((data) => {
      if (data) setStreakStatus(data);
    });
  }, [user?.role, user?.level, user?.xp, user?.coinBalance]);

  const coinXpHistory = useMemo(() => {
    const userIdKey = user?.id || (user as any)?._id || "guest";
    const history: Array<{
      id: string;
      action: string;
      reward: string;
      xp: string;
      date: string;
      status: string;
      isSpent?: boolean;
      timestamp: number;
    }> = [];

    // 1. Daily Check-in History from DB
    if (streakStatus?.checkInHistory && streakStatus.checkInHistory.length > 0) {
      streakStatus.checkInHistory.forEach((item, idx) => {
        history.push({
          id: `checkin_${item.date}_${idx}`,
          action: item.isSunday ? "Điểm danh Chủ Nhật (Cuối tuần)" : "Điểm danh hằng ngày",
          reward: `+${item.coinsEarned} Coin`,
          xp: "+0 XP",
          date: item.date || "Gần đây",
          status: "Đã nhận",
          timestamp: item.createdAt ? new Date(item.createdAt).getTime() : Date.now() - idx * 86400000,
        });
      });
    }

    // 2. Redeemed Vouchers (Coin Spent)
    try {
      const rawVouchers = localStorage.getItem(`studyhub_my_vouchers_${userIdKey}`);
      if (rawVouchers) {
        const vouchers = JSON.parse(rawVouchers);
        if (Array.isArray(vouchers)) {
          vouchers.forEach((v: any, idx: number) => {
            const cost = v.pointsCost || v.cost || 0;
            const dateStr = v.redeemedAt
              ? new Date(v.redeemedAt).toISOString().split("T")[0]
              : "Đã đổi";
            history.push({
              id: `voucher_${v.code || idx}`,
              action: `Đổi voucher: ${v.title || "Ưu đãi"}`,
              reward: `-${cost} Coin`,
              xp: "+0 XP",
              date: dateStr,
              status: "Đã đổi",
              isSpent: true,
              timestamp: v.redeemedAt ? new Date(v.redeemedAt).getTime() : Date.now() - idx * 3600000,
            });
          });
        }
      }
    } catch (e) {
      console.warn("Failed to parse redeemed vouchers", e);
    }

    // 3. Level-up Milestones (for actual levels achieved > 0)
    const currentLvl = levelData?.level ?? user?.level ?? 0;
    if (currentLvl > 0) {
      for (let lvl = 1; lvl <= currentLvl; lvl++) {
        history.push({
          id: `levelup_${lvl}`,
          action: `Thăng cấp Cấp ${lvl}`,
          reward: `+${coinReward(lvl)} Coin`,
          xp: `+${xpRequired(lvl - 1 || 1)} XP`,
          date: lvl === currentLvl ? "Vừa xong" : "Thành tích",
          status: "Đã nhận",
          timestamp: Date.now() - (currentLvl - lvl) * 86400000 * 2,
        });
      }
    }

    // 4. Course Enrollments (real student enrollments)
    try {
      const rawEnrollments = localStorage.getItem("studyhub_udemy_enrollments_v2");
      if (rawEnrollments) {
        const enrollments = JSON.parse(rawEnrollments);
        if (Array.isArray(enrollments)) {
          const userEnrollments = enrollments.filter(
            (e: any) => e.userId === userIdKey || e.user_id === userIdKey
          );
          userEnrollments.forEach((e: any, idx: number) => {
            const dateStr = e.enrolledAt
              ? new Date(e.enrolledAt).toISOString().split("T")[0]
              : "Thành công";
            history.push({
              id: `enroll_${e.courseId || idx}`,
              action: `Ghi danh khóa học mới`,
              reward: "+50 Coin",
              xp: "+0 XP",
              date: dateStr,
              status: "Đã nhận",
              timestamp: e.enrolledAt ? new Date(e.enrolledAt).getTime() : Date.now() - 86400000 * 3,
            });
          });
        }
      }
    } catch (e) {
      console.warn("Failed to parse course enrollments", e);
    }

    // 5. Quiz Submissions (real completed quizzes)
    try {
      const rawQuizSubs = localStorage.getItem("studyhub_student_quiz_submissions_v4");
      if (rawQuizSubs) {
        const subs = JSON.parse(rawQuizSubs);
        if (Array.isArray(subs)) {
          const userSubs = subs.filter((s: any) => s.userId === userIdKey);
          userSubs.forEach((s: any, idx: number) => {
            const dateStr = s.submittedAt
              ? new Date(s.submittedAt).toISOString().split("T")[0]
              : "Thành công";
            history.push({
              id: `quiz_${s.id || idx}`,
              action: `Hoàn thành bài luyện tập Quiz`,
              reward: "+0 Coin",
              xp: "+30 XP",
              date: dateStr,
              status: "Đã nhận",
              timestamp: s.submittedAt ? new Date(s.submittedAt).getTime() : Date.now() - 86400000 * 4,
            });
          });
        }
      }
    } catch (e) {
      console.warn("Failed to parse quiz submissions", e);
    }

    // 6. Active learning ping if user has active XP but no other items
    const currentXp = levelData?.xp ?? user?.xp ?? 0;
    if (currentXp > 0 && history.length === 0) {
      history.push({
        id: "active_learning",
        action: "Học tập trực tuyến (Active session)",
        reward: "+0 Coin",
        xp: `+${currentXp} XP`,
        date: "Hôm nay",
        status: "Đã nhận",
        timestamp: Date.now(),
      });
    }

    // Sort descending by timestamp
    history.sort((a, b) => b.timestamp - a.timestamp);
    return history;
  }, [streakStatus, levelData, user]);

  useEffect(() => {
    if (isStaff) return;

    // Purge old mock / localStorage cache badges and roadmap certificates
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (
          key &&
          (key.startsWith("studyhub_user_badges_") ||
            key.startsWith("studyhub_user_issued_roadmap_certs_"))
        ) {
          localStorage.removeItem(key);
        }
      }
    } catch {}

    async function loadTemplates() {
      try {
        const fetchedTemplates = (await certificateService.getCertificates()) || [];
        setAllTemplates(fetchedTemplates);
      } catch (e) {
        console.warn("Lỗi nạp templates:", e);
      }
    }
    loadTemplates();
  }, [isStaff]);

  // Synchronize 100% Real Database & Blockchain Issued Certificates into Student View
  useEffect(() => {
    const courseCerts = blockchainCerts.filter((c) => c.cert_type === "course");
    const roadmapCerts = blockchainCerts.filter((c) => c.cert_type === "roadmap");

    const mappedCourseBadges = courseCerts.map((c) => {
      const isRevoked = Boolean(c.is_revoked || c.blockchain_status === "revoked");
      const lg = c.letter_grade || "A";
      const isGold = lg === "A+" || lg === "A";
      const isSilver = lg === "B+" || lg === "B";
      const isBronze = lg === "C+" || lg === "C" || lg === "D+" || lg === "D";
      const badgeEmoji = isRevoked ? "🚫" : isGold ? "🥇" : isSilver ? "🥈" : isBronze ? "🥉" : "💪";
      const type = isRevoked
        ? "ĐÃ THU HỒI"
        : isGold ? "Xuất sắc" : lg === "B+" ? "Giỏi" : lg === "B" ? "Khá giỏi" : lg.startsWith("C") ? "Khá" : "Đạt";
      const badgeBg = isRevoked
        ? "border-rose-300 bg-rose-50/80 text-rose-800"
        : isGold
        ? "border-amber-200 bg-amber-50/60 text-amber-800"
        : isSilver
        ? "border-[#0056D2]/20 bg-blue-50/60 text-[#0056D2]"
        : isBronze
        ? "border-slate-200 bg-slate-100/60 text-slate-800"
        : "border-emerald-200 bg-emerald-50/60 text-emerald-800";

      return {
        id: c._id,
        courseId: c.reference_id,
        courseTitle: c.reference_title,
        grade: c.grade ?? 0,
        letterGrade: lg,
        gpa: c.gpa ?? 0,
        type,
        emoji: badgeEmoji,
        date: c.issue_date ? new Date(c.issue_date).toLocaleDateString("vi-VN") : "Hôm nay",
        badgeBg,
        instructorName: c.issuer_name,
        certificateId: (c.certificate_template_id as any)?._id || c.certificate_template_id,
        tokenId: c.token_id,
        txHash: c.tx_hash,
        isRevoked,
        revokedReason: c.revoked_reason,
        supersededByTokenId: c.superseded_by_token_id,
      };
    });

    const mappedRoadmapCerts = roadmapCerts.map((c) => {
      const isRevoked = Boolean(c.is_revoked || c.blockchain_status === "revoked");
      return {
        id: c._id,
        certificateId: (c.certificate_template_id as any)?._id || c.certificate_template_id,
        certificateTitle: c.reference_title || "Chứng chỉ hoàn thành Lộ trình",
        sourceTitle: c.reference_title,
        type: isRevoked ? "Lộ trình (Đã thu hồi)" : "Lộ trình học tập",
        issuedDate: c.issue_date ? new Date(c.issue_date).toLocaleDateString("vi-VN") : "Hôm nay",
        recipientName: c.student_name,
        instructorName: "Giám đốc đào tạo, StudyHub",
        tokenId: c.token_id,
        txHash: c.tx_hash,
        isRevoked,
        revokedReason: c.revoked_reason,
        supersededByTokenId: c.superseded_by_token_id,
      };
    });

    setEarnedBadges(mappedCourseBadges);
    setEarnedCertificates(mappedRoadmapCerts);
  }, [blockchainCerts]);

  useEffect(() => {
    if (!selectedCertBadge) {
      setModalCertData(null);
      setIsModalCertLoading(false);
      return;
    }

    async function fetchModalCert() {
      setIsModalCertLoading(true);
      try {
        let certId = selectedCertBadge.certificateId;
        let certTitle = selectedCertBadge.certificateTitle;

        // Hash courseId to vary default template if course has not set a custom certificate
        const courseSeed = (selectedCertBadge.courseId || selectedCertBadge.courseTitle || "course")
          .split("")
          .reduce((acc: number, char: string) => acc + char.charCodeAt(0), 0);
        const defaultTpls = ["tpl-01", "tpl-02", "tpl-03", "tpl-04", "tpl-05"];
        const defaultColors = ["navy", "rose", "emerald", "violet", "amber", "gold"];

        let courseTpl = defaultTpls[courseSeed % defaultTpls.length];
        let courseColor = defaultColors[courseSeed % defaultColors.length];
        let instructorName = selectedCertBadge.instructorName || "Giảng viên StudyHub";

        // Neu badge chua co certificateId, nap tu thong tin Khoa hoc trong CSDL
        if (selectedCertBadge.courseId) {
          try {
            const courseData = await courseService.getCourseById(selectedCertBadge.courseId);
            if (courseData) {
              certId = certId || (courseData as any).certificate_id || (courseData as any).certificateId || (courseData as any).certificate;
              certTitle = certTitle || (courseData as any).certificate_title || (courseData as any).certificateTitle;
              if ((courseData as any).certificate_template) courseTpl = (courseData as any).certificate_template;
              if ((courseData as any).certificate_color) courseColor = (courseData as any).certificate_color;
              const courseInstructor = (courseData as any).certificate_instructor || (courseData as any).created_by?.full_name || (courseData as any).instructorName || (courseData as any).instructor;
              if (courseInstructor) instructorName = courseInstructor;
            }
          } catch (e) {
            console.warn("Không lấy được thông tin chứng chỉ từ khóa học:", e);
          }
        }

        if (certId) {
          try {
            const cert = await certificateService.getCertificateById(certId);
            if (cert) {
              setModalCertData({
                ...cert,
                student_name: user?.name || (user as any)?.full_name || name || "Trần Văn Phú",
                course_name: selectedCertBadge.courseTitle,
                issue_date: selectedCertBadge.date || new Date().toLocaleDateString("vi-VN"),
                instructor_name: selectedCertBadge.instructorName || instructorName || cert.instructor_name,
              });
              setIsModalCertLoading(false);
              return;
            }
          } catch (e) {
            console.warn("Không lấy được certById:", e);
          }
        }

        const found = allTemplates.find((t) => {
          const tId = t._id || t.id || "";
          return (
            (certId && tId === certId) ||
            (certId && t.title?.trim().toLowerCase() === certId.trim().toLowerCase()) ||
            (certTitle && t.title?.trim().toLowerCase() === certTitle.trim().toLowerCase())
          );
        });

        if (found) {
          setModalCertData({
            ...found,
            student_name: user?.name || (user as any)?.full_name || name || "Trần Văn Phú",
            course_name: selectedCertBadge.courseTitle,
            issue_date: selectedCertBadge.date || new Date().toLocaleDateString("vi-VN"),
            instructor_name: selectedCertBadge.instructorName || instructorName || found.instructor_name,
          });
          setIsModalCertLoading(false);
          return;
        }

        // Fallback default certificate preview data using Teacher's chosen template & color from course
        const studentName = user?.name || (user as any)?.full_name || name || "Trần Văn Phú";
        setModalCertData({
          id: certId || `cert-${selectedCertBadge.courseId}`,
          _id: certId || `cert-${selectedCertBadge.courseId}`,
          title: certTitle || `Chứng nhận hoàn thành ${selectedCertBadge.courseTitle}`,
          template_id: courseTpl,
          color_id: courseColor,
          student_name: studentName,
          course_name: selectedCertBadge.courseTitle || "Khóa học",
          issue_date: selectedCertBadge.date || new Date().toLocaleDateString("vi-VN"),
          instructor_name: selectedCertBadge.instructorName || instructorName,
          status: "active"
        });
      } catch (e) {
        console.warn("Lỗi modal cert:", e);
      } finally {
        setIsModalCertLoading(false);
      }
    }

    fetchModalCert();
  }, [selectedCertBadge, user?.name, name]);

  const handlePrintCertificate = () => {
    const certEl = document.getElementById("printable-certificate");
    if (!certEl) {
      window.print();
      return;
    }

    const printFrame = document.createElement("iframe");
    printFrame.style.position = "fixed";
    printFrame.style.right = "0";
    printFrame.style.bottom = "0";
    printFrame.style.width = "0";
    printFrame.style.height = "0";
    printFrame.style.border = "0";
    printFrame.style.visibility = "hidden";
    document.body.appendChild(printFrame);

    const frameDoc = printFrame.contentWindow?.document;
    if (!frameDoc) {
      window.print();
      return;
    }

    const headNodes = Array.from(document.head.querySelectorAll("link[rel='stylesheet'], style"));
    const stylesHtml = headNodes.map((node) => node.outerHTML).join("\n");

    frameDoc.open();
    frameDoc.write(`
      <!DOCTYPE html>
      <html lang="vi">
      <head>
        <meta charset="utf-8">
        <title>Chứng nhận - StudyHub</title>
        ${stylesHtml}
        <style>
          @page {
            size: landscape;
            margin: 0;
          }
          @media print {
            html, body {
              margin: 0 !important;
              padding: 0 !important;
              width: 100vw !important;
              height: 100vh !important;
              background: #ffffff !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
              overflow: hidden !important;
              page-break-inside: avoid !important;
              break-inside: avoid !important;
            }
          }
          body {
            margin: 0;
            padding: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            width: 100vw;
            height: 100vh;
            background: #ffffff;
            box-sizing: border-box;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .cert-print-container {
            width: 100vw;
            height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 5mm;
            box-sizing: border-box;
            page-break-inside: avoid;
            break-inside: avoid;
          }
          .cert-print-container svg {
            width: 100% !important;
            max-height: 98vh !important;
            height: auto !important;
            display: block !important;
            margin: auto !important;
          }
          .cert-print-container > div {
            width: 100% !important;
            max-height: 98vh !important;
            margin: auto !important;
          }
        </style>
      </head>
      <body>
        <div class="cert-print-container">
          ${certEl.innerHTML}
        </div>
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.focus();
              window.print();
              setTimeout(function() {
                try {
                  window.parent.document.body.removeChild(window.frameElement);
                } catch(e) {}
              }, 1200);
            }, 300);
          };
        </script>
      </body>
      </html>
    `);
    frameDoc.close();
  };

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam === "teacher_profile" && isTeacher) {
      setActiveTab("teacher_profile");
    } else if (tabParam === "security" || tabParam === "info" || tabParam === "streak_xp" || tabParam === "blockchain_certs" || (!isStaff && (tabParam === "badges" || tabParam === "certificates"))) {
      setActiveTab(tabParam as any);
    }
  }, [searchParams, isStaff, isTeacher]);

  const handleTabChange = (tab: "info" | "teacher_profile" | "streak_xp" | "security" | "badges" | "certificates" | "blockchain_certs") => {
    if (isStaff && (tab === "badges" || tab === "certificates" || tab === "streak_xp")) return;
    if (!isTeacher && tab === "teacher_profile") return;
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  // Avatar Upload Handler (Cloudinary)
  const handleAvatarFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Vui lòng chọn tệp tin hình ảnh hợp lệ.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Kích thước hình ảnh tối đa là 5MB.");
      return;
    }

    setIsUploadingAvatar(true);
    toast.loading("Đang tải ảnh đại diện lên Cloudinary...", { id: "upload-avatar" });

    try {
      const token = localStorage.getItem("studyhub_token");
      const formData = new FormData();
      formData.append("avatar", file);

      const res = await fetch(`${API_URL}/user/upload-avatar`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success && json.avatarUrl) {
          setAvatar(json.avatarUrl);
          updateUser({ avatar: json.avatarUrl });
          toast.success("Đã tải ảnh đại diện lên Cloudinary & cập nhật thành công!", { id: "upload-avatar" });
          return;
        }
      }

      // Fallback if backend offline: read local data URL
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        setAvatar(dataUrl);
        updateUser({ avatar: dataUrl });
        toast.success("Đã cập nhật ảnh đại diện!", { id: "upload-avatar" });
      };
      reader.readAsDataURL(file);
    } catch {
      toast.error("Lỗi kết nối khi tải ảnh lên Cloudinary.", { id: "upload-avatar" });
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSaveInfo = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanPhone = phone.trim();
    if (cleanPhone) {
      const phoneRegex = /^(0|\+84|84)(3|5|7|8|9)[0-9]{8}$/;
      if (!phoneRegex.test(cleanPhone)) {
        toast.error("Số điện thoại không hợp lệ. Vui lòng nhập số điện thoại Việt Nam hợp lệ (ví dụ: 0989646662).");
        return;
      }
    }

    setIsSavingInfo(true);
    try {
      updateUser({
        name: name.trim(),
        phone: cleanPhone || undefined,
        avatar,
        major: major.trim(),
        department: major.trim()
      });

      if (isTeacher) {
        try {
          const globalRaw = localStorage.getItem("studyhub_teacher_profile_global");
          const globalObj = globalRaw ? JSON.parse(globalRaw) : {};
          localStorage.setItem("studyhub_teacher_profile_global", JSON.stringify({
            ...globalObj,
            major: major.trim()
          }));
        } catch {}
      }

      try {
        const res = await fetch(`${API_URL}/user/profile`, {
          method: "PUT",
          headers: getHeaders(),
          body: JSON.stringify({ full_name: name.trim(), phone: cleanPhone, avatar, major: major.trim() })
        });
        const json = await res.json();
        if (res.ok && json.success) {
          toast.success(json.message || "Đã cập nhật thông tin cá nhân thành công!");
        } else {
          toast.success("Đã lưu thông tin cá nhân!");
        }
      } catch {
        toast.success("Đã lưu thông tin cá nhân!");
      }
    } catch {
      toast.error("Không thể lưu thông tin cá nhân.");
    } finally {
      setIsSavingInfo(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      toast.error("Vui lòng nhập mật khẩu hiện tại.");
      return;
    }
    if (newPassword.length < 6) {
      toast.error("Mật khẩu mới phải có ít nhất 6 ký tự.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Xác nhận mật khẩu mới không trùng khớp.");
      return;
    }

    setIsChangingPass(true);
    try {
      const res = await fetch(`${API_URL}/user/change-password`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ currentPassword, newPassword })
      });

      const json = await res.json();

      if (res.ok && json.success) {
        toast.success(json.message || "Đã thay đổi mật khẩu thành công!");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        toast.error(json.message || "Đổi mật khẩu thất bại. Mật khẩu hiện tại không chính xác.");
      }
    } catch {
      toast.error("Có lỗi xảy ra khi kết nối đến máy chủ.");
    } finally {
      setIsChangingPass(false);
    }
  };

  return (
    <div className="space-y-6 font-sans text-slate-900">
      {/* ── Page Header Bar ── */}
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
          Hồ sơ cá nhân
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Quản lý thông tin cá nhân, cập nhật ảnh đại diện Cloudinary và đổi mật khẩu tài khoản
        </p>
      </div>

      {/* ── Navigation Tabs ── */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        <button
          onClick={() => handleTabChange("info")}
          className={`flex items-center gap-2 px-4 py-2 rounded-[7px] text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap border ${activeTab === "info"
            ? "border-[#0056D2] bg-blue-50/70 text-[#0056D2] shadow-2xs"
            : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
        >
          Hồ sơ cá nhân
        </button>

        {isTeacher && (
          <button
            onClick={() => handleTabChange("teacher_profile")}
            className={`flex items-center gap-2 px-4 py-2 rounded-[7px] text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap border ${activeTab === "teacher_profile"
              ? "border-[#0056D2] bg-blue-50/70 text-[#0056D2] shadow-2xs"
              : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
          >
            Hồ sơ Giảng viên
          </button>
        )}

        {user?.role === "student" && (
          <button
            onClick={() => handleTabChange("streak_xp")}
            className={`flex items-center gap-2 px-4 py-2 rounded-[7px] text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap border ${activeTab === "streak_xp"
              ? "border-[#0056D2] bg-blue-50/70 text-[#0056D2] shadow-2xs"
              : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
          >
            Cấp độ và chuỗi
          </button>
        )}

        {!isStaff && canAccessBadges && (
          <>
            <button
              onClick={() => handleTabChange("badges")}
              className={`flex items-center gap-2 px-4 py-2 rounded-[7px] text-xs font-bold transition-all cursor-pointer whitespace-nowrap border ${activeTab === "badges"
                ? "border-[#0056D2] bg-blue-50/70 text-[#0056D2] shadow-2xs"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
            >
              Chứng nhận Khóa học ({earnedBadges.length})
            </button>

            <button
              onClick={() => handleTabChange("certificates")}
              className={`flex items-center gap-2 px-4 py-2 rounded-[7px] text-xs font-bold transition-all cursor-pointer whitespace-nowrap border ${activeTab === "certificates"
                ? "border-[#0056D2] bg-blue-50/70 text-[#0056D2] shadow-2xs"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
            >
              Chứng chỉ Lộ trình ({earnedCertificates.length})
            </button>

            
          </>
        )}
      </div>

      {/* ── TAB 1: Hồ sơ cá nhân & Đổi mật khẩu (Clean Form View) ── */}
      {(activeTab === "info" || activeTab === "security") && (
        <div className="space-y-6">
          {/* Card 1: Avatar Header & Form Thông tin cá nhân */}
          <Card className="border border-slate-200 rounded-[7px] bg-white shadow-2xs overflow-hidden">
            <CardContent className="p-6 space-y-6">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pb-4 border-b border-slate-100">
                <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
                  <div className="relative group shrink-0" style={{ width: 96, height: 96 }}>
                    <img
                      src={avatar || defaultAvatar}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = defaultAvatar;
                      }}
                      alt="Avatar"
                      className="w-full h-full rounded-full object-cover border border-slate-200 shadow-2xs"
                    />

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploadingAvatar}
                      className="absolute inset-0 rounded-full bg-slate-900/60 text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer backdrop-blur-xs z-20"
                      title="Tải ảnh mới lên Cloudinary"
                    >
                      {isUploadingAvatar ? (
                        <Loader2 className="h-5 w-5 animate-spin text-white" />
                      ) : (
                        <>
                          <Camera className="h-5 w-5" />
                          <span className="text-[9px] font-bold mt-0.5">Tải ảnh</span>
                        </>
                      )}
                    </button>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarFileSelect}
                      className="hidden"
                    />
                  </div>

                  <div className="space-y-1">
                    <h3 className="font-extrabold text-lg text-slate-900">{name}</h3>
                    <p className="text-xs text-[#0056D2] font-bold uppercase tracking-wider">{user?.email || "JOYDAIDE2004@GMAIL.COM"}</p>
                    <p className="text-[11px] text-slate-400 font-semibold">
                      Vai trò: {isAdmin ? "Quản trị viên hệ thống" : isTeacher ? "Giảng viên chính thức" : "Sinh viên chính thức"}
                    </p>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-xs font-bold text-[#0056D2] hover:underline cursor-pointer pt-0.5 flex items-center gap-1 mx-auto sm:mx-0"
                    >
                      <Camera className="h-3.5 w-3.5" /> Chọn ảnh đại diện mới
                    </button>
                  </div>
                </div>
              </div>

              <form onSubmit={handleSaveInfo} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                      <UserIcon className="h-3.5 w-3.5 text-slate-500" /> Họ và tên
                    </label>
                    <Input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="h-10 rounded-[7px] px-3.5 text-xs font-semibold border-slate-200 focus:border-[#0056D2]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-slate-500" /> Địa chỉ Email (không thay đổi)
                    </label>
                    <Input
                      value={user?.email || "joydaide2004@gmail.com"}
                      disabled
                      className="h-10 rounded-[7px] px-3.5 text-xs font-semibold bg-slate-50 border-slate-200 text-slate-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-slate-500" /> Số điện thoại
                    </label>
                    <Input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="h-10 rounded-[7px] px-3.5 text-xs font-semibold border-slate-200 focus:border-[#0056D2]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                      <Laptop className="h-3.5 w-3.5 text-slate-500" /> Chuyên ngành học
                    </label>
                    <Input
                      value={major}
                      onChange={(e) => setMajor(e.target.value)}
                      className="h-10 rounded-[7px] px-3.5 text-xs font-semibold border-slate-200 focus:border-[#0056D2]"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    type="submit"
                    disabled={isSavingInfo}
                    className="h-9 px-5 bg-[#0056D2] hover:bg-[#0041a3] text-white font-bold text-xs rounded-[7px] shadow-2xs cursor-pointer transition-all"
                  >
                    {isSavingInfo ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> Đang lưu...
                      </>
                    ) : (
                      "Lưu thông tin"
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>



          {/* Card 2: Bảo mật & Đổi mật khẩu */}
          <Card className="border border-slate-200 rounded-[7px] bg-white shadow-2xs overflow-hidden">
            <CardContent className="p-6 space-y-5">
              <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Thiết lập lại mật khẩu</h3>
                  <p className="text-xs text-slate-500 font-medium">Bảo mật tài khoản bằng cách đổi sang mật khẩu mới</p>
                </div>
              </div>

              <form onSubmit={handleChangePassword} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-slate-700">Mật khẩu hiện tại</label>
                  <div className="relative">
                    <Input
                      type={showCurrentPass ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Nhập mật khẩu hiện tại..."
                      className="h-10 rounded-[7px] pl-3.5 pr-10 text-xs font-semibold border-slate-200"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPass(!showCurrentPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showCurrentPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-extrabold text-slate-700">Mật khẩu mới</label>
                    <div className="relative">
                      <Input
                        type={showNewPass ? "text" : "password"}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Tối thiểu 6 ký tự..."
                        className="h-10 rounded-[7px] pl-3.5 pr-10 text-xs font-semibold border-slate-200"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPass(!showNewPass)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        {showNewPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-extrabold text-slate-700">Xác nhận mật khẩu mới</label>
                    <Input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Nhập lại mật khẩu mới..."
                      className="h-10 rounded-[7px] px-3.5 text-xs font-semibold border-slate-200"
                    />
                  </div>
                </div>

                <div className="pt-2 flex justify-start">
                  <Button
                    type="submit"
                    disabled={isChangingPass}
                    className="bg-[#0056D2] hover:bg-[#0043A4] text-white font-extrabold text-xs h-10 px-5 rounded-[7px] flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    Cập nhật mật khẩu
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── TAB DÀNH RIÊNG CHO GIẢNG VIÊN: Hồ sơ Giảng viên (Chuyên môn) ── */}
      {isTeacher && activeTab === "teacher_profile" && (
        <Card className="border border-slate-200 rounded-[7px] bg-white shadow-2xs overflow-hidden">
          <CardContent className="p-6 space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Hồ sơ Giảng viên
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  Cập nhật thông tin chuyên môn hiển thị cho Học viên
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveTeacherProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Bằng cấp & Học vị */}
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-bold text-slate-700">
                    Học vị
                  </label>
                  <Input
                    value={teacherDegree}
                    onChange={(e) => setTeacherDegree(e.target.value)}
                    placeholder="Tiến sĩ CNTT - IUH"
                    className="h-10 rounded-[7px] px-3.5 text-xs font-semibold border-slate-200 focus:border-[#0056D2]"
                  />
                </div>

                {/* Lĩnh vực Giảng dạy */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    Lĩnh vực chuyên môn
                  </label>
                  <select
                    value={teacherFieldId}
                    onChange={(e) => setTeacherFieldId(e.target.value)}
                    className="w-full h-10 rounded-[7px] px-3.5 text-xs font-semibold border border-slate-200 bg-white text-slate-800 focus:border-[#0056D2] outline-none transition-colors cursor-pointer"
                  >
                    <option value="">-- Chọn lĩnh vực --</option>
                    {availableFields.map((f) => {
                      const val = f._id || (f as any).id || f.name;
                      return (
                        <option key={val} value={val}>
                          {f.name}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Chuyên môn chi tiết */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    Chuyên môn chi tiết
                  </label>
                  <Input
                    value={teacherSpecialties}
                    onChange={(e) => setTeacherSpecialties(e.target.value)}
                    placeholder="Web, ReactJS, Node.js"
                    className="h-10 rounded-[7px] px-3.5 text-xs font-semibold border-slate-200 focus:border-[#0056D2]"
                  />
                </div>

                {/* Kinh nghiệm */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    Kinh nghiệm
                  </label>
                  <Input
                    value={teacherExperience}
                    onChange={(e) => setTeacherExperience(e.target.value)}
                    placeholder="10 năm Senior Engineer"
                    className="h-10 rounded-[7px] px-3.5 text-xs font-semibold border-slate-200 focus:border-[#0056D2]"
                  />
                </div>

                {/* Địa điểm */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    Địa điểm
                  </label>
                  <Input
                    value={teacherLocation}
                    onChange={(e) => setTeacherLocation(e.target.value)}
                    placeholder="TP. HCM"
                    className="h-10 rounded-[7px] px-3.5 text-xs font-semibold border-slate-200 focus:border-[#0056D2]"
                  />
                </div>

                {/* Website */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    Website
                  </label>
                  <Input
                    value={teacherWebsite}
                    onChange={(e) => setTeacherWebsite(e.target.value)}
                    placeholder="https://iuh.edu.vn"
                    className="h-10 rounded-[7px] px-3.5 text-xs font-semibold border-slate-200 focus:border-[#0056D2]"
                  />
                </div>

                {/* Mô tả bản thân */}
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-bold text-slate-700">
                    Mô tả bản thân
                  </label>
                  <textarea
                    rows={3}
                    value={teacherBio}
                    onChange={(e) => setTeacherBio(e.target.value)}
                    placeholder="Giới thiệu bản thân..."
                    className="w-full rounded-[7px] border border-slate-200 bg-white p-3 text-xs text-slate-900 font-medium focus:border-[#0056D2] outline-none leading-relaxed"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-slate-100">
                <Button
                  type="submit"
                  disabled={isSavingTeacherProfile}
                  className="h-9 px-5 bg-[#0056D2] hover:bg-[#0041a3] text-white font-bold text-xs rounded-[7px] shadow-2xs cursor-pointer transition-all"
                >
                  {isSavingTeacherProfile ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> Đang lưu...
                    </>
                  ) : (
                    "Lưu hồ sơ"
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* ── TAB 2: Kinh nghiệm (XP) & Chuỗi Streak (Separate View) ── */}
      {activeTab === "streak_xp" && user?.role === "student" && (
        <div className="space-y-6">
          {/* Card 1: Avatar Box + Cấp độ + Coin + Streak + Thanh Kinh Nghiệm XP */}
          <Card className="border border-slate-200 rounded-[7px] bg-white shadow-2xs overflow-hidden">
            <CardContent className="p-6 space-y-6">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pb-4 border-b border-slate-100">
                <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
                  <div className="relative group shrink-0" style={{ width: 96, height: 96 }}>
                    <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none">
                      <circle cx="50" cy="50" r="44" fill="none" stroke="#E2E8F0" strokeWidth="5" />
                      <circle
                        cx="50"
                        cy="50"
                        r="44"
                        fill="none"
                        stroke="#2563EB"
                        strokeWidth="5"
                        strokeLinecap="round"
                        strokeDasharray={2 * Math.PI * 44}
                        strokeDashoffset={2 * Math.PI * 44 * (1 - Math.min(1, Math.max(0, (levelData?.xpRequired || xpRequired(levelData?.level ?? user?.level ?? 0)) > 0 ? (levelData?.xp ?? user?.xp ?? 0) / (levelData?.xpRequired || xpRequired(levelData?.level ?? user?.level ?? 0)) : 0)))}
                        style={{ transition: "stroke-dashoffset 0.5s ease" }}
                      />
                    </svg>

                    <img
                      src={avatar || defaultAvatar}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = defaultAvatar;
                      }}
                      alt="Avatar"
                      className="absolute inset-[6px] w-[calc(100%-12px)] h-[calc(100%-12px)] rounded-full object-cover border border-slate-200 shadow-2xs"
                    />

                    <div className="absolute left-1/2 -bottom-2 -translate-x-1/2 font-extrabold text-[10px] px-2.5 py-0.5 rounded-full bg-slate-900 text-white border-2 border-white whitespace-nowrap shadow-xs z-10">
                      CẤP {levelData?.level ?? user?.level ?? 0}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <h3 className="font-extrabold text-lg text-slate-900">{name}</h3>
                    <p className="text-xs text-[#0056D2] font-bold uppercase tracking-wider">{user?.email || "JOYDAIDE2004@GMAIL.COM"}</p>
                    <p className="text-[11px] text-slate-400 font-semibold">
                      Sinh viên chính thức • Cấp {levelData?.level ?? user?.level ?? 0}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsProfileCheckInOpen(true)}
                    className="flex items-center gap-1.5 bg-blue-50 border border-blue-200 px-3.5 py-2 rounded-[7px] text-xs font-bold text-[#0056D2] hover:bg-blue-100 transition cursor-pointer shadow-2xs"
                  >
                    <Flame className="h-4 w-4 text-orange-500 fill-orange-500" />
                    <span>Streak: <b>{streakStatus?.streakCount ?? (user as any)?.streakCount ?? 0}</b> ngày</span>
                  </button>

                  <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 px-4 py-2 rounded-[7px] text-xs text-amber-900 font-bold shadow-2xs">
                    <span className="text-sm font-extrabold">{levelData?.coinBalance ?? user?.coinBalance ?? 0}</span>
                    <span className="text-amber-700 font-medium">Coin hiện có</span>
                  </div>
                </div>
              </div>

              {/* Full-width XP Progress Bar */}
              <div className="w-full space-y-1.5">
                <div className="flex justify-between text-xs text-slate-600 font-medium">
                  <span>Kinh nghiệm: <b className="text-slate-900 font-bold">{levelData?.xp ?? user?.xp ?? 0}</b> / {levelData?.xpRequired ?? xpRequired(levelData?.level ?? user?.level ?? 0)} XP</span>
                  <span>còn {(levelData?.xpRequired ?? xpRequired(levelData?.level ?? user?.level ?? 0)) - (levelData?.xp ?? user?.xp ?? 0)} XP lên Cấp {(levelData?.level ?? user?.level ?? 0) + 1}</span>
                </div>
                <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden border border-slate-200">
                  <div
                    className="bg-blue-600 h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.max(0, (((levelData?.xp ?? user?.xp ?? 0) / (levelData?.xpRequired ?? xpRequired(levelData?.level ?? user?.level ?? 0))) * 100)))}%`
                    }}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Lịch sử nhận Coin & Lộ trình lên cấp tiếp theo */}
          <div className="bg-white border border-slate-200 rounded-[7px] p-5 shadow-2xs space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h2 className="text-sm font-bold text-slate-900">
                  Lịch sử nhận Coin & XP
                </h2>
                <span className="text-xs text-slate-500 font-medium">Chi tiết hoạt động gần đây</span>
              </div>

              <div className="border border-slate-200 rounded-md overflow-y-auto max-h-[300px] bg-white">
                <table className="w-full text-xs text-left text-slate-700 border-collapse">
                  <thead className="bg-slate-100 text-slate-600 font-semibold border-b border-slate-200 sticky top-0 z-10 shadow-2xs">
                    <tr>
                      <th className="px-3.5 py-2.5">Hoạt động</th>
                      <th className="px-3.5 py-2.5">Coin nhận</th>
                      <th className="px-3.5 py-2.5">XP tích lũy</th>
                      <th className="px-3.5 py-2.5">Thời gian</th>
                      <th className="px-3.5 py-2.5">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {coinXpHistory.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-3.5 py-6 text-center text-slate-400 font-medium">
                          Chưa có lịch sử nhận Coin & XP nào. Hãy điểm danh hoặc học tập để tích lũy!
                        </td>
                      </tr>
                    ) : (
                      coinXpHistory.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-3.5 py-2 font-semibold text-slate-900">{log.action}</td>
                          <td className={`px-3.5 py-2 font-bold ${log.isSpent ? 'text-rose-600' : 'text-amber-600'}`}>
                            {log.reward}
                          </td>
                          <td className="px-3.5 py-2 font-bold text-blue-600">{log.xp}</td>
                          <td className="px-3.5 py-2 text-[#0056D2] font-semibold">{log.date}</td>
                          <td className="px-3.5 py-2">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border ${log.isSpent
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}>
                              {log.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <div className="text-xs font-bold text-slate-700">Lộ trình lên cấp tiếp theo</div>
              <div className="border border-slate-200 rounded-md overflow-y-auto max-h-[260px] bg-slate-50/50">
                <table className="w-full text-xs text-left text-slate-700 border-collapse">
                  <thead className="bg-slate-100 text-slate-600 font-semibold border-b border-slate-200 sticky top-0 z-10 shadow-2xs">
                    <tr>
                      <th className="px-3 py-2">Cấp độ</th>
                      <th className="px-3 py-2">XP cần</th>
                      <th className="px-3 py-2">Coin thưởng</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {(levelData?.roadmap || Array.from({ length: 5 }, (_, i) => {
                      const lv = (user?.level ?? 0) + i + 1;
                      return { level: lv, xpRequired: xpRequired(lv), coinReward: coinReward(lv), isNext: i === 0 };
                    })).map((item) => (
                      <tr key={item.level} className={item.isNext ? "bg-blue-50/40" : ""}>
                        <td className="px-3 py-2 font-medium">
                          {item.isNext ? (
                            <span className="text-blue-600 font-bold">Cấp {item.level} (Tiếp theo)</span>
                          ) : (
                            `Cấp ${item.level}`
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{item.xpRequired} XP</td>
                        <td className="px-3 py-2 text-slate-600 font-medium">+{item.coinReward} coin</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 3: Chứng nhận Khóa học ── */}
      {!isStaff && canAccessBadges && activeTab === "badges" && (
        <Card className="border border-slate-200 rounded-[7px] bg-white shadow-2xs overflow-hidden">
          <CardContent className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Chứng nhận Khóa học ({earnedBadges.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Danh sách các chứng nhận đã được cấp khi bạn hoàn thành khóa học
                </p>
              </div>
            </div>

            {loadingBlockchainCerts ? (
              <div className="py-12 text-center text-slate-400 text-xs animate-pulse">
                Đang tải danh sách chứng nhận...
              </div>
            ) : earnedBadges.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs font-medium">
                Bạn chưa có chứng nhận khóa học nào. Hãy hoàn thành các bài học để nhận chứng nhận.
              </div>
            ) : (
              <div className="border border-slate-200 rounded-[7px] overflow-x-auto">
                <table className="w-full text-xs text-left text-slate-700 border-collapse">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-3.5 py-2.5">Mã chứng nhận</th>
                      <th className="px-3.5 py-2.5">Tên khóa học</th>
                      <th className="px-3.5 py-2.5">Giảng viên</th>
                      <th className="px-3.5 py-2.5">Điểm số</th>
                      <th className="px-3.5 py-2.5">Ngày cấp</th>
                      <th className="px-3.5 py-2.5">Trạng thái</th>
                      <th className="px-3.5 py-2.5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {earnedBadges.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-3.5 py-3 font-mono font-bold text-slate-900">
                          #{b.id ? b.id.slice(-6).toUpperCase() : (b.tokenId || "—")}
                        </td>
                        <td className="px-3.5 py-3">
                          <div className="font-bold text-slate-900">{b.courseTitle}</div>
                          <div className="text-[11px] text-slate-500">Xếp loại: {b.type} (Hạng {b.letterGrade})</div>
                        </td>
                        <td className="px-3.5 py-3 text-slate-700 font-medium">
                          {b.instructorName || "Giảng viên"}
                        </td>
                        <td className="px-3.5 py-3">
                          <span className="font-bold text-slate-900">{b.grade}/10</span>
                          <span className="text-[11px] text-slate-500 block">GPA {b.gpa}</span>
                        </td>
                        <td className="px-3.5 py-3 text-slate-600">
                          {b.date}
                        </td>
                        <td className="px-3.5 py-3">
                          {b.isRevoked ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200" title={b.revokedReason ? `Lý do: ${b.revokedReason}` : "Đã bị thu hồi"}>
                              🚫 Đã thu hồi
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              ✓ Hợp lệ
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedCertBadge(b)}
                              className="px-2.5 py-1 rounded-[5px] bg-[#0056D2] hover:bg-[#0041a3] text-white font-bold text-xs transition cursor-pointer"
                            >
                              Xem
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── TAB 4: Chứng chỉ Lộ trình ── */}
      {!isStaff && canAccessBadges && activeTab === "certificates" && (
        <Card className="border border-slate-200 rounded-[7px] bg-white shadow-2xs overflow-hidden">
          <CardContent className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Chứng chỉ Lộ trình ({earnedCertificates.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Danh sách các chứng chỉ hoàn thành lộ trình đào tạo chuyên môn
                </p>
              </div>
            </div>

            {loadingBlockchainCerts ? (
              <div className="py-12 text-center text-slate-400 text-xs animate-pulse">
                Đang tải danh sách chứng chỉ lộ trình...
              </div>
            ) : earnedCertificates.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs font-medium">
                Bạn chưa có chứng chỉ lộ trình nào. Hãy hoàn thành các môn học trong lộ trình để nhận chứng chỉ.
              </div>
            ) : (
              <div className="border border-slate-200 rounded-[7px] overflow-x-auto">
                <table className="w-full text-xs text-left text-slate-700 border-collapse">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-3.5 py-2.5">Mã chứng nhận</th>
                      <th className="px-3.5 py-2.5">Tên lộ trình</th>
                      <th className="px-3.5 py-2.5">Đơn vị cấp</th>
                      <th className="px-3.5 py-2.5">Ngày cấp</th>
                      <th className="px-3.5 py-2.5">Trạng thái</th>
                      <th className="px-3.5 py-2.5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {earnedCertificates.map((cert) => (
                      <tr key={cert.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-3.5 py-3 font-mono font-bold text-slate-900">
                          #{cert.id ? cert.id.slice(-6).toUpperCase() : (cert.tokenId || "—")}
                        </td>
                        <td className="px-3.5 py-3 font-bold text-slate-900">
                          {cert.certificateTitle || cert.sourceTitle}
                        </td>
                        <td className="px-3.5 py-3 text-slate-700 font-medium text-[#0056D2]">
                          Giám đốc đào tạo, StudyHub
                        </td>
                        <td className="px-3.5 py-3 text-slate-600">
                          {cert.issuedDate}
                        </td>
                        <td className="px-3.5 py-3">
                          {cert.isRevoked ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200" title={cert.revokedReason ? `Lý do: ${cert.revokedReason}` : "Đã bị thu hồi"}>
                              🚫 Đã thu hồi
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              ✓ Hợp lệ
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedCertBadge({
                                  id: cert.id,
                                  courseId: cert.id,
                                  courseTitle: cert.sourceTitle,
                                  date: cert.issuedDate,
                                  certificateId: cert.certificateId,
                                  certificateTitle: cert.certificateTitle,
                                  type: cert.type,
                                  instructorName: cert.instructorName || "Giám đốc đào tạo, StudyHub",
                                  tokenId: cert.tokenId,
                                  txHash: cert.txHash,
                                })
                              }
                              className="px-2.5 py-1 rounded-[5px] bg-[#0056D2] hover:bg-[#0041a3] text-white font-bold text-xs transition cursor-pointer"
                            >
                              Xem
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Modal Xem Chứng Nhận Hoàn Thành */}
      {selectedCertBadge &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs cursor-pointer"
            onClick={() => setSelectedCertBadge(null)}
          >
            <div
              className="w-full max-w-4xl rounded-[7px] bg-white p-6 shadow-2xl space-y-4 cursor-default"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {selectedCertBadge.type === "Lộ trình học tập"
                      ? `Chứng nhận Hoàn thành Lộ trình: ${selectedCertBadge.courseTitle}`
                      : `Chứng nhận Hoàn thành Khóa học: ${selectedCertBadge.courseTitle}`}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Cấp cho <strong className="text-slate-700">{user?.name || "Học viên"}</strong> • Ngày {selectedCertBadge.date}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCertBadge(null)}
                  className="rounded-[7px] p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {(() => {
                if (isModalCertLoading || !modalCertData) {
                  return (
                    <div className="bg-slate-50 p-12 rounded-[7px] border border-slate-200 shadow-inner flex flex-col items-center justify-center min-h-[300px] gap-3">
                      <Loader2 className="h-8 w-8 animate-spin text-[#0056D2]" />
                      <p className="text-xs text-slate-500 font-medium">Đang nạp thiết kế chứng nhận của khóa học...</p>
                    </div>
                  );
                }

                const tpl = modalCertData;
                const templateFields = tpl?.custom_fields || tpl?.advanced_settings?.custom_fields || [];
                const instructorName = selectedCertBadge.instructorName || tpl?.instructor_name || "Giảng viên";

                const isRoadmapCert = selectedCertBadge.type?.includes("Lộ trình");
                const isCertRevoked = Boolean(selectedCertBadge.isRevoked);

                return (
                  <div className="space-y-3">
                    {/* Cảnh báo thu hồi nếu chứng chỉ bị vô hiệu hóa */}
                    {isCertRevoked && (
                      <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs space-y-1">
                        <div className="flex items-center gap-1.5 font-bold text-rose-800">
                          <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                          <span>Chứng nhận này đã bị thu hồi trên hệ thống</span>
                        </div>
                        <p className="text-rose-700">
                          Lý do: {selectedCertBadge.revokedReason || "Bị thu hồi bởi giảng viên/quản trị viên."}
                        </p>
                        {selectedCertBadge.supersededByTokenId && (
                          <p className="text-blue-700 font-semibold pt-0.5">
                            ★ Chứng chỉ này đã được cấp lại: #{selectedCertBadge.supersededByTokenId}
                          </p>
                        )}
                      </div>
                    )}

                    {isRoadmapCert ? (
                      <div className="bg-slate-100 p-4 rounded-[7px] border border-slate-200 shadow-inner flex justify-center">
                        <div id="printable-certificate" className="w-full max-w-2xl overflow-hidden rounded-md shadow-md bg-white">
                          <CertificateFullRender
                            cert={{
                              ...tpl,
                              instructor_name: instructorName,
                              token_id: selectedCertBadge.tokenId,
                            }}
                            roadmapTitle={selectedCertBadge.courseTitle || selectedCertBadge.certificateTitle}
                            studentName={user?.name || (user as any)?.full_name || selectedCertBadge.recipientName || "Học viên"}
                            issueDate={selectedCertBadge.date || selectedCertBadge.issuedDate}
                            tokenId={selectedCertBadge.tokenId || (selectedCertBadge as any).token_id}
                            certId={selectedCertBadge.id || (selectedCertBadge as any)._id}
                            isRevoked={isCertRevoked}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="bg-slate-50 p-4 rounded-[7px] border border-slate-200 shadow-inner flex justify-center">
                        <div id="printable-certificate" className="relative w-full flex justify-center">
                          {isCertRevoked && (
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30 select-none">
                              <div className="border-[3px] sm:border-[6px] border-rose-600/75 text-rose-600/80 font-black text-xl sm:text-4xl uppercase tracking-[0.2em] px-6 py-2 sm:px-10 sm:py-3.5 -rotate-12 rounded-xl sm:rounded-2xl shadow-2xl bg-white/40 backdrop-blur-[0.5px]">
                                ĐÃ THU HỒI
                              </div>
                            </div>
                          )}
                          <CertificatePreview
                            variant={resolveTemplateVariant(tpl?.template_id)}
                            color={getColorHex(tpl?.color_id, tpl?.custom_color || tpl?.advanced_settings?.custom_color)}
                            studentName={user?.name || (user as any)?.full_name || selectedCertBadge.recipientName || "Học viên StudyHub"}
                            courseName={selectedCertBadge.courseTitle}
                            date={selectedCertBadge.date || selectedCertBadge.issuedDate}
                            instructor={instructorName}
                            aspectRatio={tpl?.aspect_ratio || tpl?.advanced_settings?.aspect_ratio || "16:9"}
                            customFields={templateFields}
                            fontFamily={tpl?.font_family || tpl?.advanced_settings?.font_family || "serif"}
                            sealText={tpl?.seal_text || tpl?.advanced_settings?.seal_text || "STUDYHUB"}
                            tokenId={selectedCertBadge.tokenId || (selectedCertBadge as any).token_id}
                            certId={selectedCertBadge.id || (selectedCertBadge as any)._id}
                            showQr={false}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="flex justify-between items-center pt-2 border-t border-slate-100">
                {!selectedCertBadge.isRevoked ? (
                  <button
                    type="button"
                    onClick={handlePrintCertificate}
                    className="inline-flex items-center gap-2 rounded-[7px] bg-[#0056D2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0041a3] transition cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                    Tải về / In bản PDF
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-rose-600 flex items-center gap-1.5">
                    <XCircle className="h-4 w-4" />
                    Văn bằng đã bị thu hồi (Không thể xuất bản in)
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedCertBadge(null)}
                  className="rounded-[7px] border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer ml-auto"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      <DailyCheckInModal
        isOpen={isProfileCheckInOpen}
        onClose={() => setIsProfileCheckInOpen(false)}
        onSuccess={() => {
          levelService.getLevelInfo().then(setLevelData);
          streakService.getStatus().then(setStreakStatus);
        }}
      />
    </div>
  );
}
