const express = require('express');
const FeeStructure = require('../models/FeeStructure');
const FeeRecord = require('../models/FeeRecord');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

const generateReceiptNo = () => {
  const yr = new Date().getFullYear();
  const rnd = Math.floor(100000 + Math.random() * 900000);
  return `RCPT-${yr}-${rnd}`;
};

const formatFeeRecordsWithSummary = (records) => {
  const now = new Date();
  const enriched = records.map((r) => {
    const obj = r.toObject();
    if (obj.pendingAmount > 0 && new Date(obj.dueDate) < now && obj.status !== 'paid') {
      obj.status = 'overdue';
    }
    return obj;
  });

  const totalBilled = enriched.reduce((sum, r) => sum + (r.totalAmount || 0), 0);
  const totalCollected = enriched.reduce((sum, r) => sum + (r.paidAmount || 0), 0);
  const totalPending = enriched.reduce((sum, r) => sum + (r.pendingAmount || 0), 0);

  return {
    records: enriched,
    summary: {
      totalRecords: enriched.length,
      totalBilled,
      totalCollected,
      totalPaid: totalCollected,
      totalPending,
      collectionRate: totalBilled > 0 ? Number(((totalCollected / totalBilled) * 100).toFixed(1)) : 0,
      paidCount: enriched.filter((r) => r.status === 'paid').length,
      overdueCount: enriched.filter((r) => r.status === 'overdue').length,
    },
  };
};

// Role-aware fee overview
router.get('/', auth, async (req, res) => {
  try {
    const query = req.userRole === 'student' ? { student: req.userId } : {};
    const records = await FeeRecord.find(query)
      .populate('student', 'name email class profile.uniqueId profile.mobileNo')
      .populate('feeStructure', 'title semester tuitionFee labFee libraryFee examFee miscFee academicYear description')
      .sort({ semester: 1, dueDate: 1 });

    res.json(formatFeeRecordsWithSummary(records));
  } catch (error) {
    console.error('Error fetching fee overview:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get fee structures
router.get('/structures', auth, async (req, res) => {
  try {
    const { class: className, semester } = req.query;
    const query = {};
    if (className) query.class = className;
    if (semester) query.semester = Number(semester);

    const structures = await FeeStructure.find(query)
      .populate('createdBy', 'name')
      .sort({ semester: 1, createdAt: -1 });

    res.json(structures);
  } catch (error) {
    console.error('Error fetching fee structures:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Create semester fee structure & auto-assign ledgers to matching students
router.post('/structures', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const {
      title,
      semester,
      class: className,
      academicYear,
      tuitionFee = 0,
      labFee = 0,
      libraryFee = 0,
      examFee = 0,
      miscFee = 0,
      dueDate,
      description
    } = req.body;

    if (!title || !semester || !className || !dueDate) {
      return res.status(400).json({ message: 'Title, semester, class, and due date are required' });
    }

    const totalAmount =
      Number(tuitionFee) +
      Number(labFee) +
      Number(libraryFee) +
      Number(examFee) +
      Number(miscFee);

    const structure = new FeeStructure({
      title: title.trim(),
      semester: Number(semester),
      class: className.trim(),
      academicYear: academicYear || '2026-27',
      tuitionFee: Number(tuitionFee),
      labFee: Number(labFee),
      libraryFee: Number(libraryFee),
      examFee: Number(examFee),
      miscFee: Number(miscFee),
      totalAmount,
      dueDate: new Date(dueDate),
      description: description || '',
      createdBy: req.userId
    });

    await structure.save();

    // Assign fee records to students in that class (or all active students if className === 'All')
    const studentQuery = { role: 'student', isActive: true };
    if (className.trim().toLowerCase() !== 'all') {
      studentQuery.class = className.trim();
    }

    const students = await User.find(studentQuery).select('_id class semester');
    let assignedCount = 0;

    for (const student of students) {
      await FeeRecord.findOneAndUpdate(
        { student: student._id, feeStructure: structure._id },
        {
          $setOnInsert: {
            student: student._id,
            feeStructure: structure._id,
            class: student.class || className.trim(),
            semester: Number(semester),
            totalAmount,
            paidAmount: 0,
            pendingAmount: totalAmount,
            dueDate: new Date(dueDate),
            status: new Date(dueDate) < new Date() && totalAmount > 0 ? 'overdue' : 'pending',
            payments: []
          }
        },
        { upsert: true }
      );
      assignedCount += 1;
    }

    res.status(201).json({
      structure,
      assignedCount
    });
  } catch (error) {
    console.error('Error creating fee structure:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: View all student fee records + summary analytics
router.get('/records', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const { status, class: className, semester } = req.query;
    const query = {};
    if (status) query.status = status;
    if (className) query.class = className;
    if (semester) query.semester = Number(semester);

    const records = await FeeRecord.find(query)
      .populate('student', 'name email class profile.uniqueId profile.mobileNo')
      .populate('feeStructure', 'title semester tuitionFee labFee libraryFee examFee miscFee academicYear')
      .sort({ dueDate: 1, createdAt: -1 });

    res.json(formatFeeRecordsWithSummary(records));
  } catch (error) {
    console.error('Error fetching fee records:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Student: View own fee ledgers, history, and receipts
router.get('/my', auth, auth.requireRole('student'), async (req, res) => {
  try {
    const records = await FeeRecord.find({ student: req.userId })
      .populate('feeStructure', 'title semester tuitionFee labFee libraryFee examFee miscFee academicYear description')
      .sort({ semester: 1, dueDate: 1 });

    res.json(formatFeeRecordsWithSummary(records));
  } catch (error) {
    console.error('Error fetching student fees:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Record payment (Admin or Student paying own fee)
router.post('/records/:id/pay', auth, async (req, res) => {
  try {
    const { amount, method, transactionRef, note } = req.body;
    const record = await FeeRecord.findById(req.params.id)
      .populate('student', 'name email class profile.uniqueId')
      .populate('feeStructure', 'title semester academicYear');

    if (!record) return res.status(404).json({ message: 'Fee record not found' });

    if (req.userRole === 'student' && record.student._id.toString() !== req.userId) {
      return res.status(403).json({ message: 'Not authorized to pay another student\'s fee' });
    }
    if (req.userRole === 'teacher') {
      return res.status(403).json({ message: 'Teachers cannot record fee payments' });
    }

    const payAmount = Number(amount);
    if (!payAmount || payAmount <= 0) {
      return res.status(400).json({ message: 'Payment amount must be greater than zero' });
    }
    if (payAmount > record.pendingAmount) {
      return res.status(400).json({ message: `Payment cannot exceed pending amount (${record.pendingAmount})` });
    }

    const tx = {
      receiptNo: generateReceiptNo(),
      amount: payAmount,
      method: method || 'UPI',
      transactionRef: transactionRef || `TXN-${Date.now().toString().slice(-6)}`,
      paidAt: new Date(),
      recordedBy: req.userId,
      note: note || ''
    };

    record.payments.push(tx);
    record.paidAmount += payAmount;
    record.pendingAmount = Math.max(0, record.totalAmount - record.paidAmount);
    record.status = record.pendingAmount === 0 ? 'paid' : 'partial';

    await record.save();

    res.json({
      message: 'Payment recorded successfully',
      receipt: tx,
      record
    });
  } catch (error) {
    console.error('Error recording payment:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete fee structure (Admin)
router.delete('/structures/:id', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    await FeeRecord.deleteMany({ feeStructure: req.params.id });
    await FeeStructure.findByIdAndDelete(req.params.id);
    res.json({ message: 'Fee structure deleted' });
  } catch (error) {
    console.error('Error deleting fee structure:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
