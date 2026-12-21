import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import { ScoreGradeItem, ScoreDistributionData } from "../types";

interface ScoreDistributionPieChartProps {
  data?: ScoreDistributionData | {
    totalExams: number;
    averageScore: number;
    grades: ScoreGradeItem[];
  };
}

function CustomPieTooltip({ active, payload }: any) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0]?.payload as ScoreGradeItem;
  if (!item) return null;

  return (
    <div className="bg-white/95 backdrop-blur-xs border border-slate-200 rounded-[7px] p-3 shadow-lg text-xs space-y-1">
      <div className="font-bold text-slate-800 flex items-center gap-2">
        <span
          className="w-2.5 h-2.5 rounded-full inline-block"
          style={{ backgroundColor: item.color }}
        />
        <span>{item.grade}</span>
      </div>
      <div className="text-slate-600">
        Số bài thi: <span className="font-bold text-slate-900">{(item.count ?? 0).toLocaleString("vi-VN")}</span>
      </div>
      <div className="text-slate-600">
        Tỷ lệ: <span className="font-bold text-slate-900">{item.percentage ?? 0}%</span>
      </div>
    </div>
  );
}

export function ScoreDistributionPieChart({ data }: ScoreDistributionPieChartProps) {
  const grades = data?.grades || [];
  const totalExams = data?.totalExams ?? 0;
  const averageScore = data?.averageScore ?? 0;

  return (
    <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 mb-1">
          <h2 className="text-base font-bold text-slate-900">Phổ điểm bài thi</h2>
          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-[#0056D2] border border-blue-100">
            Điểm TB: {averageScore}/10
          </span>
        </div>
        <p className="text-xs text-slate-500 mb-4">
          Tỷ lệ phân bổ kết quả học tập của sinh viên ({totalExams.toLocaleString("vi-VN")} lượt thi)
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4 my-auto">
        {/* Donut Chart */}
        <div className="relative w-full h-[200px] flex items-center justify-center">
          {grades.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={grades}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={80}
                  paddingAngle={3}
                  dataKey="count"
                  nameKey="grade"
                >
                  {grades.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color || "#0056D2"} strokeWidth={1} stroke="#fff" />
                  ))}
                </Pie>
                <Tooltip content={<CustomPieTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="text-xs text-slate-400 text-center">Chưa có dữ liệu bài thi</div>
          )}

          {/* Center text inside donut */}
          {grades.length > 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-xl font-black text-slate-900">{averageScore}</span>
              <span className="text-[10px] text-slate-400 font-medium">Trung bình</span>
            </div>
          )}
        </div>

        {/* Legend List */}
        <div className="space-y-2.5">
          {grades.map((grade) => (
            <div
              key={grade.grade}
              className="flex items-center justify-between text-xs p-2 rounded-[7px] bg-slate-50 border border-slate-100"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: grade.color }}
                />
                <span className="font-semibold text-slate-700 truncate">{grade.grade}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-slate-500 font-medium">
                  {(grade.count ?? 0).toLocaleString("vi-VN")}
                </span>
                <span className="font-bold text-slate-900 w-12 text-right">
                  {grade.percentage ?? 0}%
                </span>
              </div>
            </div>
          ))}
          {grades.length === 0 && (
            <div className="text-xs text-slate-400 text-center py-4">Không có phân bố điểm</div>
          )}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
        <span>Cập nhật theo kỳ đã chọn</span>
        <span>Tổng cộng: {totalExams.toLocaleString("vi-VN")} bài làm</span>
      </div>
    </div>
  );
}

