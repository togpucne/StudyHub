import { useState, useMemo } from "react";
import {
  Tag,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
} from "lucide-react";
import { PromotionEfficiencyItem } from "../types";

interface PromotionEfficiencyTableProps {
  promotions: PromotionEfficiencyItem[];
}

type SortField = "usageCount" | "revenue" | "conversionRate" | "code";
type SortOrder = "asc" | "desc";

export function PromotionEfficiencyTable({ promotions }: PromotionEfficiencyTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [sortField, setSortField] = useState<SortField>("revenue");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("desc");
    }
  };

  const filteredAndSorted = useMemo(() => {
    return [...promotions]
      .filter(
        (p) =>
          p.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
          p.name.toLowerCase().includes(searchTerm.toLowerCase())
      )
      .sort((a, b) => {
        let compare = 0;
        if (sortField === "code") {
          compare = a.code.localeCompare(b.code);
        } else {
          compare = (a[sortField] as number) - (b[sortField] as number);
        }
        return sortOrder === "asc" ? compare : -compare;
      });
  }, [promotions, searchTerm, sortField, sortOrder]);

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-300 ml-1 inline" />;
    }
    return sortOrder === "asc" ? (
      <ArrowUp className="w-3.5 h-3.5 text-[#0056D2] ml-1 inline" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-[#0056D2] ml-1 inline" />
    );
  };

  return (
    <div className="bg-white border border-slate-200/80 rounded-[7px] p-5 sm:p-6 shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Tag className="w-4 h-4 text-[#0056D2]" />
            Hiệu quả chiến dịch Khuyến mãi & Voucher
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Đánh giá sức hút voucher, doanh thu tạo ra và tỷ lệ chốt đơn thành công
          </p>
        </div>

        {/* Search input */}
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Tìm theo mã hoặc tên..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-[7px] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0056D2]/20"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-[7px] border border-slate-100">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
            <tr>
              <th
                onClick={() => handleSort("code")}
                className="py-3 px-4 cursor-pointer select-none hover:text-slate-900"
              >
                Mã Voucher / Tên {renderSortIcon("code")}
              </th>
              <th className="py-3 px-4">Ưu đãi</th>
              <th
                onClick={() => handleSort("usageCount")}
                className="py-3 px-4 cursor-pointer select-none hover:text-slate-900 text-right"
              >
                Lượt dùng {renderSortIcon("usageCount")}
              </th>
              <th
                onClick={() => handleSort("revenue")}
                className="py-3 px-4 cursor-pointer select-none hover:text-slate-900 text-right"
              >
                Doanh thu mang lại {renderSortIcon("revenue")}
              </th>
              <th
                onClick={() => handleSort("conversionRate")}
                className="py-3 px-4 cursor-pointer select-none hover:text-slate-900 text-right"
              >
                Tỷ lệ chuyển đổi {renderSortIcon("conversionRate")}
              </th>
              <th className="py-3 px-4 text-center">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredAndSorted.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-400">
                  Không tìm thấy mã khuyến mãi nào phù hợp
                </td>
              </tr>
            ) : (
              filteredAndSorted.map((promo) => (
                <tr key={promo.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-900 font-mono tracking-wide text-xs text-[#0056D2]">
                      {promo.code}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                      {promo.name}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-700">
                    <span className="px-2 py-0.5 rounded-[7px] bg-slate-100 text-slate-800 text-[11px] font-medium">
                      {promo.discountSummary}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-semibold text-slate-800">
                    {promo.usageCount.toLocaleString("vi-VN")} lượt
                  </td>
                  <td className="py-3 px-4 text-right font-bold text-emerald-600">
                    {new Intl.NumberFormat("vi-VN", {
                      style: "currency",
                      currency: "VND",
                      maximumFractionDigits: 0,
                    }).format(promo.revenue)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                      <div className="w-12 bg-slate-200 h-1.5 rounded-full overflow-hidden inline-block">
                        <div
                          className="bg-[#0056D2] h-full rounded-full"
                          style={{ width: `${Math.min(promo.conversionRate, 100)}%` }}
                        />
                      </div>
                      <span>{promo.conversionRate}%</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-center">
                    {promo.status === "active" && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3" /> Đang chạy
                      </span>
                    )}
                    {promo.status === "expired" && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                        <Clock className="w-3 h-3" /> Hết hạn
                      </span>
                    )}
                    {promo.status === "out_of_budget" && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                        <AlertTriangle className="w-3 h-3" /> Hết ngân sách
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
