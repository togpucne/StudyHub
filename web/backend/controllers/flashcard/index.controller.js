import FlashcardSet from '../../models/flashcard/flashcardSet.model.js';
import FlashcardCard from '../../models/flashcard/flashcardCard.model.js';
import User from '../../models/user/user.model.js';
import { addXpToUser } from '../../services/user/xp.service.js';

// @desc    Create a new flashcard set along with its cards
// @route   POST /api/student/flashcards
// @access  Private
export const createFlashcardSet = async (req, res, next) => {
  try {
    const { title, description, visibility, source, course_id, course_ids, cards } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: 'Tiêu đề bộ thẻ là bắt buộc' });
    }

    if (!cards || !Array.isArray(cards) || cards.length === 0) {
      return res.status(400).json({ message: 'Bộ thẻ phải có ít nhất 1 thẻ' });
    }

    let initialCourseIds = [];
    if (Array.isArray(course_ids)) {
      initialCourseIds = course_ids.map(c => String(c).trim()).filter(Boolean);
    }
    if (course_id && !initialCourseIds.includes(String(course_id))) {
      initialCourseIds.push(String(course_id));
    }

    // Create the set
    const flashcardSet = await FlashcardSet.create({
      owner_id: req.user._id,
      course_id: course_id || (initialCourseIds.length > 0 ? initialCourseIds[0] : null),
      course_ids: initialCourseIds,
      title: title.trim(),
      description: description || '',
      visibility: visibility || 'public',
      source: source || 'manual',
      total_cards: cards.length,
      total_views: 0,
      total_learns: 0
    });

    // Format cards with set_id
    const cardsToInsert = cards.map((card, index) => ({
      set_id: flashcardSet._id,
      front: card.front ? card.front.trim() : '',
      back: card.back ? card.back.trim() : '',
      image: card.image || null,
      order_no: typeof card.order_no === 'number' ? card.order_no : index
    }));

    // Save cards
    const createdCards = await FlashcardCard.insertMany(cardsToInsert);

    return res.status(201).json({
      success: true,
      data: {
        set: flashcardSet,
        cards: createdCards
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all flashcard sets with filtering
// @route   GET /api/student/flashcards
// @access  Private
export const getFlashcardSets = async (req, res, next) => {
  try {
    const { search, my_only, visibility, course_id } = req.query;
    const userId = req.user._id;

    let query = {};

    // Filter by own sets or other's visible sets
    if (my_only === 'true') {
      query.owner_id = userId;
    } else {
      // Default: show user's own sets AND other people's public sets
      query.$or = [
        { owner_id: userId },
        { visibility: 'public' }
      ];
    }

    // Filter by visiblity if requested specifically
    if (visibility) {
      query.visibility = visibility;
    }

    // Filter by course (match single course_id OR course_ids array)
    if (course_id) {
      query.$and = query.$and || [];
      query.$and.push({
        $or: [
          { course_id: course_id },
          { course_ids: course_id }
        ]
      });
    }

    // Filter by text search
    if (search && search.trim()) {
      query.$and = query.$and || [];
      query.$and.push({
        $or: [
          { title: { $regex: search.trim(), $options: 'i' } },
          { description: { $regex: search.trim(), $options: 'i' } }
        ]
      });
    }

    // Find and populate owner info
    let sets = await FlashcardSet.find(query)
      .populate('owner_id', 'full_name avatar role')
      .sort({ created_at: -1 });

    // Filter for student view: only return sets created by users with role === 'student'
    if (req.user && req.user.role === 'student' && my_only !== 'true' && !course_id) {
      sets = sets.filter(s => s.owner_id && s.owner_id.role === 'student');
    }

    return res.status(200).json({
      success: true,
      count: sets.length,
      data: sets
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get details of a flashcard set (details + cards)
// @route   GET /api/student/flashcards/:id
// @access  Private
export const getFlashcardSetById = async (req, res, next) => {
  try {
    const set = await FlashcardSet.findById(req.params.id)
      .populate('owner_id', 'full_name avatar role');

    if (!set) {
      return res.status(404).json({ message: 'Không tìm thấy bộ thẻ ghi nhớ' });
    }

    // Auth check: if private, only owner can view
    if (set.visibility === 'private' && set.owner_id._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Bạn không có quyền truy cập bộ thẻ này' });
    }

    // Increment views
    set.total_views += 1;
    await set.save();

    // Fetch cards
    const cards = await FlashcardCard.find({ set_id: set._id }).sort({ order_no: 1 });

    return res.status(200).json({
      success: true,
      data: {
        set,
        cards
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update an existing flashcard set and its cards
// @route   PUT /api/student/flashcards/:id
// @access  Private
export const updateFlashcardSet = async (req, res, next) => {
  try {
    const { title, description, visibility, course_id, cards } = req.body;
    const setId = req.params.id;

    // Check set exists
    const set = await FlashcardSet.findById(setId);
    if (!set) {
      return res.status(404).json({ message: 'Không tìm thấy bộ thẻ ghi nhớ' });
    }

    // Check ownership (owner or admin can update)
    const isOwner = set.owner_id && set.owner_id.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ message: 'Bạn không thể sửa bộ thẻ của người khác' });
    }

    if (!title || !title.trim()) {
      return res.status(400).json({ message: 'Tiêu đề bộ thẻ là bắt buộc' });
    }

    // Update set attributes
    set.title = title.trim();
    set.description = description || '';
    if (visibility) set.visibility = visibility;
    
    if (req.body.course_ids && Array.isArray(req.body.course_ids)) {
      set.course_ids = Array.from(new Set(req.body.course_ids.map(c => String(c).trim()).filter(Boolean)));
      if (set.course_ids.length > 0) set.course_id = set.course_ids[0];
    } else if (course_id !== undefined) {
      set.course_id = course_id || null;
      if (course_id && !set.course_ids.includes(String(course_id))) {
        set.course_ids.push(String(course_id));
      }
    }

    if (cards && Array.isArray(cards)) {
      if (cards.length === 0) {
        return res.status(400).json({ message: 'Bộ thẻ phải có ít nhất 1 thẻ' });
      }
      set.total_cards = cards.length;
    }

    await set.save();

    // If new cards array is supplied, replace all existing cards
    let updatedCards = [];
    if (cards && Array.isArray(cards)) {
      // Delete old cards
      await FlashcardCard.deleteMany({ set_id: setId });

      // Insert new cards
      const cardsToInsert = cards.map((card, index) => ({
        set_id: setId,
        front: card.front ? card.front.trim() : '',
        back: card.back ? card.back.trim() : '',
        image: card.image || null,
        order_no: typeof card.order_no === 'number' ? card.order_no : index
      }));

      updatedCards = await FlashcardCard.insertMany(cardsToInsert);
    } else {
      updatedCards = await FlashcardCard.find({ set_id: setId }).sort({ order_no: 1 });
    }

    return res.status(200).json({
      success: true,
      message: 'Cập nhật bộ thẻ thành công',
      data: {
        set,
        cards: updatedCards
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a flashcard set and its cards
// @route   DELETE /api/student/flashcards/:id
// @access  Private
export const deleteFlashcardSet = async (req, res, next) => {
  try {
    const setId = req.params.id;

    // Check set exists
    const set = await FlashcardSet.findById(setId);
    if (!set) {
      return res.status(404).json({ message: 'Không tìm thấy bộ thẻ ghi nhớ' });
    }

    // Check ownership (owner or admin can delete)
    const isOwner = set.owner_id && set.owner_id.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ message: 'Bạn không thể xóa bộ thẻ của người khác' });
    }

    // Delete cards and set
    await FlashcardCard.deleteMany({ set_id: setId });
    await FlashcardSet.findByIdAndDelete(setId);

    return res.status(200).json({
      success: true,
      message: 'Xóa bộ thẻ ghi nhớ thành công'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Increment learn count of a flashcard set
// @route   POST /api/student/flashcards/:id/learn
// @access  Private
export const incrementLearnCount = async (req, res, next) => {
  try {
    const set = await FlashcardSet.findById(req.params.id);
    if (!set) {
      return res.status(404).json({ message: 'Không tìm thấy bộ thẻ ghi nhớ' });
    }

    set.total_learns += 1;
    await set.save();

    // Award +20 XP for learning flashcards
    try {
      if (req.user?._id) {
        await addXpToUser(req.user._id, 20, 'flashcard');
      }
    } catch (xpErr) {
      console.warn('[incrementLearnCount] Error awarding XP:', xpErr);
    }

    return res.status(200).json({
      success: true,
      message: 'Đã hoàn thành lượt học thẻ',
      total_learns: set.total_learns
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Attach or detach a course ID to a flashcard set (Many-to-Many)
// @route   PUT /api/student/flashcards/:id/attach-course
// @access  Private
export const attachCourseToFlashcard = async (req, res, next) => {
  try {
    const { course_id, action } = req.body;
    const setId = req.params.id;

    if (!course_id) {
      return res.status(400).json({ message: 'course_id là bắt buộc' });
    }

    const set = await FlashcardSet.findById(setId);
    if (!set) {
      return res.status(404).json({ message: 'Không tìm thấy bộ thẻ ghi nhớ' });
    }

    const cidStr = String(course_id).trim();
    let currentIds = Array.isArray(set.course_ids) ? set.course_ids.map(c => String(c)) : [];

    if (action === 'detach') {
      currentIds = currentIds.filter(c => c !== cidStr);
      if (set.course_id === cidStr) {
        set.course_id = currentIds.length > 0 ? currentIds[0] : null;
      }
    } else {
      if (!currentIds.includes(cidStr)) {
        currentIds.push(cidStr);
      }
      set.course_id = cidStr;
    }

    set.course_ids = currentIds;
    await set.save();

    return res.status(200).json({
      success: true,
      message: action === 'detach' ? 'Đã gỡ bộ thẻ khỏi khóa học' : 'Đã gắn bộ thẻ vào khóa học thành công',
      data: set
    });
  } catch (error) {
    next(error);
  }
};
