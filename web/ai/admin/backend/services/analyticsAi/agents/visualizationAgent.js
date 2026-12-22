import adminAiClient from '../core/adminAiClient.js';
import { VISUALIZATION_SYSTEM_PROMPT } from '../prompts/visualization.prompt.js';
import { validateDashboardConfig } from '../core/schemaValidator.service.js';
import { extractJsonFromResponse } from './researchAgent.js';
import MathCrossChecker from '../core/crossChecker.service.js';

/**
 * Format Ground Truth metrics according to the queried collection
 */
function formatGroundTruthForVizPrompt(verifiedMetrics, fallbackCount = 0, analysisPlan = null) {
  if (!verifiedMetrics) {
    return `- Tổng số bản ghi truy vấn được: ${fallbackCount}`;
  }

  const col = verifiedMetrics.collection;
  const curLabel = analysisPlan?.timeRange?.currentPeriod?.label || 'Kỳ hiện tại';
  const compLabel = analysisPlan?.timeRange?.comparePeriod?.label || 'Kỳ so sánh';

  if (col === 'users') {
    return `- Tổng số người dùng: ${verifiedMetrics.totalCount ?? fallbackCount}
- Tổng số học viên: ${verifiedMetrics.totalStudents ?? 0}
- Tổng số giảng viên: ${verifiedMetrics.totalTeachers ?? 0}
- Tổng số quản trị viên: ${verifiedMetrics.totalAdmins ?? 0}`;
  }

  if (col === 'courses') {
    const lines = [`- Tổng số khóa học: ${verifiedMetrics.totalCourses ?? verifiedMetrics.totalCount ?? fallbackCount}`];
    if (Array.isArray(verifiedMetrics.topCoursesByStudents) && verifiedMetrics.topCoursesByStudents.length > 0) {
      lines.push(`- Top khóa học theo số học viên: ${verifiedMetrics.topCoursesByStudents.slice(0, 10).map((c) => `${c.courseTitle} (${c.studentCount} học viên)`).join(', ')}`);
    }
    return lines.join('\n');
  }

  if (col === 'roadmaps') {
    const lines = [
      `- Tổng số lộ trình học tập: ${verifiedMetrics.totalRoadmaps ?? 0} (đang xuất bản: ${verifiedMetrics.publishedRoadmaps ?? 0})`,
    ];
    if (Array.isArray(verifiedMetrics.byRoadmap) && verifiedMetrics.byRoadmap.length > 0) {
      lines.push('- Thống kê lộ trình học tập (đã tổng hợp từ các khóa học trong lộ trình):');
      verifiedMetrics.byRoadmap.slice(0, 10).forEach((r, i) => {
        lines.push(`  ${i + 1}. ${r.roadmapTitle}: ${r.learnersCount} học viên, ${r.stepsCount} khóa học, ${r.formattedRevenue} doanh thu, ${r.certificatesIssued} chứng chỉ đã cấp`);
      });
    }
    return lines.join('\n');
  }

  if (col === 'fields') {
    const lines = [`- Tổng số lĩnh vực: ${verifiedMetrics.totalFields ?? 0}`];
    if (Array.isArray(verifiedMetrics.byField) && verifiedMetrics.byField.length > 0) {
      lines.push('- Thống kê theo lĩnh vực:');
      verifiedMetrics.byField.slice(0, 10).forEach((f, i) => {
        lines.push(`  ${i + 1}. ${f.fieldName}: ${f.learnersCount} học viên (${f.percentage ?? 0}%), ${f.coursesCount} khóa học, ${f.paidOrders ?? 0} lượt mua, ${f.formattedRevenue}`);
      });
    }
    return lines.join('\n');
  }

  if (col === 'quiz_attempts') {
    const lines = [
      `- Tổng lượt làm bài: ${verifiedMetrics.totalAttempts ?? 0}`,
      `- Điểm trung bình: ${verifiedMetrics.averageScore ?? 0}/10`,
      `- Tỷ lệ đạt: ${verifiedMetrics.passRate ?? 0}%`,
    ];
    if (Array.isArray(verifiedMetrics.byGrade)) {
      lines.push(`- Phân bổ điểm: ${verifiedMetrics.byGrade.map((g) => `${g.grade}: ${g.count}`).join(', ')}`);
    }
    return lines.join('\n');
  }

  if (col === 'issued_certificates') {
    const lines = [
      `- Tổng chứng chỉ đã cấp: ${verifiedMetrics.totalCertificates ?? 0} (khóa học: ${verifiedMetrics.courseCertificates ?? 0}, lộ trình: ${verifiedMetrics.roadmapCertificates ?? 0})`,
    ];
    if (Array.isArray(verifiedMetrics.byTitle) && verifiedMetrics.byTitle.length > 0) {
      lines.push(`- Phân bổ: ${verifiedMetrics.byTitle.slice(0, 8).map((c) => `${c.title}: ${c.count}`).join(', ')}`);
    }
    return lines.join('\n');
  }

  if (col === 'coupons') {
    return `- Tổng mã giảm giá: ${verifiedMetrics.totalCoupons ?? 0} (đang hoạt động: ${verifiedMetrics.activeCoupons ?? 0}), tổng lượt dùng: ${verifiedMetrics.totalUsed ?? 0}`;
  }

  if (col === 'vouchers') {
    return `- Tổng voucher đổi điểm: ${verifiedMetrics.totalVouchers ?? 0} (đang hoạt động: ${verifiedMetrics.activeVouchers ?? 0}), tổng lượt đổi: ${verifiedMetrics.totalRedeemed ?? 0}`;
  }

  if (col === 'teacher_withdrawals') {
    return `- Tổng yêu cầu rút tiền: ${verifiedMetrics.totalWithdrawals ?? 0}, tổng tiền: ${verifiedMetrics.formattedTotalAmount || '0 ₫'} (đã chi trả: ${verifiedMetrics.formattedPaidAmount || '0 ₫'}, chờ duyệt: ${verifiedMetrics.formattedPendingAmount || '0 ₫'})`;
  }

  if (col === 'exam_events') {
    return `- Tổng sự kiện kỳ thi: ${verifiedMetrics.totalEvents ?? 0}`;
  }

  if (col === 'aicourseproposals') {
    const lines = [`- Tổng đề xuất khóa học từ AI: ${verifiedMetrics.totalProposals ?? 0}`];
    if (Array.isArray(verifiedMetrics.byStatus)) {
      lines.push(`- Theo trạng thái: ${verifiedMetrics.byStatus.map((s) => `${s.status}: ${s.count}`).join(', ')}`);
    }
    if (Array.isArray(verifiedMetrics.topProposals) && verifiedMetrics.topProposals.length > 0) {
      lines.push(`- Top đề xuất nổi bật: ${verifiedMetrics.topProposals.slice(0, 10).map((p) => `${p.title} (${p.demandCount} lượt, ${p.distinctStudentCount} học viên)`).join('; ')}`);
    }
    return lines.join('\n');
  }

  if (col === 'airoadmapproposals') {
    const lines = [`- Tổng đề xuất lộ trình từ AI: ${verifiedMetrics.totalProposals ?? 0}`];
    if (Array.isArray(verifiedMetrics.topProposals) && verifiedMetrics.topProposals.length > 0) {
      lines.push(`- Top đề xuất: ${verifiedMetrics.topProposals.slice(0, 10).map((p) => `${p.title} (${p.demandCount} lượt)`).join('; ')}`);
    }
    return lines.join('\n');
  }

  if (col === 'aicareerintents') {
    const lines = [
      `- Tổng nhu cầu nghề nghiệp: ${verifiedMetrics.totalIntents ?? 0} (khớp lộ trình: ${verifiedMetrics.matchedCount ?? 0}, chưa khớp: ${verifiedMetrics.unmatchedCount ?? 0})`,
    ];
    if (Array.isArray(verifiedMetrics.topRoles) && verifiedMetrics.topRoles.length > 0) {
      lines.push(`- Nghề nghiệp được quan tâm nhất: ${verifiedMetrics.topRoles.slice(0, 10).map((r) => `${r.normalizedRole}: ${r.count}`).join(', ')}`);
    }
    return lines.join('\n');
  }

  if (col === 'advisor_logs') {
    return `- Tổng lượt tư vấn AI: ${verifiedMetrics.totalLogs ?? 0}
- Tạo đề xuất mới: ${verifiedMetrics.proposalCreatedCount ?? 0}, lỗi đọc JSON: ${verifiedMetrics.parseErrorCount ?? 0}, thời gian TB: ${verifiedMetrics.avgTotalMs ?? 0} ms
- Phân loại phản hồi: ${(verifiedMetrics.byResponseType || []).map((t) => `${t.responseType}: ${t.count}`).join(', ')}`;
  }

  if (col === 'orders') {
    return `- Tổng đơn hàng: ${verifiedMetrics.totalOrders ?? 0}
- Theo trạng thái: ${(verifiedMetrics.byStatus || []).map((s) => `${s.status}: ${s.count} đơn (${s.formattedAmount})`).join(', ')}
- Phương thức: ${(verifiedMetrics.byPaymentMethod || []).map((m) => `${m.paymentMethod}: ${m.count}`).join(', ')}`;
  }

  if (col === 'sepaypayments') {
    return `- Tổng giao dịch SePay: ${verifiedMetrics.totalPayments ?? 0}
- Theo trạng thái: ${(verifiedMetrics.byStatus || []).map((s) => `${s.status}: ${s.count} lượt (${s.formattedAmount})`).join(', ')}`;
  }

  if (col === 'adminwallets') {
    return `- Tổng khối lượng giao dịch ví tổng: ${verifiedMetrics.formattedVolume || '0 ₫'}
- Đã chi trả giảng viên: ${verifiedMetrics.formattedPaidToTeachers || '0 ₫'}
- Phí nền tảng thu được: ${verifiedMetrics.formattedPlatformFees || '0 ₫'}`;
  }

  if (col === 'monthlyexams') {
    return `- Tổng đề thi định kỳ: ${verifiedMetrics.totalMonthlyExams ?? 0}
- Trạng thái: ${(verifiedMetrics.byStatus || []).map((s) => `${s.status}: ${s.count}`).join(', ')}
- Lĩnh vực: ${(verifiedMetrics.byField || []).map((f) => `${f.field}: ${f.count}`).join(', ')}`;
  }

  if (col === 'questionbanks') {
    return `- Tổng ngân hàng câu hỏi: ${verifiedMetrics.totalBanks ?? 0}
- Loại: ${(verifiedMetrics.byType || []).map((t) => `${t.type}: ${t.count}`).join(', ')}
- Trạng thái: ${(verifiedMetrics.byStatus || []).map((s) => `${s.status}: ${s.count}`).join(', ')}`;
  }

  if (col === 'questions') {
    return `- Tổng câu hỏi: ${verifiedMetrics.totalQuestions ?? 0}
- Độ khó: ${(verifiedMetrics.byDifficulty || []).map((d) => `${d.difficulty}: ${d.count}`).join(', ')}
- Loại: ${(verifiedMetrics.byType || []).map((t) => `${t.type}: ${t.count}`).join(', ')}`;
  }

  if (col === 'instructorreviews') {
    return `- Tổng đánh giá giảng viên: ${verifiedMetrics.totalReviews ?? 0}, điểm trung bình: ${verifiedMetrics.averageRating ?? 0}/5`;
  }

  if (col === 'flashcardsets') {
    return `- Tổng bộ Flashcard: ${verifiedMetrics.totalSets ?? 0} (${verifiedMetrics.totalCards ?? 0} thẻ, ${verifiedMetrics.totalViews ?? 0} lượt xem, ${verifiedMetrics.totalLearns ?? 0} lượt học)`;
  }

  if (col === 'drivefiles') {
    return `- Tổng tệp Drive: ${verifiedMetrics.totalFiles ?? 0} (${verifiedMetrics.totalSizeMB ?? 0} MB)
- Theo module: ${(verifiedMetrics.byModule || []).map((m) => `${m.module}: ${m.count}`).join(', ')}`;
  }

  if (col === 'messages') {
    return `- Tổng tin nhắn: ${verifiedMetrics.totalMessages ?? 0}
- Theo vai trò người gửi: ${(verifiedMetrics.bySenderRole || []).map((r) => `${r.senderRole}: ${r.count}`).join(', ')}`;
  }

  if (col === 'notifications') {
    return `- Tổng thông báo: ${verifiedMetrics.totalNotifications ?? 0} (chưa đọc: ${verifiedMetrics.unreadCount ?? 0})
- Theo loại: ${(verifiedMetrics.byType || []).map((t) => `${t.type}: ${t.count}`).join(', ')}`;
  }

  if (col === 'analyticsreports') {
    return `- Tổng báo cáo AI quản trị: ${verifiedMetrics.totalReports ?? 0}, TB thời gian xử lý: ${verifiedMetrics.avgExecutionTimeMs ?? 0} ms, tổng token: ${verifiedMetrics.totalTokens ?? 0}
- Theo cấp độ: ${(verifiedMetrics.byLevel || []).map((l) => `${l.level}: ${l.count}`).join(', ')}`;
  }

  if (col === 'permissionauditlogs') {
    return `- Tổng nhật ký thay đổi phân quyền: ${verifiedMetrics.totalCount ?? 0}
- Theo đối tượng: ${(verifiedMetrics.byTargetType || []).map((t) => `${t.targetType}: ${t.count}`).join(', ')}`;
  }

  if (col === 'rolepermissions') {
    return `- Tổng cấu hình quyền theo vai trò: ${verifiedMetrics.totalCount ?? 0}
- Theo vai trò: ${(verifiedMetrics.byRole || []).map((r) => `${r.role}: ${r.count}`).join(', ')}`;
  }

  if (col === 'resources') {
    return `- Tổng tài nguyên phân quyền: ${verifiedMetrics.totalCount ?? 0}
- Theo nhóm: ${(verifiedMetrics.byGroup || []).map((g) => `${g.group}: ${g.count}`).join(', ')}`;
  }

  if (col === 'student_transactions' || verifiedMetrics.totalRevenue !== undefined) {
    const lines = [
      `- Doanh thu ${curLabel}: ${verifiedMetrics.formattedTotalRevenue || '0 ₫'}`,
      `- Tổng số giao dịch ${curLabel}: ${verifiedMetrics.totalTransactions ?? fallbackCount}`,
      `- Giá trị đơn trung bình: ${verifiedMetrics.formattedAOV || '0 ₫'}`,
    ];
    if (verifiedMetrics.comparePeriod) {
      lines.push(`- Kỳ so sánh (${compLabel}): Doanh thu ${verifiedMetrics.comparePeriod.formattedTotalRevenue || '0 ₫'}, ${verifiedMetrics.comparePeriod.transactionCount ?? 0} giao dịch, Tăng trưởng: ${verifiedMetrics.comparePeriod.formattedGrowthRate}`);
    }
    if (Array.isArray(verifiedMetrics.byCourse) && verifiedMetrics.byCourse.length > 0) {
      lines.push(`- Xếp hạng khóa học theo doanh thu (${curLabel}): ${verifiedMetrics.byCourse.slice(0, 10).map((c, i) => `${i + 1}. ${c.courseTitle}: ${c.formattedRevenue} (${c.count} đơn)`).join('; ')}`);
    }
    return lines.join('\n');
  }

  return `- Dữ liệu: ${col || 'không xác định'}
- Tổng số bản ghi: ${verifiedMetrics.totalCount ?? fallbackCount}`;
}

