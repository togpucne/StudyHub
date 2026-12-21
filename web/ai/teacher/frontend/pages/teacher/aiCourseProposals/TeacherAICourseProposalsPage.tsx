import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  PlusCircle,
  Flame,
  CheckCircle2,
  Clock,
  Search,
  ArrowRight,
  Lightbulb,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { aiAdvisorService } from '@/services/aiAdvisor/aiAdvisor.service';
import type { AICourseProposal } from '@/types/aiAdvisor.types';


export default function TeacherAICourseProposalsPage() {
  const navigate = useNavigate();
  const [proposals, setProposals] = useState<AICourseProposal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const fetchProposals = async () => {
    setIsLoading(true);
    try {
      const data = await aiAdvisorService.getTeacherCourseProposals(selectedStatus, undefined, searchTerm);
      setProposals(data);
    } catch (err: any) {
      toast.error('Không thể tải danh sách đề xuất khóa học: ' + (err.message || ''));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProposals();
  }, [selectedStatus, searchTerm]);

  const handleClaimCourse = async (prop: AICourseProposal) => {
    try {
      await aiAdvisorService.acceptCourseProposal(prop._id);
      toast.success(`Đã nhận đề xuất "${prop.title}". Chuyển sang trang tạo khóa học!`);

      // Navigate to course creation page with prefilled data in state
      navigate('/teacher/courses/new', {
        state: {
          proposalId: prop._id,
          initialTitle: prop.title,
          initialDescription: prop.description || `Khóa học ${prop.title} được đề xuất từ nhu cầu lộ trình học tập của sinh viên.`,
          initialCategory: prop.category || 'Lập trình Web',
          initialOutline: prop.outline || [],
        },
      });
    } catch (err: any) {
      toast.error('Lỗi khi nhận đề xuất: ' + (err.message || ''));
    }
  };

  const handleReject = async (propId: string) => {
    if (!confirm('Bạn có chắc muốn từ chối hoặc bỏ qua đề xuất này?')) return;
    try {
      await aiAdvisorService.rejectCourseProposal(propId);
      toast.success('Đã bỏ qua đề xuất khóa học');
      fetchProposals();
    } catch (err: any) {
      toast.error('Lỗi: ' + (err.message || ''));
    }
  };

  const totalCount = proposals.length;
  const pendingCount = proposals.filter((p) => p.status === 'PENDING').length;
  const highDemandCount = proposals.filter((p) => p.demandCount >= 2 && p.status === 'PENDING').length;
  const acceptedCount = proposals.filter((p) => p.status === 'ACCEPTED').length;

  return (
    <div className="min-h-screen bg-background p-4 md:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-500/25">
            <Lightbulb className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Đề xuất Khóa học Thiếu từ AI
            </h1>
            <p className="text-xs text-muted-foreground">
              Các kỹ năng còn thiếu được phát hiện khi AI thiết kế lộ trình theo yêu cầu của học viên
            </p>
          </div>
        </div>

        <Button variant="outline" onClick={fetchProposals}>
          Tải lại
        </Button>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between text-muted-foreground text-xs font-semibold uppercase">
            <span>Tổng số đề xuất</span>
            <BookOpen className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-2 text-3xl font-black text-foreground">{totalCount}</div>
          <p className="mt-1 text-xs text-muted-foreground">Kỹ năng sinh viên đang cần</p>
        </div>

        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 shadow-xs">
          <div className="flex items-center justify-between text-amber-500 text-xs font-semibold uppercase">
            <span>Đang cần tạo</span>
            <Clock className="h-4 w-4" />
          </div>
          <div className="mt-2 text-3xl font-black text-amber-400">{pendingCount}</div>
          <p className="mt-1 text-xs text-amber-400/80">Chưa có giảng viên đảm nhận</p>
        </div>

        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-5 shadow-xs">
          <div className="flex items-center justify-between text-red-500 text-xs font-semibold uppercase">
            <span>Nhu cầu cao (≥ 2 lượt)</span>
            <Flame className="h-4 w-4 fill-red-500 text-red-500" />
          </div>
          <div className="mt-2 text-3xl font-black text-red-400">{highDemandCount}</div>
          <p className="mt-1 text-xs text-red-400/80">Ưu tiên biên soạn sớm</p>
        </div>

        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5 shadow-xs">
          <div className="flex items-center justify-between text-emerald-500 text-xs font-semibold uppercase">
            <span>Đã nhận tạo</span>
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div className="mt-2 text-3xl font-black text-emerald-400">{acceptedCount}</div>
          <p className="mt-1 text-xs text-emerald-400/80">Đang được giảng viên hoàn thiện</p>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border bg-card p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
          {[
            { key: 'ALL', label: 'Tất cả' },
            { key: 'PENDING', label: 'Đang mở' },
            { key: 'ACCEPTED', label: 'Đã nhận' },
            { key: 'REJECTED', label: 'Đã bỏ qua' },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setSelectedStatus(tab.key)}
              className={cn(
                'rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all',
                selectedStatus === tab.key
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Tìm theo tên khóa học..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-xl border bg-background pl-9 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/30"
          />
        </div>
      </div>

      {/* Proposals Grid */}
      {isLoading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">
          Đang tải danh sách đề xuất...
        </div>
      ) : proposals.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-12 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-muted-foreground/50 mb-3" />
          <h3 className="font-semibold text-foreground">Chưa có đề xuất khóa học mới</h3>
          <p className="text-xs text-muted-foreground mt-1">
            Khi AI phát hiện kỹ năng cần thiết còn thiếu trong hệ thống, đề xuất sẽ tự động xuất hiện để Giảng viên nhận biên soạn.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {proposals.map((prop) => {
            const isHighDemand = prop.demandCount >= 2;
            const isPending = prop.status === 'PENDING';

            return (
              <div
                key={prop._id}
                className={cn(
                  'flex flex-col justify-between rounded-2xl border bg-card p-5 shadow-xs transition-all hover:shadow-md',
                  isPending && isHighDemand
                    ? 'border-amber-500/40 bg-gradient-to-b from-amber-500/5 via-card to-card ring-1 ring-amber-500/20'
                    : 'border-border/60'
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="rounded-md bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">
                      {prop.category || 'Lập trình Web'}
                    </span>

                    <div className="flex items-center gap-2">
                      {isHighDemand && (
                        <span className="flex items-center gap-1 rounded-full bg-red-500/15 border border-red-500/30 px-2 py-0.5 text-[11px] font-bold text-red-400">
                          <Flame className="h-3 w-3 fill-red-500" />
                          {prop.demandCount} lượt đề xuất
                        </span>
                      )}

                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                          prop.status === 'PENDING' && 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
                          prop.status === 'ACCEPTED' && 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
                          prop.status === 'REJECTED' && 'bg-muted text-muted-foreground'
                        )}
                      >
                        {prop.status === 'PENDING' ? 'Chưa nhận' : prop.status === 'ACCEPTED' ? 'Đã nhận' : 'Đã bỏ qua'}
                      </span>
                    </div>
                  </div>

                  <h3 className="text-lg font-bold text-foreground">
                    {prop.title}
                  </h3>

                  <p className="mt-1 text-xs text-muted-foreground line-clamp-3">
                    {prop.description || 'Khóa học cung cấp kiến thức nền tảng và bài tập thực hành chuyên sâu.'}
                  </p>

                  {/* Reason / Source */}
                  <div className="mt-3 rounded-xl bg-muted/40 p-3 text-xs">
                    <span className="font-semibold text-foreground">Lý do cần tạo: </span>
                    <span className="text-muted-foreground">{prop.reason}</span>
                  </div>

                  {/* Suggested Outline preview */}
                  {prop.outline && prop.outline.length > 0 && (
                    <div className="mt-3 space-y-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        Dàn ý bài giảng gợi ý:
                      </span>
                      <ul className="list-disc ml-4 text-xs text-muted-foreground space-y-0.5">
                        {prop.outline.slice(0, 3).map((item, idx) => (
                          <li key={idx} className="line-clamp-1">{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Bottom CTA */}
                <div className="mt-5 border-t pt-4 flex items-center justify-between gap-2">
                  {prop.assignedTeacherId && (
                    <span className="text-xs text-muted-foreground">
                      Giảng viên: <strong className="text-foreground">{prop.assignedTeacherId.full_name || 'Đã nhận'}</strong>
                    </span>
                  )}

                  <div className="flex items-center gap-2 ml-auto">
                    {isPending ? (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleReject(prop._id)}
                          className="text-xs text-muted-foreground hover:text-destructive"
                        >
                          Bỏ qua
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => handleClaimCourse(prop)}
                          className="gap-1.5 bg-primary text-primary-foreground font-semibold text-xs shadow-sm hover:scale-105 transition-all"
                        >
                          <PlusCircle className="h-4 w-4" />
                          <span>Nhận tạo khóa</span>
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          navigate('/teacher/courses/new', {
                            state: {
                              proposalId: prop._id,
                              initialTitle: prop.title,
                              initialDescription: prop.description,
                              initialCategory: prop.category,
                            },
                          })
                        }
                        className="text-xs gap-1"
                      >
                        <span>Mở trang biên soạn</span>
                        <ArrowRight className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
