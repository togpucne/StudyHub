import { AnalyticsData, MonthOption } from "../types";

export function generateMockAnalytics(
  monthStr: MonthOption = "2026-10",
  compareEnabled: boolean = true
): AnalyticsData {
  let [year, month] = (monthStr || "2026-10").split("-").map(Number);
  if (!year || isNaN(year)) year = 2026;
  if (!month || isNaN(month)) month = 10;

  // Days in selected month
  const daysInMonth = new Date(year, month, 0).getDate();
  const pad = (n: number) => String(n).padStart(2, "0");

  const monthLabel = `Tháng ${month}/${year}`;
  const fromDateStr = `01/${pad(month)}/${year}`;
  const toDateStr = `${pad(daysInMonth)}/${pad(month)}/${year}`;

  // Previous month calculation
  let prevYear = year;
  let prevMonth = month - 1;
  if (prevMonth === 0) {
    prevMonth = 12;
    prevYear = year - 1;
  }
  const daysInPrevMonth = new Date(prevYear, prevMonth, 0).getDate();
  const prevMonthLabel = `Tháng ${prevMonth}/${prevYear}`;
  const compareFromStr = `01/${pad(prevMonth)}/${prevYear}`;
  const compareToStr = `${pad(daysInPrevMonth)}/${pad(prevMonth)}/${prevYear}`;

  const monthSeed = (year * 12 + month) % 100;
  const variation = 0.85 + (monthSeed % 30) / 100;

  // 1. Daily Revenue Trends throughout the selected month (15 samples across the month)
  const pointsCount = 15;
  const step = Math.max(1, Math.floor(daysInMonth / pointsCount));
  const dailyTrends: AnalyticsData["dailyTrends"] = [];

  for (let i = 0; i < pointsCount; i++) {
    const dayNum = Math.min(1 + i * step, daysInMonth);
    const dateStr = `${year}-${pad(month)}-${pad(dayNum)}`;
    const dayLabel = `${pad(dayNum)}/${pad(month)}`;

    const currentRevenue = Math.round((2000000 + ((i * 37 + monthSeed * 11) % 4500000)) * variation);
    const prevRevenue = Math.round((1800000 + ((i * 29 + (monthSeed - 3) * 7) % 3800000)) * variation);

    dailyTrends.push({
      date: dateStr,
      label: dayLabel,
      revenue: currentRevenue,
      prevRevenue: compareEnabled ? prevRevenue : undefined,
    });
  }

  // 2. Top Fields (Lĩnh vực được học nhiều nhất)
  const topFields: AnalyticsData["topFields"] = [
    {
      id: "f-01",
      name: "Lập trình Web & Fullstack",
      learnersCount: Math.round(1850 * variation),
      percentage: 38.5,
      color: "#0056D2",
      coursesCount: 12,
    },
    {
      id: "f-02",
      name: "Trí tuệ nhân tạo & Data",
      learnersCount: Math.round(1120 * variation),
      percentage: 23.3,
      color: "#10B981",
      coursesCount: 8,
    },
    {
      id: "f-03",
      name: "Lập trình Di động (Mobile)",
      learnersCount: Math.round(790 * variation),
      percentage: 16.5,
      color: "#F59E0B",
      coursesCount: 6,
    },
    {
      id: "f-04",
      name: "Thiết kế UI/UX Product",
      learnersCount: Math.round(580 * variation),
      percentage: 12.1,
      color: "#8B5CF6",
      coursesCount: 5,
    },
    {
      id: "f-05",
      name: "Cloud & An toàn thông tin",
      learnersCount: Math.round(460 * variation),
      percentage: 9.6,
      color: "#EC4899",
      coursesCount: 4,
    },
  ];

  // 3. Top Courses (Khóa học được mua nhiều nhất)
  const topCourses: AnalyticsData["topCourses"] = [
    {
      id: "c-01",
      title: "Lập trình Web Frontend với React & TypeScript",
      category: "Lập trình Web",
      purchaseCount: Math.round(248 * variation),
      revenue: Math.round(248 * variation) * 499000,
    },
    {
      id: "c-02",
      title: "Xây dựng RESTful API với Node.js & MongoDB",
      category: "Backend Development",
      purchaseCount: Math.round(195 * variation),
      revenue: Math.round(195 * variation) * 399000,
    },
    {
      id: "c-03",
      title: "Python cho Khoa học Dữ liệu & AI",
      category: "Trí tuệ nhân tạo",
      purchaseCount: Math.round(162 * variation),
      revenue: Math.round(162 * variation) * 599000,
    },
    {
      id: "c-04",
      title: "Flutter & Dart xây dựng ứng dụng iOS/Android",
      category: "Lập trình Di động",
      purchaseCount: Math.round(134 * variation),
      revenue: Math.round(134 * variation) * 450000,
    },
    {
      id: "c-05",
      title: "Thiết kế UI/UX chuyên nghiệp với Figma 2026",
      category: "Thiết kế",
      purchaseCount: Math.round(118 * variation),
      revenue: Math.round(118 * variation) * 350000,
    },
    {
      id: "c-06",
      title: "Docker & Kubernetes cho Lập trình viên",
      category: "DevOps & Cloud",
      purchaseCount: Math.round(96 * variation),
      revenue: Math.round(96 * variation) * 650000,
    },
    {
      id: "c-07",
      title: "Cấu trúc dữ liệu & Thuật toán phỏng vấn FAANG",
      category: "Khoa học Máy tính",
      purchaseCount: Math.round(85 * variation),
      revenue: Math.round(85 * variation) * 499000,
    },
  ];

  // 4. Top Roadmaps (Lộ trình được săn đón nhất)
  const topRoadmaps: AnalyticsData["topRoadmaps"] = [
    {
      id: "rd-01",
      title: "Frontend Web Developer Chuyên nghiệp",
      category: "Lập trình Web",
      learnersCount: Math.round(1420 * variation),
      completionRate: 74,
    },
    {
      id: "rd-02",
      title: "Fullstack JavaScript Developer",
      category: "Lập trình Web",
      learnersCount: Math.round(1180 * variation),
      completionRate: 68,
    },
    {
      id: "rd-03",
      title: "Data Science & Machine Learning Cơ bản",
      category: "Trí tuệ nhân tạo",
      learnersCount: Math.round(950 * variation),
      completionRate: 62,
    },
    {
      id: "rd-04",
      title: "Flutter & Mobile App Cross-Platform",
      category: "Lập trình Di động",
      learnersCount: Math.round(870 * variation),
      completionRate: 71,
    },
    {
      id: "rd-05",
      title: "DevOps Engineer & AWS Cloud Architecture",
      category: "Hạ tầng Cloud",
      learnersCount: Math.round(810 * variation),
      completionRate: 59,
    },
    {
      id: "rd-06",
      title: "UI/UX Product Design từ Zero đến Hero",
      category: "Thiết kế",
      learnersCount: Math.round(640 * variation),
      completionRate: 82,
    },
    {
      id: "rd-07",
      title: "PHP & Laravel Web Backend Master",
      category: "Backend Developer",
      learnersCount: Math.round(590 * variation),
      completionRate: 65,
    },
  ];

  return {
    period: {
      month: monthStr,
      monthLabel,
      from: fromDateStr,
      to: toDateStr,
      prevMonthLabel,
      compareFrom: compareFromStr,
      compareTo: compareToStr,
      compareEnabled,
    },
    dailyTrends,
    topFields,
    topCourses,
    topRoadmaps,
  };
}
