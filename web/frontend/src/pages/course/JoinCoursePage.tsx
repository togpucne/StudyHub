import { motion } from "framer-motion";
import { KeyRound, Lock, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { joinCourse, jsCourse, availableCoursesToJoin } from "@/data/courseContent";

export default function JoinCoursePage() {
  const [searchParams] = useSearchParams();
  const courseParam = searchParams.get("course") ?? "js-basic";
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const courseInfo =
    courseParam === "js-basic"
      ? { title: jsCourse.title, instructor: jsCourse.instructor, icon: jsCourse.icon, iconColor: jsCourse.iconColor }
      : availableCoursesToJoin.find((c) => c.id === courseParam);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    setTimeout(() => {
      const success = joinCourse(courseParam, code.toUpperCase());
      if (success) {
        navigate(`/student/courses/${courseParam}/posts`);
      } else {
        setError("Mã mời không đúng. Vui lòng liên hệ giảng viên.");
      }
      setLoading(false);
    }, 800);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md space-y-6"
      >
        <div className="text-center">
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-muted mb-4 text-2xl font-bold"
            style={{ backgroundColor: ((courseInfo as { iconColor?: string })?.iconColor ?? "#0056D2") + "30" }}>
            {courseInfo?.icon ?? "CS"}
          </div>
          <h1 className="text-2xl font-bold">{courseInfo?.title ?? "Tham gia khóa học"}</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Khóa học riêng tư · {courseInfo?.instructor ?? "Giảng viên"}
          </p>
        </div>

        <Card className="border-brand/20">
          <CardContent className="p-6 space-y-5">
            <div className="flex items-start gap-3 p-3 rounded-xl bg-amber-50 border border-amber-100">
              <Lock className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-amber-800">Khóa học riêng tư</p>
                <p className="text-amber-700/80 mt-0.5">
                  Bạn cần mã mời từ giảng viên hoặc link mời để tham gia khóa học này.
                </p>
              </div>
            </div>

            <form onSubmit={handleJoin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="code">Mã mời / Mật khẩu khóa học</Label>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="code"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="VD: JS2026"
                    className="pl-10 h-12 text-center text-lg font-mono tracking-widest uppercase"
                    maxLength={12}
                  />
                </div>
                {error && <p className="text-sm text-red-500">{error}</p>}
              </div>

              <Button type="submit" className="w-full h-11" disabled={!code || loading}>
                <ShieldCheck className="h-4 w-4" />
                {loading ? "Đang xác minh..." : "Tham gia khóa học"}
              </Button>
            </form>

            <p className="text-xs text-center text-muted-foreground">
              Demo: thử mã <code className="px-1.5 py-0.5 rounded bg-muted font-mono">JS2026</code>
            </p>
          </CardContent>
        </Card>

        <p className="text-center text-sm text-muted-foreground">
          <Link to="/student/courses" className="text-brand hover:underline">
            ← Quay lại khóa học của tôi
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
