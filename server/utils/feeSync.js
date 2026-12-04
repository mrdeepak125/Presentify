const FeeStructure = require('../models/FeeStructure');
const FeeRecord = require('../models/FeeRecord');
const User = require('../models/User');

const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildClassRegex = (className) => new RegExp(`^${escapeRegex(String(className || '').trim())}$`, 'i');

/**
 * Ensures a student has FeeRecord ledgers for every FeeStructure matching their class or 'All'.
 */
async function syncFeeRecordsForStudent(student) {
  if (!student || student.role !== 'student' || !student.isActive) return 0;
  const className = String(student.class || '').trim();
  const structureQuery = className
    ? { $or: [{ class: buildClassRegex(className) }, { class: /^all$/i }] }
    : { class: /^all$/i };

  const structures = await FeeStructure.find(structureQuery).lean();
  if (!structures.length) return 0;

  const existing = await FeeRecord.find({ student: student._id }).select('feeStructure').lean();
  const existingIds = new Set(existing.map((r) => r.feeStructure.toString()));

  const now = new Date();
  const toInsert = [];
  for (const st of structures) {
    if (existingIds.has(st._id.toString())) continue;
    const total = Number(st.totalAmount || 0);
    toInsert.push({
      student: student._id,
      feeStructure: st._id,
      class: className || st.class,
      semester: st.semester || student.semester || 1,
      baseAmount: total,
      discount: 0,
      fineAmount: 0,
      totalAmount: total,
      paidAmount: 0,
      pendingAmount: total,
      dueDate: st.dueDate,
      status: new Date(st.dueDate) < now && total > 0 ? 'overdue' : total === 0 ? 'paid' : 'pending',
      payments: []
    });
  }

  if (toInsert.length > 0) {
    await FeeRecord.insertMany(toInsert, { ordered: false }).catch(() => {});
  }
  return toInsert.length;
}

/**
 * Ensures every active matching student has a FeeRecord for a given FeeStructure (or all structures).
 */
async function syncMissingFeeRecords(structureId = null) {
  const structures = structureId
    ? await FeeStructure.find({ _id: structureId }).lean()
    : await FeeStructure.find().lean();

  if (!structures.length) return 0;

  const [students, existingPairs] = await Promise.all([
    User.find({ role: 'student', isActive: true }).select('_id class semester').lean(),
    FeeRecord.find(structureId ? { feeStructure: structureId } : {})
      .select('student feeStructure')
      .lean()
  ]);

  const existingSet = new Set(
    existingPairs.map((r) => `${r.student.toString()}::${r.feeStructure.toString()}`)
  );

  const now = new Date();
  const toInsert = [];

  for (const st of structures) {
    const isAll = String(st.class || '').trim().toLowerCase() === 'all';
    const targetClassLower = String(st.class || '').trim().toLowerCase();
    const total = Number(st.totalAmount || 0);

    for (const student of students) {
      const studentClassLower = String(student.class || '').trim().toLowerCase();
      if (!isAll && studentClassLower !== targetClassLower) continue;

      const key = `${student._id.toString()}::${st._id.toString()}`;
      if (existingSet.has(key)) continue;
      existingSet.add(key);

      toInsert.push({
        student: student._id,
        feeStructure: st._id,
        class: student.class || st.class,
        semester: st.semester || student.semester || 1,
        baseAmount: total,
        discount: 0,
        fineAmount: 0,
        totalAmount: total,
        paidAmount: 0,
        pendingAmount: total,
        dueDate: st.dueDate,
        status: new Date(st.dueDate) < now && total > 0 ? 'overdue' : total === 0 ? 'paid' : 'pending',
        payments: []
      });
    }
  }

  if (toInsert.length > 0) {
    await FeeRecord.insertMany(toInsert, { ordered: false }).catch(() => {});
  }
  return toInsert.length;
}

module.exports = {
  escapeRegex,
  buildClassRegex,
  syncFeeRecordsForStudent,
  syncMissingFeeRecords
};
