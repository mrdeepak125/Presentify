const express = require('express');
const Feedback = require('../models/Feedback');
const auth = require('../middleware/auth');

const router = express.Router();

const CATEGORIES = ['Faculty', 'Classroom', 'Timetable', 'Infrastructure', 'Technical Issues', 'Other'];
const STATUSES = ['Pending', 'In Progress', 'Resolved'];

// Student / Teacher: Submit feedback or issue
router.post('/', auth, async (req, res) => {
  try {
    const { category, title, description, targetRef, priority, isAnonymous } = req.body;

    if (!category || !CATEGORIES.includes(category)) {
      return res.status(400).json({ message: 'Valid category is required' });
    }
    if (!title || !description) {
      return res.status(400).json({ message: 'Title and description are required' });
    }

    const feedback = new Feedback({
      submittedBy: req.userId,
      submitterRole: req.userRole === 'teacher' ? 'teacher' : 'student',
      category,
      title: title.trim(),
      description: description.trim(),
      targetRef: targetRef ? targetRef.trim() : '',
      priority: ['Low', 'Medium', 'High'].includes(priority) ? priority : 'Medium',
      isAnonymous: Boolean(isAnonymous)
    });

    await feedback.save();
    res.status(201).json(feedback);
  } catch (error) {
    console.error('Error submitting feedback:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Student / Teacher: Get own submitted feedback & issues
router.get('/my', auth, async (req, res) => {
  try {
    const items = await Feedback.find({ submittedBy: req.userId })
      .populate('updatedBy', 'name')
      .sort({ createdAt: -1 });
    res.json(items);
  } catch (error) {
    console.error('Error fetching own feedback:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Get all feedback/issues (strictly masking anonymous submitter identity)
router.get('/', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const { category, status, priority } = req.query;
    const query = {};
    if (category) query.category = category;
    if (status) query.status = status;
    if (priority) query.priority = priority;

    const items = await Feedback.find(query)
      .populate('submittedBy', 'name email class profile.uniqueId')
      .populate('updatedBy', 'name')
      .sort({ createdAt: -1 });

    const sanitized = items.map((item) => {
      const obj = item.toObject();
      if (obj.isAnonymous) {
        obj.submittedBy = {
          name: 'Anonymous Reporter',
          email: null,
          class: null,
          profile: { uniqueId: 'ANONYMOUS' }
        };
      }
      return obj;
    });

    res.json(sanitized);
  } catch (error) {
    console.error('Error fetching feedback list:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin / Dashboard: Analytics on frequently reported issues
router.get('/analytics', auth, async (req, res) => {
  try {
    const all = await Feedback.find().sort({ createdAt: -1 });

    const byCategory = CATEGORIES.map((cat) => {
      const matches = all.filter((f) => f.category === cat);
      return {
        category: cat,
        total: matches.length,
        pending: matches.filter((f) => f.status === 'Pending').length,
        inProgress: matches.filter((f) => f.status === 'In Progress').length,
        resolved: matches.filter((f) => f.status === 'Resolved').length
      };
    }).sort((a, b) => b.total - a.total);

    const statusCounts = STATUSES.reduce((acc, st) => {
      acc[st] = all.filter((f) => f.status === st).length;
      return acc;
    }, {});

    // Group frequently reported topics by targetRef / title similarity
    const topicMap = {};
    all.forEach((item) => {
      const key = `${item.category}::${(item.targetRef || item.title).trim().toLowerCase()}`;
      if (!topicMap[key]) {
        topicMap[key] = {
          category: item.category,
          label: item.targetRef || item.title,
          count: 0,
          openCount: 0,
          latestTitle: item.title
        };
      }
      topicMap[key].count += 1;
      if (item.status !== 'Resolved') topicMap[key].openCount += 1;
    });

    const frequentIssues = Object.values(topicMap)
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    res.json({
      total: all.length,
      statusCounts,
      byCategory,
      frequentIssues
    });
  } catch (error) {
    console.error('Error computing feedback analytics:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Update feedback issue status & response
router.patch('/:id/status', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const { status, adminResponse } = req.body;
    if (status && !STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Status must be Pending, In Progress, or Resolved' });
    }

    const item = await Feedback.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Feedback item not found' });

    if (status) item.status = status;
    if (adminResponse !== undefined) item.adminResponse = adminResponse.trim();
    item.updatedBy = req.userId;
    if (status === 'Resolved') {
      item.resolvedAt = new Date();
    }

    await item.save();
    res.json(item);
  } catch (error) {
    console.error('Error updating feedback status:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
