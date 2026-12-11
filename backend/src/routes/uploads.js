const express = require('express');
const { requireOrgAuth } = require('../middleware/auth');
const { uploadImage, uploadParticipantFile } = require('../middleware/upload');

const router = express.Router();

// POST /api/uploads/image (Organization authenticated)
router.post('/image', requireOrgAuth, uploadImage.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No image file provided' });
  }
  return res.status(201).json({
    url: `/uploads/${req.file.filename}`,
    originalName: req.file.originalname,
    size: req.file.size,
  });
});

// POST /api/uploads/participant-file (Public participant form file upload)
router.post('/participant-file', uploadParticipantFile.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No file provided' });
  }
  return res.status(201).json({
    url: `/uploads/${req.file.filename}`,
    originalName: req.file.originalname,
    size: req.file.size,
  });
});

module.exports = router;
