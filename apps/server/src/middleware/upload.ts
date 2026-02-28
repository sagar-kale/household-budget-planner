import multer, { StorageEngine } from 'multer';

const storage = multer.memoryStorage();

export const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (_req, file, cb) => {
    const allowed = ['application/pdf', 'text/csv', 'text/plain', 'application/vnd.ms-excel'];
    const isCSVByName = file.originalname.toLowerCase().endsWith('.csv');
    if (allowed.includes(file.mimetype) || isCSVByName) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF or CSV files are allowed'));
    }
  },
});
