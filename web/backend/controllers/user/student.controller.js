// Student Controller
import User from '../../models/user/user.model.js';

export const getStudentDashboard = async (req, res) => {
  try {
    // Return sample or real student statistics/activities
    return res.status(200).json({
      message: 'Student Dashboard Data',
      stats: {
        completedLessons: 28,
        activeCourses: 5,
        flashcardsStudied: 120,
        studyTime: '12.5h'
      }
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Server error' });
  }
};
