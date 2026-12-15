const mongoose = require('mongoose');

// Mỗi máy một bản ghi cho mỗi ngày. Chỉ có mã ngẫu nhiên của máy, không lưu tên, IP hay loại điện thoại.
const visitSchema = new mongoose.Schema({
  day: { type: String, required: true }, // Ngày ở Việt Nam, YYYY-MM-DD
  deviceId: { type: String, required: true },
  count: { type: Number, default: 0 },
  lastAt: { type: Date, required: true }
});

visitSchema.index({ day: 1, deviceId: 1 }, { unique: true });

module.exports = mongoose.models.Visit || mongoose.model('Visit', visitSchema);
