import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import Course from '../models/course/course.model.js';
import Quiz from '../models/quiz/quiz.model.js';
import QuizAttempt from '../models/quiz/quizAttempt.model.js';
import User from '../models/user/user.model.js';
import QuestionBank from '../models/questionBank/questionBank.model.js';
import FlashcardSet from '../models/flashcard/flashcardSet.model.js';
import IssuedCertificate from '../models/certificate/issuedCertificate.model.js';

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('MongoDB connected');

  const teachers = await User.find({ role: 'teacher' }).lean();
  console.log('\n--- TEACHERS ---');
  for (const t of teachers) {
    const courses = await Course.find({ created_by: t._id }).lean();
    console.log(`Teacher: ${t.full_name} (${t.email}) ID: ${t._id}`);
    console.log(`  Courses created (${courses.length}):`);
    courses.forEach(c => {
      const enrolls = c.enrolledStudents || [];
      const completed = enrolls.filter(s => s.progress >= 100).length;
      console.log(`    - ${c.title} | Enrolled: ${enrolls.length} | 100% completed: ${completed}`);
    });
  }

  const allCourses = await Course.find().lean();
  console.log(`\nTotal Courses in DB: ${allCourses.length}`);

  const allQuizzes = await Quiz.find().lean();
  console.log(`Total Quizzes in DB: ${allQuizzes.length}`);

  const allAttempts = await QuizAttempt.find().lean();
  console.log(`Total QuizAttempts: ${allAttempts.length}`);

  const allQuestionBanks = await QuestionBank.find().lean();
  console.log(`Total QuestionBanks: ${allQuestionBanks.length}`);

  const allFlashcards = await FlashcardSet.find().lean();
  console.log(`Total Flashcards: ${allFlashcards.length}`);

  const issuedCerts = await IssuedCertificate.find().lean();
  console.log(`Total Issued Certificates: ${issuedCerts.length}`);

  await mongoose.disconnect();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
