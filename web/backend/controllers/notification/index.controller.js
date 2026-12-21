export const getTeacherNotifications = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      message: 'Hello World từ Backend Notification Module!'
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
