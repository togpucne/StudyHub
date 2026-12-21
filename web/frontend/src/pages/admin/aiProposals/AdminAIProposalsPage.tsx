import { useState, useEffect } from 'react';
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  Users,
  Flame,
  Layers,
  Plus,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { aiAdvisorService } from '@/services/aiAdvisor/aiAdvisor.service';
import { roadmapService, type RealDBCourseItem } from '@/services/roadmap.service';
import { certificateService, type CertificateData } from '@/services/certificate/certificate.service';
import type { AIRoadmapProposal } from '@/types/aiAdvisor.types';


export default function AdminAIProposalsPage() {
  const [proposals, setProposals] = useState<AIRoadmapProposal[]>([]);
  const [dbCourses, setDbCourses] = useState<RealDBCourseItem[]>([]);
  const [certificates, setCertificates] = useState<CertificateData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedStatus, setSelectedStatus] = useState<string>('PENDING');
  const [searchTerm, setSearchTerm] = useState('');

  // Approve / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProposal, setSelectedProposal] = useState<AIRoadmapProposal | null>(null);

  // Modal Form State
  const [formTitle, setFormTitle] = useState('');
  const [formTargetRole, setFormTargetRole] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formMinRequired, setFormMinRequired] = useState(3);
  const [formCertificateId, setFormCertificateId] = useState('');
  const [formCertificateTitle, setFormCertificateTitle] = useState('');
  const [formSteps, setFormSteps] = useState<any[]>([]);

  // Step adding control in modal
  const [selectedAddCourseId, setSelectedAddCourseId] = useState('');

  const fetchProposals = async () => {
    setIsLoading(true);
    try {
      const data = await aiAdvisorService.getAdminProposals(selectedStatus, searchTerm);
      setProposals(data);
    } catch (err: any) {
      toast.error('Không thể tải danh sách đề xuất: ' + (err.message || ''));
    } finally {
      setIsLoading(false);
    }
  };

  const loadResources = async () => {
    try {
      const [courses, certs] = await Promise.all([
        roadmapService.fetchRealDatabaseCourses(),
        certificateService.getCertificates().catch(() => []),
      ]);
      setDbCourses(courses);
      setCertificates(certs);
    } catch (e) {
      console.warn('Error loading resources:', e);
    }
  };

  useEffect(() => {
    fetchProposals();
  }, [selectedStatus, searchTerm]);

  useEffect(() => {
    loadResources();
  }, []);

  const handleOpenApproveModal = (prop: AIRoadmapProposal) => {
    setSelectedProposal(prop);
    setFormTitle(prop.title);
    setFormTargetRole(prop.targetRole || prop.title);
    setFormDescription(prop.description);
    setFormMinRequired(3);
    setFormCertificateId('');
    setFormCertificateTitle('');

    // Pre-populate steps from proposal steps or items
    const propSteps = prop.steps?.length ? prop.steps : prop.items || [];
    const initialSteps = propSteps.map((item, idx) => {
      const courseObj = typeof item.courseId === 'object' && item.courseId ? item.courseId : null;
      const courseIdStr = courseObj?._id || (typeof item.courseId === 'string' ? item.courseId : '');

      return {
        id: `step-${idx + 1}-${Date.now()}`,
        courseId: courseIdStr,
        courseTitle: item.courseTitle || courseObj?.title || 'Khóa học',
        fieldCategory: item.fieldCategory || courseObj?.category || 'Chuyên môn',
        order: item.order || idx + 1,
        isMissing: item.isMissing,
        description: item.missingCourseDescription || '',
      };
    });

    setFormSteps(initialSteps);
    setIsModalOpen(true);
  };

  const handleAddCourseToForm = () => {
    if (!selectedAddCourseId) return;
    const foundCourse = dbCourses.find((c) => c.id === selectedAddCourseId);
    if (!foundCourse) return;

    if (formSteps.some((s) => s.courseId === foundCourse.id)) {
      toast.error('Khóa học này đã có trong danh sách bước!');
      return;
    }

    const newStep = {
      id: `step-${formSteps.length + 1}-${Date.now()}`,
      courseId: foundCourse.id,
      courseTitle: foundCourse.title,
      fieldCategory: foundCourse.fieldCategory || 'Chuyên môn',
      order: formSteps.length + 1,
      isMissing: false,
      description: '',
    };

    setFormSteps([...formSteps, newStep]);
    setSelectedAddCourseId('');
  };

  const handleRemoveStep = (index: number) => {
    const updated = formSteps.filter((_, idx) => idx !== index).map((s, idx) => ({ ...s, order: idx + 1 }));
    setFormSteps(updated);
  };

  const handleApproveSubmit = async () => {
    if (!selectedProposal) return;
    if (!formTitle.trim()) {
      toast.error('Vui lòng nhập tên lộ trình!');
      return;
    }

    // Filter out steps without courseId or missing
    const validSteps = formSteps.filter((s) => s.courseId && !s.isMissing);
    if (validSteps.length === 0) {
      toast.error('Lộ trình cần ít nhất 1 khóa học chính thức trong cơ sở dữ liệu!');
      return;
    }

    try {
      await aiAdvisorService.approveRoadmapProposal(selectedProposal._id, {
        title: formTitle,
        targetRole: formTargetRole,
        description: formDescription,
        minRequiredCourses: formMinRequired,
        certificateId: formCertificateId,
        certificateTitle: formCertificateTitle,
        steps: validSteps,
      });

      toast.success('🎉 Đã duyệt và xuất bản lộ trình chính thức thành công!');
      setIsModalOpen(false);
      fetchProposals();
    } catch (err: any) {
      toast.error('Lỗi khi duyệt: ' + (err.message || ''));
    }
  };

  const handleReject = async (propId: string) => {
    if (!confirm('Bạn có chắc chắn muốn từ chối đề xuất lộ trình này?')) return;
    try {
      await aiAdvisorService.rejectRoadmapProposal(propId);
      toast.success('Đã từ chối đề xuất');
      fetchProposals();
    } catch (err: any) {
      toast.error('Lỗi: ' + (err.message || ''));
    }
  };

  // Metrics
  const totalCount = proposals.length;
  const pendingCount = proposals.filter((p) => p.status === 'PENDING').length;
  const highDemandCount = proposals.filter((p) => p.distinctStudentCount >= 3 && p.status === 'PENDING').length;
  const approvedCount = proposals.filter((p) => p.status === 'APPROVED').length;

  return (
    <div className="min-h-screen bg-background p-4 md:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-500/25">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                Quản lý Đề xuất Lộ trình AI
              </h1>
              <p className="text-xs text-muted-foreground">
                Được tổng hợp tự động từ các câu hỏi định hướng của sinh viên khi chưa có lộ trình chính thức
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={fetchProposals}
            className="gap-2"
          >
            <span>Tải lại</span>
          </Button>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between text-muted-foreground text-xs font-semibold uppercase">
            <span>Tổng số đề xuất</span>
            <Layers className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-2 text-3xl font-black text-foreground">{totalCount}</div>
          <p className="mt-1 text-xs text-muted-foreground">Định hướng nghề nghiệp ghi nhận</p>
        </div>

        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 shadow-xs">
          <div className="flex items-center justify-between text-amber-500 text-xs font-semibold uppercase">
            <span>Chờ duyệt</span>
            <Clock className="h-4 w-4" />
          </div>
          <div className="mt-2 text-3xl font-black text-amber-400">{pendingCount}</div>
          <p className="mt-1 text-xs text-amber-400/80">Cần admin xem xét và phê duyệt</p>
        </div>

        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-5 shadow-xs">
          <div className="flex items-center justify-between text-red-500 text-xs font-semibold uppercase">
            <span>Nhu cầu cao (≥ 3 sinh viên)</span>
            <Flame className="h-4 w-4 fill-red-500 text-red-500" />
          </div>
          <div className="mt-2 text-3xl font-black text-red-400">{highDemandCount}</div>
          <p className="mt-1 text-xs text-red-400/80">Đã kích hoạt cảnh báo thông báo</p>
        </div>

        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5 shadow-xs">
          <div className="flex items-center justify-between text-emerald-500 text-xs font-semibold uppercase">
            <span>Đã duyệt thành công</span>
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div className="mt-2 text-3xl font-black text-emerald-400">{approvedCount}</div>
          <p className="mt-1 text-xs text-emerald-400/80">Đã thành lộ trình chính thức</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border bg-card p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
          {[
            { key: 'PENDING', label: 'Chờ duyệt', badge: pendingCount },
            { key: 'APPROVED', label: 'Đã duyệt', badge: approvedCount },
            { key: 'REJECTED', label: 'Đã từ chối' },
            { key: 'ALL', label: 'Tất cả', badge: totalCount },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setSelectedStatus(tab.key)}
              className={cn(
                'rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all flex items-center gap-1.5',
                selectedStatus === tab.key
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.2 text-[10px] font-bold',
                    selectedStatus === tab.key
                      ? 'bg-primary-foreground/20 text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Tìm theo tên, parentGoal hoặc slug..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-xl border bg-background pl-9 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/30"
          />
        </div>
      </div>

      {/* Proposal Cards List */}
      {isLoading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">
          Đang tải danh sách đề xuất...
        </div>
      ) : proposals.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-12 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-muted-foreground/50 mb-3" />
          <h3 className="font-semibold text-foreground">Không có đề xuất nào</h3>
          <p className="text-xs text-muted-foreground mt-1">
            Khi sinh viên trò chuyện với AI về các định hướng chưa có sẵn, đề xuất sẽ tự động xuất hiện tại đây.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {proposals.map((prop) => {
            const isHighDemand = prop.distinctStudentCount >= 3;
            const isPending = (prop.status || '').toUpperCase() === 'PENDING';
            const isApproved = (prop.status || '').toUpperCase() === 'APPROVED';

            const propSteps = prop.steps?.length ? prop.steps : prop.items || [];
            const availableCoursesCount = propSteps.filter((it) => !it.isMissing).length || 0;
            const missingCoursesCount = propSteps.filter((it) => it.isMissing).length || (prop.missingCourses?.length || 0);

            return (
              <div
                key={prop._id}
                className={cn(
                  'rounded-2xl border bg-card p-5 shadow-xs transition-all hover:shadow-md',
                  isPending && isHighDemand
                    ? 'border-amber-500/40 bg-gradient-to-r from-amber-500/5 via-card to-card ring-1 ring-amber-500/30'
                    : 'border-border/60'
                )}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      {prop.parentGoal && (
                        <span className="font-mono text-xs text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded font-bold">
                          Mục tiêu cha: {prop.parentGoal}
                        </span>
                      )}

                      <span className="font-mono text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
                        #{prop.roleSlug || prop.parentGoal}
                      </span>

                      {/* Status Tag */}
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                          isPending && 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
                          isApproved && 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
                          !isPending && !isApproved && 'bg-muted text-muted-foreground'
                        )}
                      >
                        {isPending
                          ? '⏳ Chờ phê duyệt'
                          : isApproved
                          ? '✅ Đã duyệt'
                          : '❌ Đã từ chối'}
                      </span>

                      {/* High Demand Highlight */}
                      {isHighDemand && (
                        <span className="flex items-center gap-1 rounded-full bg-red-500/15 border border-red-500/30 px-2.5 py-0.5 text-xs font-bold text-red-400">
                          <Flame className="h-3.5 w-3.5 fill-red-500" />
                          Nhu cầu cao ({prop.distinctStudentCount} sinh viên)
                        </span>
                      )}

                      <span className="text-xs text-muted-foreground flex items-center gap-1 font-semibold">
                        <Users className="h-3.5 w-3.5 text-primary" />
                        {prop.requestCount || prop.demandCount || 1} lượt yêu cầu
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-foreground">
                      {prop.title}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                      {prop.description || 'Chưa có mô tả chi tiết'}
                    </p>

                    {/* Original Student Queries (Các cách nói khác nhau) */}
                    {prop.originalQueries && prop.originalQueries.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-border/40">
                        <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                          Các cách diễn đạt của sinh viên ({prop.originalQueries.length}):
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {prop.originalQueries.map((q, idx) => (
                            <span key={idx} className="rounded-md bg-muted/80 text-foreground text-[11px] px-2 py-0.5 italic border border-border/50">
                              "{q}"
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Missing Courses Tag */}
                    {prop.missingCourses && prop.missingCourses.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {prop.missingCourses.map((mc, idx) => (
                          <span key={idx} className="rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[11px] px-2 py-0.5 font-medium">
                            ⚠️ {mc}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Step summary preview */}
                    <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-foreground">Cấu trúc đề xuất ({propSteps.length} bước):</span>
                      <span className="rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-2 py-0.5 font-medium">
                        {availableCoursesCount} khóa có sẵn
                      </span>
                      {missingCoursesCount > 0 && (
                        <span className="rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-300 px-2 py-0.5 font-medium">
                          {missingCoursesCount} khóa còn thiếu
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap lg:flex-col items-center gap-2 shrink-0">
                    {isPending ? (
                      <>
                        <Button
                          onClick={() => handleOpenApproveModal(prop)}
                          className="w-full sm:w-auto gap-1.5 bg-primary text-primary-foreground shadow-sm hover:scale-105 transition-all font-semibold text-xs"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>Duyệt & Tạo lộ trình</span>
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => handleReject(prop._id)}
                          className="w-full sm:w-auto text-xs text-muted-foreground hover:text-destructive"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Từ chối</span>
                        </Button>
                      </>
                    ) : isApproved ? (
                      <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-semibold bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 rounded-xl">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Đã tạo lộ trình chính thức</span>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground italic">Đã từ chối đề xuất này</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── APPROVE / CUSTOMIZE MODAL ───────────────────────── */}
      {isModalOpen && selectedProposal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border bg-card p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-primary" />
                  Duyệt & Xuất bản Lộ trình Chính thức
                </h3>
                <p className="text-xs text-muted-foreground">
                  Chỉnh sửa và hoàn thiện thông tin lộ trình trước khi công khai cho toàn bộ sinh viên
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-muted-foreground hover:text-foreground p-1"
              >
                ✕
              </button>
            </div>

            {/* Form Fields */}
            <div className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-foreground">Tên Lộ trình *</label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-foreground">Vị trí Mục tiêu (Target Role)</label>
                  <input
                    type="text"
                    value={formTargetRole}
                    onChange={(e) => setFormTargetRole(e.target.value)}
                    className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-xs text-foreground"
                  />
                </div>
                <div>
                  <label className="font-semibold text-foreground">Số khóa học tối thiểu</label>
                  <input
                    type="number"
                    value={formMinRequired}
                    onChange={(e) => setFormMinRequired(Number(e.target.value))}
                    min={1}
                    className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-xs text-foreground"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-foreground">Chứng chỉ trao tặng (Tùy chọn)</label>
                <select
                  value={formCertificateId}
                  onChange={(e) => {
                    const certId = e.target.value;
                    setFormCertificateId(certId);
                    const found = certificates.find((c) => (c._id || (c as any).id) === certId);
                    setFormCertificateTitle(found ? found.title : '');
                  }}
                  className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-xs text-foreground"
                >
                  <option value="">-- Không gán chứng chỉ --</option>
                  {certificates.map((cert) => (
                    <option key={cert._id || (cert as any).id} value={cert._id || (cert as any).id}>
                      {cert.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-foreground">Mô tả tổng quan</label>
                <textarea
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  rows={3}
                  className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-xs text-foreground"
                />
              </div>

              {/* Steps List */}
              <div className="border-t pt-3">
                <div className="flex items-center justify-between mb-2">
                  <label className="font-semibold text-foreground">
                    Danh sách các bước khóa học ({formSteps.length} bước)
                  </label>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {formSteps.map((step, idx) => (
                    <div
                      key={step.id || idx}
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-xl border p-2.5 text-xs',
                        step.isMissing
                          ? 'border-dashed border-amber-500/40 bg-amber-500/5'
                          : 'border-border bg-card'
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/20 text-primary font-bold text-[10px]">
                          {idx + 1}
                        </span>
                        <div className="truncate">
                          <span className="font-semibold text-foreground">{step.courseTitle}</span>
                          {step.isMissing && (
                            <span className="ml-2 text-[10px] text-amber-400 font-semibold">
                              (Chưa có trong DB - Sẽ bỏ qua hoặc thay thế)
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() => handleRemoveStep(idx)}
                        className="text-muted-foreground hover:text-destructive p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Add Real Course from Database */}
                <div className="mt-3 flex items-center gap-2">
                  <select
                    value={selectedAddCourseId}
                    onChange={(e) => setSelectedAddCourseId(e.target.value)}
                    className="flex-1 rounded-xl border bg-background px-3 py-1.5 text-xs text-foreground"
                  >
                    <option value="">-- Chọn khóa học từ Database để thêm --</option>
                    {dbCourses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title} ({c.fieldCategory})
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    onClick={handleAddCourseToForm}
                    size="sm"
                    variant="secondary"
                    className="text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" /> Thêm
                  </Button>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 border-t pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsModalOpen(false)}
                className="text-xs"
              >
                Hủy
              </Button>
              <Button
                type="button"
                onClick={handleApproveSubmit}
                className="gap-2 bg-primary text-primary-foreground font-semibold text-xs"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Xác nhận Duyệt & Xuất bản</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
