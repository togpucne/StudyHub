import { useEffect, useState } from "react";
import { Plus, Search, Trash2, FolderDot, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { subjectService, SubjectData } from "@/services/course/subject.service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<SubjectData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Dialog state
  const [isOpen, setIsOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectData | null>(null);

  // Form state
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState(true);
  const [saving, setSaving] = useState(false);

  // Delete dialog state
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [subjectToDelete, setSubjectToDelete] = useState<SubjectData | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchSubjects = async () => {
    try {
      setLoading(true);
      const data = await subjectService.getSubjects();
      setSubjects(data);
    } catch (err: any) {
      toast.error(err?.message || "Không thể tải danh sách môn học");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubjects();
  }, []);

  const handleOpenCreate = () => {
    setEditingSubject(null);
    setName("");
    setCode("");
    setDescription("");
    setStatus(true);
    setIsOpen(true);
  };

  const handleOpenEdit = (subject: SubjectData) => {
    setEditingSubject(subject);
    setName(subject.name);
    setCode(subject.code);
    setDescription(subject.description || "");
    setStatus(subject.status);
    setIsOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) {
      toast.error("Vui lòng điền tên môn học và mã môn học");
      return;
    }

    try {
      setSaving(true);
      const payload = {
        name: name.trim(),
        code: code.trim(),
        description: description.trim(),
        status
      };

      if (editingSubject?._id) {
        await subjectService.updateSubject(editingSubject._id, payload);
        toast.success("Cập nhật môn học thành công!");
      } else {
        await subjectService.createSubject(payload);
        toast.success("Tạo môn học thành công!");
      }
      setIsOpen(false);
      fetchSubjects();
    } catch (err: any) {
      toast.error(err?.message || "Lỗi khi lưu thông tin");
    } finally {
      setSaving(false);
    }
  };

  const handleOpenDelete = (subject: SubjectData) => {
    setSubjectToDelete(subject);
    setDeleteOpen(true);
  };

  const handleDeleteSub = async () => {
    if (!subjectToDelete?._id) return;
    try {
      setDeleting(true);
      await subjectService.deleteSubject(subjectToDelete._id);
      toast.success("Xóa môn học thành công!");
      setDeleteOpen(false);
      fetchSubjects();
    } catch (err: any) {
      toast.error(err?.message || "Lỗi khi xóa môn học");
    } finally {
      setDeleting(false);
    }
  };

  const filteredSubjects = subjects.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.code.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 font-sans pb-16">
      {/* ── Top Page Header (Outside) ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <FolderDot className="h-6 w-6 text-[#0056D2]" />
            Cấu hình lĩnh vực
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Quản lý và cấu hình các môn học, lĩnh vực chuyên môn giảng dạy thuộc phân hệ Giảng viên.
          </p>
        </div>

        <button
          onClick={handleOpenCreate}
          className="bg-[#00A86B] hover:bg-[#00915C] text-white font-bold py-2.5 px-5 rounded-xl text-xs sm:text-sm shadow-xs transition-all flex items-center gap-2 cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Thêm môn học
        </button>
      </div>

      {/* ── Main Content Card Container ── */}
      <div className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm kiếm môn học theo tên hoặc mã..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-50 hover:bg-slate-100/70 border border-slate-200/80 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#0056D2] focus:outline-none transition-all"
            />
          </div>

          <span className="text-xs text-slate-400 font-medium">
            Tổng cộng: <strong className="text-slate-700 font-bold">{filteredSubjects.length}</strong> môn học
          </span>
        </div>

        {/* Table View (Matching Image 2) */}
        {loading ? (
          <div className="flex flex-col items-center justify-center min-h-[300px] gap-2 text-slate-400">
            <Loader2 className="h-8 w-8 animate-spin text-[#0056D2]" />
            <p className="text-xs font-medium">Đang tải danh sách môn học...</p>
          </div>
        ) : filteredSubjects.length === 0 ? (
          <div className="text-center py-16 bg-slate-50 rounded-2xl border border-dashed border-slate-200 p-8 space-y-3">
            <div className="h-14 w-14 rounded-full bg-blue-50 text-[#0056D2] flex items-center justify-center mx-auto">
              <FolderDot className="h-7 w-7" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">
              {search ? "Không tìm thấy môn học nào khớp với từ khóa" : "Chưa có môn học nào"}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {search ? "Hãy thử tìm kiếm với từ khóa khác." : "Bắt đầu tạo môn học đầu tiên để quản lý các khóa học và ngân hàng đề thi."}
            </p>
            {!search && (
              <button
                onClick={handleOpenCreate}
                className="bg-[#00A86B] hover:bg-[#00915C] text-white font-bold py-2 px-5 rounded-xl text-xs shadow-xs transition-all cursor-pointer inline-flex items-center gap-1.5 mx-auto"
              >
                <Plus className="h-3.5 w-3.5" /> Thêm khóa học ngay
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-100">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-100 text-slate-400 font-bold text-[11px] uppercase tracking-wider">
                  <th className="py-3.5 px-4 w-14 text-center">STT</th>
                  <th className="py-3.5 px-4">Môn học</th>
                  <th className="py-3.5 px-4 text-center w-36">Số bài thi</th>
                  <th className="py-3.5 px-4 text-right w-40">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredSubjects.map((subject, idx) => (
                  <tr key={subject._id} className="hover:bg-slate-50/80 transition-colors group">
                    {/* STT */}
                    <td className="py-4 px-4 text-center font-semibold text-slate-400">
                      {idx + 1}
                    </td>

                    {/* Môn học */}
                    <td className="py-4 px-4">
                      <h4 className="font-bold text-sm text-slate-900 group-hover:text-[#0056D2] transition-colors">
                        {subject.name}
                      </h4>
                      <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                        {subject.description ? `Mô tả: ${subject.description}` : `Mã môn: ${subject.code}`}
                      </p>
                    </td>

                    {/* Số bài thi */}
                    <td className="py-4 px-4 text-center">
                      <span className="inline-flex items-center gap-1 bg-blue-50 text-[#0056D2] font-semibold px-3 py-1 rounded-full text-xs border border-blue-100/60 shadow-2xs">
                        {subject.courseCount || 1} Bài thi
                      </span>
                    </td>

                    {/* Thao tác */}
                    <td className="py-4 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleOpenEdit(subject)}
                          className="px-3 py-1 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-lg transition-colors cursor-pointer"
                        >
                          Sửa
                        </button>
                        <button
                          onClick={() => handleOpenDelete(subject)}
                          className="px-3 py-1 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors cursor-pointer"
                        >
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Save Subject Dialog */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold text-slate-900">
              {editingSubject ? "Cập nhật thông tin khóa học" : "Thêm khóa học mới"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="subname" className="text-xs font-bold text-slate-700">Tên khóa học <span className="text-rose-500">*</span></Label>
              <Input
                id="subname"
                placeholder="Ví dụ: Cấu trúc dữ liệu và Giải thuật"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="rounded-xl h-10 text-xs font-medium"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="subcode" className="text-xs font-bold text-slate-700">Mã môn học <span className="text-rose-500">*</span></Label>
              <Input
                id="subcode"
                placeholder="Ví dụ: COMP101"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                className="rounded-xl h-10 text-xs font-bold"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="subdesc" className="text-xs font-bold text-slate-700">Mô tả chi tiết</Label>
              <textarea
                id="subdesc"
                placeholder="Nhập mô tả tóm tắt cho môn học này..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full text-xs font-medium rounded-2xl p-3 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0056D2]/20 h-24 bg-white"
              />
            </div>
            <div className="flex items-center gap-2 px-0.5 pt-1">
              <input
                type="checkbox"
                id="substatus"
                checked={status}
                onChange={(e) => setStatus(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#0056D2] focus:ring-[#0056D2]/20 cursor-pointer"
              />
              <Label htmlFor="substatus" className="text-xs font-bold text-slate-700 cursor-pointer select-none">
                Trạng thái: Hoạt động (Cho phép tạo khóa học)
              </Label>
            </div>
            <DialogFooter className="pt-3 border-t border-slate-100">
              <Button type="button" variant="outline" onClick={() => setIsOpen(false)} className="rounded-xl h-9 text-xs font-bold">
                Hủy
              </Button>
              <Button type="submit" disabled={saving} className="bg-[#0056D2] hover:bg-[#00419E] text-white rounded-xl h-9 text-xs shadow-md font-bold px-4">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Lưu môn học"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="max-w-sm text-center p-6 rounded-2xl">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600 mx-auto mb-3">
            <Trash2 className="h-6 w-6" />
          </div>
          <DialogTitle className="text-base font-extrabold text-slate-900 text-center">Xóa môn học này?</DialogTitle>
          <p className="text-xs text-slate-500 mt-2 leading-relaxed font-medium">
            Bạn có chắc chắn muốn xóa môn học <strong>{subjectToDelete?.name}</strong>? Hành động này không thể hoàn tác.
          </p>
          <DialogFooter className="flex sm:justify-center gap-2 mt-4">
            <Button variant="outline" onClick={() => setDeleteOpen(false)} className="rounded-xl h-9 text-xs font-bold w-24">
              Hủy
            </Button>
            <Button
              onClick={handleDeleteSub}
              disabled={deleting}
              className="bg-rose-600 text-white hover:bg-rose-700 rounded-xl h-9 text-xs font-bold w-24"
            >
              {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Xóa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
