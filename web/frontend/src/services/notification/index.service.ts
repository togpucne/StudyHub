const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export const getTeacherNotifications = async () => {
  const res = await fetch(`${API_URL}/teacher/notifications`);
  if (!res.ok) throw new Error("Lỗi khi kết nối đến Notification API");
  return res.json();
};
