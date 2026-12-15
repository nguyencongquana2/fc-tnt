/**
 * FC TNT - Biệt danh phủi của anh em, dùng để nhận ra tên trong lời kể trận đấu và câu hỏi cho Trợ lý.
 * Chỉ máy chủ nạp file này; trình duyệt nhận qua /api/data sau khi đăng nhập.
 * "position": chỉ áp dụng cho cầu thủ đá vị trí đó.
 */
module.exports = [
  { match: ['vinh'], aliases: ['duy vinh', 'vinh lê', 'vinh'] },
  { match: ['todiu', 'diu', 'diệu', 'tố'], aliases: ['tố địu', 'tố điệu', 'tố', 'địu', 'todiu'] },
  { match: ['quang', 'voi'], aliases: ['quang', 'voi'] },
  { match: ['bắc'], aliases: ['đức bắc', 'bắc'] },
  { match: ['giang'], aliases: ['trường giang', 'giang'] },
  { match: ['dũng'], aliases: ['công dũng', 'dũng'] },
  { match: ['hoàn'], aliases: ['trí hoàn', 'hoàn'] },
  { match: ['quân'], aliases: ['quân kun', 'quân', 'công quân'] },
  { match: ['tài'], aliases: ['tài thọ', 'tài', 'tấn tài', 'lê tấn tài'] },
  { match: ['hùng'], aliases: ['hùng sứt', 'hùng', 'lường hùng'] },
  { match: ['thành nam', 'nam cao'], aliases: ['thành nam', 'nam cao', 'nam'] },
  { match: ['sỹ nam', 'nam thấp'], aliases: ['sỹ nam', 'nam thấp', 'nam'] },
  { match: ['chiến'], aliases: ['đình chiến', 'chiến'] },
  { match: ['đình anh', 'anh'], aliases: ['đình anh', 'anh'] },
  { match: ['công tiến', 'tiếnn'], aliases: ['công tiến', 'tiếnn', 'tiến'] },
  { match: ['thắng', 'ct'], aliases: ['công thắng', 'thắng', 'ct'] },
  { match: ['nam'], position: 'GK', aliases: ['sỹ nam', 'nam thấp'] }
];
