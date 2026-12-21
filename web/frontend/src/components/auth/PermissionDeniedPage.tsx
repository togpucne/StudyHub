import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export function PermissionDeniedPage() {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center p-6 space-y-4">
      <div className="w-16 h-16 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center font-extrabold text-2xl border border-red-200">
        403
      </div>
      <h1 className="text-2xl font-extrabold text-slate-900">403 — Không có quyền truy cập</h1>
      <p className="text-xs text-slate-500 max-w-md leading-relaxed">
        Tài khoản của bạn chưa được cấp quyền truy cập vào chức năng này. Quyền truy cập đã bị khóa hoặc thiết lập mức <span className="font-bold text-red-600 font-mono">"không"</span> bởi Quản trị viên hệ thống.
      </p>
      <Link to="/">
        <Button className="rounded-xl bg-[#0056D2] hover:bg-[#0043A4] text-white text-xs font-bold px-5 py-2.5 shadow-sm">
          Quay về Trang chủ
        </Button>
      </Link>
    </div>
  );
}
