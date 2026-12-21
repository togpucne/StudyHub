import html2canvas from "html2canvas";

/**
 * Xuất toàn bộ vùng biểu đồ dashboard thành hình ảnh PNG chất lượng cao
 */
export async function exportAnalyticsToImage(elementId: string, month: string) {
  const element = document.getElementById(elementId);
  if (!element) {
    throw new Error("Không tìm thấy vùng dữ liệu biểu đồ để xuất ảnh.");
  }

  // Tạm thời bỏ scrollbar và chụp ở độ phân giải cao (scale 2x)
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: "#f8fafc",
    logging: false,
    windowWidth: element.scrollWidth,
    windowHeight: element.scrollHeight,
  });

  const image = canvas.toDataURL("image/png", 1.0);
  const link = document.createElement("a");
  link.download = `bao-cao-bieu-do-studyhub-${month || "analytics"}.png`;
  link.href = image;
  link.click();
}

/**
 * Kích hoạt hộp thoại in / xuất PDF cho Dashboard Thống kê
 */
export function printAnalyticsDashboard() {
  window.print();
}
