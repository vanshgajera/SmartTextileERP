const { Design } = require('../models');
const { logAudit } = require('../services/auditService');

exports.listDesigns = async (req, res, next) => {
  try {
    const { search = '', category = '' } = req.query;
    const query = { tenantId: req.user.tenantId };
    if (search.trim()) {
      const rx = { $regex: search.trim(), $options: 'i' };
      query.$or = [{ designName: rx }, { designCode: rx }, { fabricType: rx }];
    }
    if (category) query.category = category;
    const designs = await Design.find(query).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: designs });
  } catch (err) {
    next(err);
  }
};

exports.createDesign = async (req, res, next) => {
  try {
    const payload = { ...req.body, tenantId: req.user.tenantId, createdBy: req.user._id };
    if (typeof payload.threadColors === 'string') {
      try { payload.threadColors = JSON.parse(payload.threadColors); } catch { payload.threadColors = []; }
    }
    if (req.file) payload.designImage = `/uploads/designs/${req.file.filename}`;
    const design = await Design.create(payload);
    await logAudit({ req, action: 'CREATE', module: 'designs', recordId: design._id, description: `Created design: ${design.designCode}` });
    res.status(201).json({ success: true, message: 'Design created successfully.', data: design });
  } catch (err) {
    next(err);
  }
};

exports.updateDesign = async (req, res, next) => {
  try {
    const payload = { ...req.body };
    if (typeof payload.threadColors === 'string') {
      try { payload.threadColors = JSON.parse(payload.threadColors); } catch { delete payload.threadColors; }
    }
    if (req.file) payload.designImage = `/uploads/designs/${req.file.filename}`;
    const design = await Design.findOneAndUpdate({ _id: req.params.id, tenantId: req.user.tenantId }, payload, { new: true, runValidators: true });
    if (!design) return res.status(404).json({ success: false, message: 'Design not found.' });
    await logAudit({ req, action: 'UPDATE', module: 'designs', recordId: design._id, description: `Updated design: ${design.designCode}` });
    res.json({ success: true, message: 'Design updated successfully.', data: design });
  } catch (err) {
    next(err);
  }
};

exports.deleteDesign = async (req, res, next) => {
  try {
    const design = await Design.findOneAndDelete({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!design) return res.status(404).json({ success: false, message: 'Design not found.' });
    await logAudit({ req, action: 'DELETE', module: 'designs', recordId: design._id, description: `Deleted design: ${design.designCode}` });
    res.json({ success: true, message: 'Design deleted successfully.' });
  } catch (err) {
    next(err);
  }
};