/**
 * Run Visualization Agent
 */
export async function runVisualizationAgent({ query = '', analysisPlan, queryData = [], verifiedMetrics = null }) {
  const safeDataSample = Array.isArray(queryData) ? queryData.slice(0, 30) : [];
  const groundTruthSection = formatGroundTruthForVizPrompt(verifiedMetrics, safeDataSample.length, analysisPlan);
  const hasComparePeriod = Boolean(verifiedMetrics?.comparePeriod);
  const curLabel = analysisPlan?.timeRange?.currentPeriod?.label || 'Kỳ hiện tại';
  const compLabel = analysisPlan?.timeRange?.comparePeriod?.label || 'Kỳ so sánh';

  const compareInstruction = hasComparePeriod
    ? `\n3. BẮT BUỘC HIỂN THỊ KỲ SO SÁNH (${compLabel}): Luôn tạo thêm 1 KPI Card cho doanh thu ${compLabel} (giá trị ${verifiedMetrics.comparePeriod.formattedTotalRevenue || '0 ₫'}, kể cả khi bằng 0 ₫) VÀ 1 biểu đồ cột so sánh trực tiếp "${compLabel}" (${verifiedMetrics.comparePeriod.totalRevenue || 0}) với "${curLabel}" (${verifiedMetrics.totalRevenue || 0}).`
    : '';

  const promptPayload = `
CÂU HỎI GỐC CỦA ADMIN: "${query || analysisPlan?.userGoal || ''}"

KẾ HOẠCH PHÂN TÍCH:
- Mục tiêu: ${analysisPlan?.userGoal || 'Phân tích dữ liệu'}
- Nguồn dữ liệu chính: ${analysisPlan?.primaryCollection || verifiedMetrics?.collection || 'student_transactions'}
- Khoảng thời gian: ${JSON.stringify(analysisPlan?.timeRange || {})}

SỐ LIỆU ĐÃ KIỂM CHỨNG TOÁN HỌC:
${groundTruthSection}

DỮ LIỆU THỰC TẾ TỪ CƠ SỞ DỮ LIỆU (Tối đa 30 bản ghi):
${JSON.stringify(safeDataSample, null, 2)}

Hãy sinh cấu hình Dashboard Recharts JSON. Bắt buộc:
1. Tách biệt "rawValue" (số thực) và "formattedValue" (chuỗi hiển thị phù hợp) trong từng KPI Card. Tất cả tiêu đề KPI, tiêu đề biểu đồ, và "yKeys[].name" BẮT BUỘC viết bằng TIẾNG VIỆT dễ hiểu (ví dụ: "Số học viên", "Doanh thu (VNĐ)", "Số lượt mua"). TUYỆT ĐỐI KHÔNG dùng tên biến tiếng Anh như "enrollments", "revenue", "count".
2. Dữ liệu trong mảng "data" của các biểu đồ phải khớp trung thực với dữ liệu thực tế trên và khớp đúng số lượng người dùng yêu cầu (ví dụ: hỏi Top 5 thì biểu đồ chỉ hiển thị đúng 5 phần tử, không hiển thị 10).${compareInstruction}
`;

  const messages = [
    { role: 'system', content: VISUALIZATION_SYSTEM_PROMPT },
    { role: 'user', content: promptPayload }
  ];

  try {
    console.log('[VisualizationAgent] Requesting Dashboard JSON configuration from LLM...');
    const response = await adminAiClient.chatCompletion({
      messages,
      temperature: 0.1,
      max_tokens: 3500,
    });

    const replyContent = response?.choices?.[0]?.message?.content || '';
    const parsedConfig = extractJsonFromResponse(replyContent);

    const validatedResult = validateDashboardConfig(parsedConfig, verifiedMetrics);

    // Reconcile only an explicit system total revenue KPI card with ground truth math
    if (verifiedMetrics && verifiedMetrics.totalRevenue > 0 && validatedResult.kpiCards.length > 0) {
      const revCard = validatedResult.kpiCards.find(
        (c) =>
          /tổng\s+doanh\s+thu|total\s+revenue/i.test(c.title) &&
          !/top|khóa học|khoá học|dẫn đầu|trung bình|aov|đơn|so sánh|trước/i.test(c.title)
      );
      if (revCard) {
        revCard.rawValue = verifiedMetrics.totalRevenue;
        revCard.formattedValue = verifiedMetrics.formattedTotalRevenue;
      }
    }

    // Ensure comparePeriod KPI card & chart always exist when comparing 2 periods
    if (hasComparePeriod) {
      const compRevenue = verifiedMetrics.comparePeriod.totalRevenue || 0;
      const compFormatted = verifiedMetrics.comparePeriod.formattedTotalRevenue || '0 ₫';
      const hasCompCard = validatedResult.kpiCards.some((c) => c.title.toLowerCase().includes(compLabel.toLowerCase()) || /so sánh|kỳ trước/i.test(c.title));
      if (!hasCompCard) {
        validatedResult.kpiCards.push({
          id: 'kpi-compare-period',
          title: `Doanh thu ${compLabel}`,
          rawValue: compRevenue,
          formattedValue: compFormatted,
          trend: 'neutral',
          description: compRevenue === 0 ? 'Chưa phát sinh giao dịch' : `${verifiedMetrics.comparePeriod.transactionCount || 0} giao dịch`,
        });
      }

      const hasCompChart = validatedResult.charts.some((ch) => /so sánh/i.test(ch.title) && ch.data?.length === 2);
      if (!hasCompChart) {
        validatedResult.charts.unshift({
          id: 'chart-period-compare',
          type: 'bar',
          title: `So sánh doanh thu: ${compLabel} và ${curLabel}`,
          xKey: 'name',
          xAxisKey: 'name',
          yKey: 'revenue',
          yAxisKey: 'revenue',
          yKeys: [{ key: 'revenue', name: 'Doanh thu (VNĐ)', color: '#0056D2' }],
          data: [
            { name: compLabel, revenue: compRevenue, value: compRevenue },
            { name: curLabel, revenue: verifiedMetrics.totalRevenue || 0, value: verifiedMetrics.totalRevenue || 0 },
          ],
        });
      }
    }

    console.log(`[VisualizationAgent] Dashboard validated successfully (${validatedResult.kpiCards.length} KPI cards, ${validatedResult.charts.length} charts).`);

    return {
      success: true,
      dashboardConfig: {
        kpiCards: validatedResult.kpiCards,
        charts: validatedResult.charts,
      }
    };
  } catch (err) {
    console.error('[VisualizationAgent] Error:', err.message);

    const col = verifiedMetrics?.collection;

    if (col === 'roadmaps' && Array.isArray(verifiedMetrics?.byRoadmap) && verifiedMetrics.byRoadmap.length > 0) {
      const topRd = verifiedMetrics.byRoadmap[0];
      return {
        success: false,
        error: err.message,
        dashboardConfig: {
          kpiCards: [
            { id: 'kpi-rd-total', title: 'Tổng lộ trình học tập', rawValue: verifiedMetrics.totalRoadmaps || 0, formattedValue: `${verifiedMetrics.totalRoadmaps || 0} lộ trình`, trend: 'neutral' },
            { id: 'kpi-rd-top', title: 'Lộ trình dẫn đầu', rawValue: topRd.learnersCount || 0, formattedValue: `${topRd.learnersCount || 0} học viên`, description: topRd.roadmapTitle, trend: 'up' },
          ],
          charts: [
            {
              id: 'chart-roadmap-fallback',
              type: 'bar',
              title: 'Số học viên theo lộ trình học tập',
              xKey: 'roadmapTitle',
              xAxisKey: 'roadmapTitle',
              yKey: 'learnersCount',
              yAxisKey: 'learnersCount',
              yKeys: [{ key: 'learnersCount', name: 'Số học viên', color: '#0056D2' }],
              data: verifiedMetrics.byRoadmap.slice(0, 7).map((r) => ({ ...r, name: r.roadmapTitle, value: r.learnersCount })),
            },
          ],
        },
      };
    }

    if (col === 'fields' && Array.isArray(verifiedMetrics?.byField) && verifiedMetrics.byField.length > 0) {
      return {
        success: false,
        error: err.message,
        dashboardConfig: {
          kpiCards: [
            { id: 'kpi-field-total', title: 'Tổng số lĩnh vực', rawValue: verifiedMetrics.totalFields || 0, formattedValue: `${verifiedMetrics.totalFields || 0} lĩnh vực`, trend: 'neutral' },
          ],
          charts: [
            {
              id: 'chart-field-fallback',
              type: 'bar',
              title: 'Số học viên theo lĩnh vực',
              xKey: 'fieldName',
              xAxisKey: 'fieldName',
              yKey: 'learnersCount',
              yAxisKey: 'learnersCount',
              yKeys: [{ key: 'learnersCount', name: 'Số học viên', color: '#0056D2' }],
              data: verifiedMetrics.byField.slice(0, 8).map((f) => ({ ...f, name: f.fieldName, value: f.learnersCount })),
            },
          ],
        },
      };
    }

    const genericFallbackMap = {
      aicourseproposals: { title: 'Đề xuất khóa học nổi bật từ AI', dataKey: 'topProposals', xKey: 'title', yKey: 'demandCount', yName: 'Số lượt đề xuất', kpiTitle: 'Tổng đề xuất khóa học', kpiVal: verifiedMetrics?.totalProposals },
      airoadmapproposals: { title: 'Đề xuất lộ trình nổi bật từ AI', dataKey: 'topProposals', xKey: 'title', yKey: 'demandCount', yName: 'Số lượt đề xuất', kpiTitle: 'Tổng đề xuất lộ trình', kpiVal: verifiedMetrics?.totalProposals },
      aicareerintents: { title: 'Nhu cầu nghề nghiệp của học viên', dataKey: 'topRoles', xKey: 'normalizedRole', yKey: 'count', yName: 'Số lượt', kpiTitle: 'Tổng nhu cầu nghề nghiệp', kpiVal: verifiedMetrics?.totalIntents },
      advisor_logs: { title: 'Phân loại phản hồi tư vấn AI', dataKey: 'byResponseType', xKey: 'responseType', yKey: 'count', yName: 'Số lượt', kpiTitle: 'Tổng lượt tư vấn AI', kpiVal: verifiedMetrics?.totalLogs },
      orders: { title: 'Đơn hàng theo trạng thái', dataKey: 'byStatus', xKey: 'status', yKey: 'count', yName: 'Số đơn', kpiTitle: 'Tổng đơn hàng', kpiVal: verifiedMetrics?.totalOrders },
      sepaypayments: { title: 'Giao dịch SePay theo trạng thái', dataKey: 'byStatus', xKey: 'status', yKey: 'count', yName: 'Số lượt', kpiTitle: 'Tổng giao dịch SePay', kpiVal: verifiedMetrics?.totalPayments },
      monthlyexams: { title: 'Đề thi định kỳ theo lĩnh vực', dataKey: 'byField', xKey: 'field', yKey: 'count', yName: 'Số đề thi', kpiTitle: 'Tổng đề thi định kỳ', kpiVal: verifiedMetrics?.totalMonthlyExams },
      questionbanks: { title: 'Ngân hàng câu hỏi theo loại', dataKey: 'byType', xKey: 'type', yKey: 'count', yName: 'Số ngân hàng', kpiTitle: 'Tổng ngân hàng câu hỏi', kpiVal: verifiedMetrics?.totalBanks },
      questions: { title: 'Phân bổ câu hỏi theo độ khó', dataKey: 'byDifficulty', xKey: 'difficulty', yKey: 'count', yName: 'Số câu hỏi', kpiTitle: 'Tổng câu hỏi', kpiVal: verifiedMetrics?.totalQuestions },
      instructorreviews: { title: 'Đánh giá giảng viên theo khóa học', dataKey: 'byCourse', xKey: 'courseTitle', yKey: 'count', yName: 'Số đánh giá', kpiTitle: 'Tổng đánh giá', kpiVal: verifiedMetrics?.totalReviews },
      flashcardsets: { title: 'Bộ thẻ Flashcard nổi bật', dataKey: 'topSets', xKey: 'title', yKey: 'totalLearns', yName: 'Lượt học', kpiTitle: 'Tổng bộ Flashcard', kpiVal: verifiedMetrics?.totalSets },
      drivefiles: { title: 'Số tệp Drive theo chức năng', dataKey: 'byModule', xKey: 'module', yKey: 'count', yName: 'Số tệp', kpiTitle: 'Tổng tệp Drive', kpiVal: verifiedMetrics?.totalFiles },
      messages: { title: 'Tin nhắn theo vai trò người gửi', dataKey: 'bySenderRole', xKey: 'senderRole', yKey: 'count', yName: 'Số tin nhắn', kpiTitle: 'Tổng tin nhắn', kpiVal: verifiedMetrics?.totalMessages },
      notifications: { title: 'Thông báo theo loại', dataKey: 'byType', xKey: 'type', yKey: 'count', yName: 'Số thông báo', kpiTitle: 'Tổng thông báo', kpiVal: verifiedMetrics?.totalNotifications },
      analyticsreports: { title: 'Báo cáo AI quản trị theo cấp độ', dataKey: 'byLevel', xKey: 'level', yKey: 'count', yName: 'Số báo cáo', kpiTitle: 'Tổng báo cáo AI', kpiVal: verifiedMetrics?.totalReports },
      permissionauditlogs: { title: 'Nhật ký phân quyền theo đối tượng', dataKey: 'byTargetType', xKey: 'targetType', yKey: 'count', yName: 'Số lượt', kpiTitle: 'Tổng nhật ký', kpiVal: verifiedMetrics?.totalCount },
      rolepermissions: { title: 'Phân quyền theo vai trò', dataKey: 'byRole', xKey: 'role', yKey: 'count', yName: 'Số quyền', kpiTitle: 'Tổng bản ghi quyền', kpiVal: verifiedMetrics?.totalCount },
      resources: { title: 'Tài nguyên phân quyền theo nhóm', dataKey: 'byGroup', xKey: 'group', yKey: 'count', yName: 'Số tài nguyên', kpiTitle: 'Tổng tài nguyên', kpiVal: verifiedMetrics?.totalCount },
    };
    const fb = genericFallbackMap[col];
    if (fb && Array.isArray(verifiedMetrics?.[fb.dataKey]) && verifiedMetrics[fb.dataKey].length > 0) {
      return {
        success: false,
        error: err.message,
        dashboardConfig: {
          kpiCards: [
            { id: `kpi-${col}-total`, title: fb.kpiTitle, rawValue: fb.kpiVal || 0, formattedValue: `${fb.kpiVal || 0}`, trend: 'neutral' },
          ],
          charts: [
            {
              id: `chart-${col}-fallback`,
              type: 'bar',
              title: fb.title,
              xKey: fb.xKey,
              xAxisKey: fb.xKey,
              yKey: fb.yKey,
              yAxisKey: fb.yKey,
              yKeys: [{ key: fb.yKey, name: fb.yName, color: '#0056D2' }],
              data: verifiedMetrics[fb.dataKey].slice(0, 8).map((row) => ({ ...row, name: row[fb.xKey], value: row[fb.yKey] })),
            },
          ],
        },
      };
    }

    // Fallback deterministic dashboard built from verifiedMetrics
    const fallbackKpis = [
      {
        id: 'kpi-fb-rev',
        title: `Doanh thu ${curLabel}`,
        rawValue: verifiedMetrics?.totalRevenue || 0,
        formattedValue: verifiedMetrics?.formattedTotalRevenue || '0 ₫',
        trend: 'neutral',
      },
      {
        id: 'kpi-fb-trans',
        title: `Giao dịch ${curLabel}`,
        rawValue: verifiedMetrics?.totalTransactions || safeDataSample.length,
        formattedValue: `${verifiedMetrics?.totalTransactions || safeDataSample.length} đơn`,
        trend: 'neutral',
      },
    ];
    const fallbackCharts = [];

    if (verifiedMetrics?.comparePeriod) {
      const compRev = verifiedMetrics.comparePeriod.totalRevenue || 0;
      fallbackKpis.push({
        id: 'kpi-fb-comp',
        title: `Doanh thu ${compLabel}`,
        rawValue: compRev,
        formattedValue: verifiedMetrics.comparePeriod.formattedTotalRevenue || '0 ₫',
        description: compRev === 0 ? 'Chưa phát sinh giao dịch' : `${verifiedMetrics.comparePeriod.transactionCount || 0} giao dịch`,
        trend: 'neutral',
      });
      fallbackCharts.push({
        id: 'chart-compare-fallback',
        type: 'bar',
        title: `So sánh doanh thu: ${compLabel} và ${curLabel}`,
        xKey: 'name',
        xAxisKey: 'name',
        yKey: 'revenue',
        yAxisKey: 'revenue',
        yKeys: [{ key: 'revenue', name: 'Doanh thu (VNĐ)', color: '#0056D2' }],
        data: [
          { name: compLabel, revenue: compRev, value: compRev },
          { name: curLabel, revenue: verifiedMetrics?.totalRevenue || 0, value: verifiedMetrics?.totalRevenue || 0 },
        ],
      });
    }

    if (verifiedMetrics?.byCourse && verifiedMetrics.byCourse.length > 0) {
      fallbackCharts.push({
        id: 'chart-course-fallback',
        type: 'bar',
        title: 'Doanh thu theo khóa học',
        xKey: 'courseTitle',
        xAxisKey: 'courseTitle',
        yKey: 'revenue',
        yAxisKey: 'revenue',
        yKeys: [{ key: 'revenue', name: 'Doanh thu (VNĐ)', color: '#0056D2' }],
        data: verifiedMetrics.byCourse.slice(0, 7),
      });
    }

    return {
      success: false,
      error: err.message,
      dashboardConfig: {
        kpiCards: fallbackKpis,
        charts: fallbackCharts,
      }
    };
  }
}

export default { runVisualizationAgent };
