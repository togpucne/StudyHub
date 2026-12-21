import { useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { udemyCourseService } from "@/services/course/udemyCourse.service";

export default function MoMoPaymentResultPage() {
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get("orderId") || "";
  const momoResultCode = searchParams.get("resultCode");
  const extraDataParam = searchParams.get("extraData");

  const parsedCourseId = useMemo(() => {
    if (!extraDataParam) return "";
    try {
      const decoded = JSON.parse(window.atob(extraDataParam));
      return decoded.courseId || "";
    } catch {
      return "";
    }
  }, [extraDataParam]);

  useEffect(() => {
    if (orderId && momoResultCode === "0") {
      const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
      const token = localStorage.getItem("studyhub_token");
      fetch(`${API_URL}/payments/momo/confirm-local`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ orderId, success: true }),
      }).catch(() => {});

      if (parsedCourseId) {
        udemyCourseService.recordEnrollmentLocally(parsedCourseId);
      }
    }

    const targetUrl = parsedCourseId
      ? `/student/courses/${parsedCourseId}`
      : "/student/courses";

    const timer = setTimeout(() => {
      window.location.replace(targetUrl);
    }, 500);

    return () => clearTimeout(timer);
  }, [orderId, momoResultCode, parsedCourseId]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="text-center space-y-3">
        <div className="h-10 w-10 border-4 border-[#0056D2] border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm font-bold text-slate-700">Đang chuyển vào khóa học của bạn...</p>
      </div>
    </div>
  );
}
