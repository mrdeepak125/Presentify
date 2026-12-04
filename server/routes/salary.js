const express = require('express');
const TeacherSalary = require('../models/TeacherSalary');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

const generateSlipNo = () => {
  const yr = new Date().getFullYear();
  const rnd = Math.floor(100000 + Math.random() * 900000);
  return `SAL-${yr}-${rnd}`;
};

const buildSummary = (records) => {
  const totalNet = records.reduce((s, r) => s + (r.netSalary || 0), 0);
  const totalPaid = records.reduce((s, r) => s + (r.paidAmount || 0), 0);
  const totalPending = records.reduce((s, r) => s + (r.pendingAmount || 0), 0);
  return {
    totalRecords: records.length,
    totalNet,
    totalPaid,
    totalPending,
    paidCount: records.filter((r) => r.status === 'paid').length,
    pendingCount: records.filter((r) => r.status !== 'paid').length
  };
};

// Admin: Get all salary records + active teachers list + summary
router.get('/', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const { month, teacherId, status } = req.query;
    const query = {};
    if (month && month !== 'all') query.month = month;
    if (teacherId) query.teacher = teacherId;
    if (status) query.status = status;

    const [records, teachers] = await Promise.all([
      TeacherSalary.find(query)
        .populate('teacher', 'name email department baseSalary profile.uniqueId profile.mobileNo')
        .sort({ month: -1, createdAt: -1 })
        .lean(),
      User.find({ role: 'teacher', isActive: true })
        .select('name email department baseSalary profile.uniqueId')
        .sort({ name: 1 })
        .lean()
    ]);

    res.json({
      records,
      teachers,
      summary: buildSummary(records)
    });
  } catch (error) {
    console.error('Error fetching salaries:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Teacher: View own complete month-by-month salary ledger & payment history
router.get('/my', auth, auth.requireRole('teacher', 'admin'), async (req, res) => {
  try {
    const records = await TeacherSalary.find({ teacher: req.userId })
      .populate('teacher', 'name email department baseSalary profile.uniqueId')
      .sort({ month: -1, createdAt: -1 })
      .lean();

    res.json({
      records,
      summary: buildSummary(records)
    });
  } catch (error) {
    console.error('Error fetching personal salary ledger:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Create or update salary record for a teacher for a specific month
router.post('/', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const {
      teacherId,
      month,
      baseSalary,
      allowances = 0,
      bonus = 0,
      deductions = 0,
      notes = ''
    } = req.body || {};

    if (!teacherId || !month || baseSalary === undefined) {
      return res.status(400).json({ message: 'Teacher, month, and base salary are required' });
    }

    const teacher = await User.findById(teacherId);
    if (!teacher || teacher.role !== 'teacher') {
      return res.status(404).json({ message: 'Teacher not found' });
    }

    const base = Math.max(0, Number(baseSalary) || 0);
    const allow = Math.max(0, Number(allowances) || 0);
    const bns = Math.max(0, Number(bonus) || 0);
    const ded = Math.max(0, Number(deductions) || 0);
    const netSalary = Math.max(0, base + allow + bns - ded);

    // Also update teacher's default baseSalary
    teacher.baseSalary = base;
    await teacher.save();
    auth.invalidateCache(teacher._id);

    let record = await TeacherSalary.findOne({ teacher: teacherId, month: month.trim() });
    if (record) {
      record.baseSalary = base;
      record.allowances = allow;
      record.bonus = bns;
      record.deductions = ded;
      record.netSalary = netSalary;
      record.pendingAmount = Math.max(0, netSalary - record.paidAmount);
      record.status = record.pendingAmount === 0 ? 'paid' : record.paidAmount > 0 ? 'partial' : 'pending';
      record.notes = String(notes || '').trim();
      await record.save();
    } else {
      record = await TeacherSalary.create({
        teacher: teacherId,
        month: month.trim(),
        baseSalary: base,
        allowances: allow,
        bonus: bns,
        deductions: ded,
        netSalary,
        paidAmount: 0,
        pendingAmount: netSalary,
        status: netSalary === 0 ? 'paid' : 'pending',
        payments: [],
        notes: String(notes || '').trim(),
        createdBy: req.userId
      });
    }

    const populated = await TeacherSalary.findById(record._id)
      .populate('teacher', 'name email department baseSalary profile.uniqueId')
      .lean();

    res.status(201).json({ message: 'Faculty salary entry saved', record: populated });
  } catch (error) {
    console.error('Error saving salary entry:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: 1-click generate monthly payroll for all active teachers missing an entry for that month
router.post('/generate', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const { month } = req.body || {};
    if (!month) return res.status(400).json({ message: 'Month (YYYY-MM) is required' });

    const [teachers, existing] = await Promise.all([
      User.find({ role: 'teacher', isActive: true }).select('_id baseSalary').lean(),
      TeacherSalary.find({ month: month.trim() }).select('teacher').lean()
    ]);

    const existingIds = new Set(existing.map((e) => e.teacher.toString()));
    const toInsert = [];

    for (const t of teachers) {
      if (existingIds.has(t._id.toString())) continue;
      const base = Number(t.baseSalary || 45000);
      toInsert.push({
        teacher: t._id,
        month: month.trim(),
        baseSalary: base,
        allowances: 0,
        bonus: 0,
        deductions: 0,
        netSalary: base,
        paidAmount: 0,
        pendingAmount: base,
        status: 'pending',
        payments: [],
        createdBy: req.userId
      });
    }

    if (toInsert.length > 0) {
      await TeacherSalary.insertMany(toInsert, { ordered: false }).catch(() => {});
    }

    res.json({
      message: `Generated ${toInsert.length} payroll record(s) for ${month}`,
      createdCount: toInsert.length
    });
  } catch (error) {
    console.error('Error generating payroll:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Pay teacher salary (full or partial disbursement with date & receipt slip)
router.post('/:id/pay', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const { amount, method = 'Bank Transfer', transactionRef = '', paidAt, note = '' } = req.body || {};
    const record = await TeacherSalary.findById(req.params.id)
      .populate('teacher', 'name email department profile.uniqueId');

    if (!record) return res.status(404).json({ message: 'Salary record not found' });

    const payAmount = Number(amount);
    if (!payAmount || payAmount <= 0) {
      return res.status(400).json({ message: 'Payment amount must be greater than zero' });
    }
    if (payAmount > record.pendingAmount) {
      return res.status(400).json({ message: `Amount cannot exceed pending salary (₹${record.pendingAmount})` });
    }

    const tx = {
      receiptNo: generateSlipNo(),
      amount: payAmount,
      method,
      transactionRef: transactionRef.trim() || `SALTXN-${Date.now().toString().slice(-6)}`,
      paidAt: paidAt ? new Date(paidAt) : new Date(),
      note: String(note || '').trim(),
      paidBy: req.userId
    };

    record.payments.push(tx);
    record.paidAmount += payAmount;
    record.pendingAmount = Math.max(0, record.netSalary - record.paidAmount);
    record.status = record.pendingAmount === 0 ? 'paid' : 'partial';
    await record.save();

    res.json({
      message: `Salary of ₹${payAmount.toLocaleString('en-IN')} disbursed to ${record.teacher?.name}`,
      receipt: tx,
      record
    });
  } catch (error) {
    console.error('Error paying teacher salary:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Delete a salary entry
router.delete('/:id', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const deleted = await TeacherSalary.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Salary record not found' });
    res.json({ message: 'Salary record deleted' });
  } catch (error) {
    console.error('Error deleting salary record:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
