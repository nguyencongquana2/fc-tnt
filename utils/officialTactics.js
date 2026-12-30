/**
 * FC TNT - Kịch bản chiến thuật sân 7 chuẩn mẫu (Official Preset Playbooks)
 * Tọa độ x, y tính theo phần trăm kích thước mặt sân (0% - 100%)
 */

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; // Node.js
  if (root) { // Trình duyệt
    root.OFFICIAL_TACTICS = api;
  }
})(typeof window !== 'undefined' ? window : null, function () {
  return [
    {
      id: 'preset_corner_1',
      title: 'Phạt góc: cắt cột gần, tuyến hai chờ sút xa',
      category: 'corner',
      description: '#10 treo bóng xoáy vào cột gần. #9 kéo hậu vệ về cột xa, #8 băng cắt dứt điểm một chạm. #4 dâng lên đón bóng bật ra để sút xa.',
      formationHome: '3-1-2',
      formationAway: '3-2-1',
      isPreset: true,
      author: {
        id: 'system',
        name: 'Bài mẫu',
        role: 'admin',
        avatar: 'assets/images/logo.svg'
      },
      pieces: [
        // Đội nhà (Xanh Neon)
        { id: 'home_gk', team: 'home', number: 1, name: 'Thủ môn', role: 'GK', x: 5, y: 50 },
        { id: 'home_df_c', team: 'home', number: 4, name: 'HV thòng', role: 'DF', x: 42, y: 50 },
        { id: 'home_df_l', team: 'home', number: 3, name: 'HV trái', role: 'DF', x: 30, y: 22 },
        { id: 'home_df_r', team: 'home', number: 5, name: 'HV phải', role: 'DF', x: 30, y: 78 },
        { id: 'home_mf', team: 'home', number: 8, name: 'Tiền vệ', role: 'MF', x: 74, y: 44 },
        { id: 'home_fw_1', team: 'home', number: 9, name: 'TĐ 1', role: 'FW', x: 86, y: 46 },
        { id: 'home_fw_2', team: 'home', number: 10, name: 'TĐ 2 (Đá góc)', role: 'FW', x: 97, y: 8 },
        // Đội bạn (Đỏ Cam)
        { id: 'away_gk', team: 'away', number: 'GK', name: 'GK Đối thủ', role: 'GK', x: 94, y: 50 },
        { id: 'away_df_1', team: 'away', number: 2, name: 'HV Bạn 1', role: 'DF', x: 88, y: 38 },
        { id: 'away_df_2', team: 'away', number: 3, name: 'HV Bạn 2', role: 'DF', x: 87, y: 56 },
        { id: 'away_df_3', team: 'away', number: 4, name: 'HV Bạn 3', role: 'DF', x: 78, y: 42 },
        { id: 'away_mf_1', team: 'away', number: 6, name: 'TV Bạn 1', role: 'MF', x: 68, y: 48 },
        { id: 'away_mf_2', team: 'away', number: 7, name: 'TV Bạn 2', role: 'MF', x: 62, y: 30 },
        { id: 'away_fw', team: 'away', number: 9, name: 'TĐ Cắm Bạn', role: 'FW', x: 50, y: 50 },
        // Bóng thi đấu
        { id: 'ball', team: 'ball', number: '⚽', name: 'Bóng', role: 'ball', x: 96, y: 10 }
      ],
      drawings: [
        // Đường chuyền bóng từ chấm phạt góc vào cột gần
        { id: 'd_1', type: 'pass_arrow', color: '#f59e0b', width: 3, points: [{ x: 96, y: 10 }, { x: 86, y: 38 }] },
        // Tiền vệ băng cắt cột gần
        { id: 'd_2', type: 'arrow', color: '#10b981', width: 4, points: [{ x: 74, y: 44 }, { x: 85, y: 38 }] },
        // Tiền đạo kéo dạt cột xa hút 2 hậu vệ
        { id: 'd_3', type: 'arrow', color: '#06b6d4', width: 3, points: [{ x: 86, y: 46 }, { x: 90, y: 62 }] },
        // Thòng dâng lên đón bóng bật ra tuyến hai
        { id: 'd_4', type: 'arrow', color: '#a855f7', width: 3, points: [{ x: 42, y: 50 }, { x: 65, y: 50 }] }
      ],
      comments: [],
      likes: []
    },
    {
      id: 'preset_escape_pressing_2',
      title: 'Thoát pressing: thủ môn phát ngắn, mở sang cánh phải',
      category: 'pressing_escape',
      description: 'Khi đối thủ dâng cao kèm người, thủ môn chuyền sệt cho #4. #4 chờ tiền đạo bạn áp sát rồi mở bóng sang cho #5 chạy dọc biên phải.',
      formationHome: '3-1-2',
      formationAway: '3-2-1',
      isPreset: true,
      author: {
        id: 'system',
        name: 'Bài mẫu',
        role: 'admin',
        avatar: 'assets/images/logo.svg'
      },
      pieces: [
        { id: 'home_gk', team: 'home', number: 1, name: 'Thủ môn', role: 'GK', x: 6, y: 50 },
        { id: 'home_df_c', team: 'home', number: 4, name: 'HV thòng', role: 'DF', x: 18, y: 42 },
        { id: 'home_df_l', team: 'home', number: 3, name: 'HV trái', role: 'DF', x: 24, y: 15 },
        { id: 'home_df_r', team: 'home', number: 5, name: 'HV phải', role: 'DF', x: 24, y: 85 },
        { id: 'home_mf', team: 'home', number: 8, name: 'Tiền vệ', role: 'MF', x: 38, y: 52 },
        { id: 'home_fw_1', team: 'home', number: 9, name: 'TĐ 1', role: 'FW', x: 62, y: 32 },
        { id: 'home_fw_2', team: 'home', number: 10, name: 'TĐ 2', role: 'FW', x: 62, y: 68 },
        // Away
        { id: 'away_gk', team: 'away', number: 'GK', name: 'GK Đối thủ', role: 'GK', x: 92, y: 50 },
        { id: 'away_df_1', team: 'away', number: 2, name: 'HV Bạn 1', role: 'DF', x: 75, y: 30 },
        { id: 'away_df_2', team: 'away', number: 3, name: 'HV Bạn 2', role: 'DF', x: 75, y: 70 },
        { id: 'away_df_3', team: 'away', number: 4, name: 'HV Bạn 3', role: 'DF', x: 68, y: 50 },
        { id: 'away_mf_1', team: 'away', number: 6, name: 'TV Bạn 1', role: 'MF', x: 44, y: 38 },
        { id: 'away_mf_2', team: 'away', number: 7, name: 'TV Bạn 2', role: 'MF', x: 44, y: 64 },
        { id: 'away_fw', team: 'away', number: 9, name: 'TĐ Bạn (Pressing)', role: 'FW', x: 26, y: 46 },
        { id: 'ball', team: 'ball', number: '⚽', name: 'Bóng', role: 'ball', x: 8, y: 50 }
      ],
      drawings: [
        { id: 'd_p1', type: 'pass_arrow', color: '#f59e0b', width: 3, points: [{ x: 8, y: 50 }, { x: 18, y: 42 }] },
        { id: 'd_p2', type: 'pass_arrow', color: '#f59e0b', width: 3, points: [{ x: 18, y: 42 }, { x: 24, y: 85 }] },
        { id: 'd_p3', type: 'arrow', color: '#10b981', width: 4, points: [{ x: 24, y: 85 }, { x: 55, y: 88 }] },
        { id: 'd_p4', type: 'arrow', color: '#06b6d4', width: 3, points: [{ x: 62, y: 68 }, { x: 82, y: 58 }] }
      ],
      comments: [],
      likes: []
    },
    {
      id: 'preset_throwin_3',
      title: 'Ném biên: tiền đạo kéo người, trả bóng cho tuyến hai',
      category: 'throw_in',
      description: 'Ném biên ở 1/3 sân đối phương. #9 chạy xuống đáy biên kéo trung vệ đi theo, #3 ném lại cho #8 xoay người sút góc xa.',
      formationHome: '3-1-2',
      formationAway: '3-2-1',
      isPreset: true,
      author: {
        id: 'system',
        name: 'Bài mẫu',
        role: 'admin',
        avatar: 'assets/images/logo.svg'
      },
      pieces: [
        { id: 'home_gk', team: 'home', number: 1, name: 'Thủ môn', role: 'GK', x: 5, y: 50 },
        { id: 'home_df_c', team: 'home', number: 4, name: 'HV thòng', role: 'DF', x: 45, y: 50 },
        { id: 'home_df_l', team: 'home', number: 3, name: 'HV trái (Ném biên)', role: 'DF', x: 68, y: 2 },
        { id: 'home_df_r', team: 'home', number: 5, name: 'HV phải', role: 'DF', x: 40, y: 78 },
        { id: 'home_mf', team: 'home', number: 8, name: 'Tiền vệ', role: 'MF', x: 62, y: 35 },
        { id: 'home_fw_1', team: 'home', number: 9, name: 'TĐ 1', role: 'FW', x: 78, y: 24 },
        { id: 'home_fw_2', team: 'home', number: 10, name: 'TĐ 2', role: 'FW', x: 82, y: 62 },
        // Away
        { id: 'away_gk', team: 'away', number: 'GK', name: 'GK Đối thủ', role: 'GK', x: 93, y: 50 },
        { id: 'away_df_1', team: 'away', number: 2, name: 'HV Bạn 1', role: 'DF', x: 80, y: 32 },
        { id: 'away_df_2', team: 'away', number: 3, name: 'HV Bạn 2', role: 'DF', x: 84, y: 50 },
        { id: 'away_df_3', team: 'away', number: 4, name: 'HV Bạn 3', role: 'DF', x: 74, y: 64 },
        { id: 'away_mf_1', team: 'away', number: 6, name: 'TV Bạn 1', role: 'MF', x: 64, y: 48 },
        { id: 'away_mf_2', team: 'away', number: 7, name: 'TV Bạn 2', role: 'MF', x: 55, y: 25 },
        { id: 'away_fw', team: 'away', number: 9, name: 'TĐ Bạn', role: 'FW', x: 50, y: 50 },
        { id: 'ball', team: 'ball', number: '⚽', name: 'Bóng', role: 'ball', x: 68, y: 4 }
      ],
      drawings: [
        { id: 'd_t1', type: 'arrow', color: '#ef4444', width: 3, points: [{ x: 78, y: 24 }, { x: 90, y: 15 }] },
        { id: 'd_t2', type: 'pass_arrow', color: '#f59e0b', width: 3, points: [{ x: 68, y: 4 }, { x: 65, y: 34 }] },
        { id: 'd_t3', type: 'arrow', color: '#10b981', width: 4, points: [{ x: 65, y: 34 }, { x: 76, y: 45 }] }
      ],
      comments: [],
      likes: []
    },
    {
      id: 'preset_freekick_4',
      title: 'Đá phạt: giả sút, gạt sang phải cho người sút xa',
      category: 'freekick',
      description: 'Đá phạt chếch trung lộ, cách khung thành khoảng 17m. #9 chạy qua bóng giả sút để kéo hàng rào, người thứ hai gạt bóng sang phải khoảng 1m cho #8 băng lên sút góc xa.',
      formationHome: '3-1-2',
      formationAway: '3-2-1',
      isPreset: true,
      author: {
        id: 'system',
        name: 'Bài mẫu',
        role: 'admin',
        avatar: 'assets/images/logo.svg'
      },
      pieces: [
        { id: 'home_gk', team: 'home', number: 1, name: 'Thủ môn', role: 'GK', x: 5, y: 50 },
        { id: 'home_df_c', team: 'home', number: 4, name: 'HV thòng', role: 'DF', x: 32, y: 50 },
        { id: 'home_df_l', team: 'home', number: 3, name: 'HV trái', role: 'DF', x: 40, y: 18 },
        { id: 'home_df_r', team: 'home', number: 5, name: 'HV phải', role: 'DF', x: 40, y: 82 },
        { id: 'home_mf', team: 'home', number: 8, name: 'Tiền vệ (Sút xa)', role: 'MF', x: 64, y: 64 },
        { id: 'home_fw_1', team: 'home', number: 9, name: 'TĐ 1 (Giả sút)', role: 'FW', x: 70, y: 44 },
        { id: 'home_fw_2', team: 'home', number: 10, name: 'TĐ 2 (Chặn rào)', role: 'FW', x: 84, y: 38 },
        // Away
        { id: 'away_gk', team: 'away', number: 'GK', name: 'GK Đối thủ', role: 'GK', x: 94, y: 50 },
        { id: 'away_df_1', team: 'away', number: 2, name: 'Rào 1', role: 'DF', x: 82, y: 46 },
        { id: 'away_df_2', team: 'away', number: 3, name: 'Rào 2', role: 'DF', x: 82, y: 53 },
        { id: 'away_df_3', team: 'away', number: 4, name: 'Rào 3', role: 'DF', x: 82, y: 60 },
        { id: 'away_mf_1', team: 'away', number: 6, name: 'TV Bọc Lót', role: 'MF', x: 86, y: 68 },
        { id: 'away_mf_2', team: 'away', number: 7, name: 'TV Cánh', role: 'MF', x: 65, y: 25 },
        { id: 'away_fw', team: 'away', number: 9, name: 'TĐ Bạn', role: 'FW', x: 48, y: 50 },
        { id: 'ball', team: 'ball', number: '⚽', name: 'Bóng', role: 'ball', x: 73, y: 50 }
      ],
      drawings: [
        { id: 'd_f1', type: 'arrow', color: '#ef4444', width: 3, points: [{ x: 70, y: 44 }, { x: 78, y: 40 }] },
        { id: 'd_f2', type: 'pass', color: '#f59e0b', width: 3, points: [{ x: 73, y: 50 }, { x: 73, y: 62 }] },
        { id: 'd_f3', type: 'arrow', color: '#10b981', width: 4, points: [{ x: 64, y: 64 }, { x: 73, y: 62 }] },
        { id: 'd_f4', type: 'arrow', color: '#38bdf8', width: 4, points: [{ x: 73, y: 62 }, { x: 95, y: 45 }] },
        { id: 'd_f5', type: 'zone', color: '#f59e0b', width: 2, points: [{ x: 80, y: 42 }, { x: 85, y: 64 }] },
        { id: 'd_f6', type: 'text', color: '#ffffff', width: 2, points: [{ x: 74, y: 36 }], text: 'Giả sút nhử hàng rào' }
      ],
      comments: [],
      likes: []
    },
    {
      id: 'preset_counter_5',
      title: 'Phản công 3 đánh 2: chọc khe cánh trái, căng ngang',
      category: 'attack',
      description: 'Khi cướp được bóng ở giữa sân, #8 dẫn bóng thẳng trung lộ để hút trung vệ rồi chọc khe cho #9 bên cánh trái. #9 căng ngang cho #10 đệm bóng.',
      formationHome: '3-1-2',
      formationAway: '3-2-1',
      isPreset: true,
      author: {
        id: 'system',
        name: 'Bài mẫu',
        role: 'admin',
        avatar: 'assets/images/logo.svg'
      },
      pieces: [
        { id: 'home_gk', team: 'home', number: 1, name: 'Thủ môn', role: 'GK', x: 6, y: 50 },
        { id: 'home_df_c', team: 'home', number: 4, name: 'HV thòng', role: 'DF', x: 28, y: 50 },
        { id: 'home_df_l', team: 'home', number: 3, name: 'HV trái', role: 'DF', x: 38, y: 20 },
        { id: 'home_df_r', team: 'home', number: 5, name: 'HV phải', role: 'DF', x: 38, y: 80 },
        { id: 'home_mf', team: 'home', number: 8, name: 'Tiền vệ (Kéo bóng)', role: 'MF', x: 55, y: 48 },
        { id: 'home_fw_1', team: 'home', number: 9, name: 'TĐ 1 (Bứt tốc)', role: 'FW', x: 62, y: 22 },
        { id: 'home_fw_2', team: 'home', number: 10, name: 'TĐ 2 (Cắt mặt)', role: 'FW', x: 62, y: 72 },
        // Away
        { id: 'away_gk', team: 'away', number: 'GK', name: 'GK Đối thủ', role: 'GK', x: 94, y: 50 },
        { id: 'away_df_1', team: 'away', number: 2, name: 'Trung vệ Bạn', role: 'DF', x: 74, y: 42 },
        { id: 'away_df_2', team: 'away', number: 3, name: 'Hậu vệ Thòng Bạn', role: 'DF', x: 76, y: 58 },
        { id: 'away_df_3', team: 'away', number: 4, name: 'HV Mất đà', role: 'DF', x: 52, y: 82 },
        { id: 'away_mf_1', team: 'away', number: 6, name: 'TV Đuối sức', role: 'MF', x: 48, y: 35 },
        { id: 'away_mf_2', team: 'away', number: 7, name: 'TV Không về kịp', role: 'MF', x: 42, y: 55 },
        { id: 'away_fw', team: 'away', number: 9, name: 'TĐ Bạn', role: 'FW', x: 22, y: 46 },
        { id: 'ball', team: 'ball', number: '⚽', name: 'Bóng', role: 'ball', x: 57, y: 48 }
      ],
      drawings: [
        { id: 'd_c1', type: 'arrow', color: '#10b981', width: 4, points: [{ x: 55, y: 48 }, { x: 67, y: 48 }] },
        { id: 'd_c2', type: 'pass', color: '#f59e0b', width: 3, points: [{ x: 67, y: 48 }, { x: 80, y: 22 }] },
        { id: 'd_c3', type: 'arrow', color: '#38bdf8', width: 4, points: [{ x: 62, y: 22 }, { x: 82, y: 22 }] },
        { id: 'd_c4', type: 'pass', color: '#f59e0b', width: 3, points: [{ x: 82, y: 22 }, { x: 88, y: 52 }] },
        { id: 'd_c5', type: 'arrow', color: '#ef4444', width: 4, points: [{ x: 62, y: 72 }, { x: 88, y: 52 }] },
        { id: 'd_c6', type: 'zone', color: '#38bdf8', width: 2, points: [{ x: 78, y: 16 }, { x: 88, y: 32 }] },
        { id: 'd_c7', type: 'text', color: '#ffffff', width: 2, points: [{ x: 80, y: 14 }], text: 'Khoảng trống xẻ nách' }
      ],
      comments: [],
      likes: []
    },
    {
      id: 'preset_defense_6',
      title: 'Phòng ngự 3-2-1: ép ra biên, hai người đoạt bóng',
      category: 'defense',
      description: 'Co cụm giữ trung lộ trước vòng cấm, để đối phương chuyền ra biên. Khi cầu thủ cánh của họ chạm bóng, #3 và #8 cùng áp sát, 2 kèm 1 để đoạt bóng.',
      formationHome: '3-2-1',
      formationAway: '2-3-1',
      isPreset: true,
      author: {
        id: 'system',
        name: 'Bài mẫu',
        role: 'admin',
        avatar: 'assets/images/logo.svg'
      },
      pieces: [
        { id: 'home_gk', team: 'home', number: 1, name: 'Thủ môn', role: 'GK', x: 6, y: 50 },
        { id: 'home_df_c', team: 'home', number: 4, name: 'HV thòng', role: 'DF', x: 18, y: 50 },
        { id: 'home_df_l', team: 'home', number: 3, name: 'HV trái (Ép biên)', role: 'DF', x: 26, y: 22 },
        { id: 'home_df_r', team: 'home', number: 5, name: 'HV phải', role: 'DF', x: 24, y: 76 },
        { id: 'home_mf', team: 'home', number: 8, name: 'Tiền vệ (Hỗ trợ 2v1)', role: 'MF', x: 35, y: 35 },
        { id: 'home_fw_1', team: 'home', number: 9, name: 'TV Thủ', role: 'MF', x: 34, y: 65 },
        { id: 'home_fw_2', team: 'home', number: 10, name: 'TĐ Cắm (Đón phản công)', role: 'FW', x: 55, y: 50 },
        // Away
        { id: 'away_gk', team: 'away', number: 'GK', name: 'GK Đối thủ', role: 'GK', x: 92, y: 50 },
        { id: 'away_df_1', team: 'away', number: 2, name: 'HV Bạn 1', role: 'DF', x: 72, y: 35 },
        { id: 'away_df_2', team: 'away', number: 3, name: 'HV Bạn 2', role: 'DF', x: 72, y: 65 },
        { id: 'away_mf_1', team: 'away', number: 6, name: 'TV Bạn 1', role: 'MF', x: 52, y: 50 },
        { id: 'away_mf_2', team: 'away', number: 7, name: 'Tiền đạo Cánh Bạn (Bị bẫy)', role: 'FW', x: 38, y: 15 },
        { id: 'away_mf_3', team: 'away', number: 8, name: 'Cánh Phải Bạn', role: 'FW', x: 42, y: 82 },
        { id: 'away_fw', team: 'away', number: 9, name: 'TĐ Cắm Bạn', role: 'FW', x: 24, y: 48 },
        { id: 'ball', team: 'ball', number: '⚽', name: 'Bóng', role: 'ball', x: 39, y: 17 }
      ],
      drawings: [
        { id: 'd_d1', type: 'arrow', color: '#10b981', width: 4, points: [{ x: 26, y: 22 }, { x: 35, y: 18 }] },
        { id: 'd_d2', type: 'arrow', color: '#10b981', width: 4, points: [{ x: 35, y: 35 }, { x: 37, y: 22 }] },
        { id: 'd_d3', type: 'zone', color: '#ef4444', width: 2, points: [{ x: 28, y: 10 }, { x: 44, y: 28 }] },
        { id: 'd_d4', type: 'text', color: '#ffffff', width: 2, points: [{ x: 30, y: 8 }], text: 'Khu vực bẫy 2 kèm 1 đoạt bóng' },
        { id: 'd_d5', type: 'arrow', color: '#38bdf8', width: 3, points: [{ x: 18, y: 50 }, { x: 20, y: 42 }] }
      ],
      comments: [],
      likes: []
    }
  ];
});
