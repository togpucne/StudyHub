import express from 'express';
import {
  getRoadmaps,
  getRoadmapById,
  createRoadmap,
  updateRoadmap,
  deleteRoadmap,
} from '../../controllers/roadmap/roadmap.controller.js';
import { optionalProtect } from '../../middleware/auth.middleware.js';

const router = express.Router();

router.route('/')
  .get(getRoadmaps)
  .post(optionalProtect, createRoadmap);

router.route('/:id')
  .get(getRoadmapById)
  .put(optionalProtect, updateRoadmap)
  .delete(optionalProtect, deleteRoadmap);

export default router;
