/**
 * FC TNT - Bộ chấm điểm trận đấu (SSOT)
 * Máy chủ dùng khi không có Gemini; trình duyệt dùng khi mất kết nối tới máy chủ. Cùng một trận thì hai nơi ra cùng kết quả.
 * - Tách lời kể theo từng cầu thủ, cộng sự kiện ghi trực tiếp ngoài sân
 * - Bàn thắng và kiến tạo đã lưu trong trận luôn được giữ, dù chấm bằng Gemini hay bằng luật
 */

(function (root, factory) {
  // Xét trình duyệt trước: bản build của Vite cũng có sẵn "module"
  if (root) root.TNTMatchRating = factory(root);
  else module.exports = factory(require('./playerAliases.js'));
})(typeof window !== 'undefined' ? window : null, function (aliases) {
  'use strict';

  const { getPlayerAliases } = aliases;

  /** Dòng ngăn giữa diễn biến tự sinh từ sự kiện Live và phần người dùng viết thêm. */
  const EXTRA_COMMENT_MARKER = 'NHẬN XÉT THÊM:';

  const isGoal = event => event.type === 'GOAL' || event.type === 'WONDERGOAL';

  /** Đếm bàn thắng, kiến tạo của từng cầu thủ từ sự kiện Live. */
  function countEventStats(events) {
    const stats = {};
    const of = id => (stats[id] = stats[id] || { goals: 0, assists: 0 });
    (Array.isArray(events) ? events : []).forEach(event => {
      if (event.playerId && isGoal(event)) of(event.playerId).goals += 1;
      if (event.playerId && event.type === 'ASSIST') of(event.playerId).assists += 1;
      if (event.assistPlayerId) of(event.assistPlayerId).assists += 1;
    });
    return stats;
  }

  /**
   * Số liệu cuối cùng của một cầu thủ.
   * Có sự kiện Live (eventStats khác null): lấy đúng số trong trận (đã đếm từ sự kiện, quản trị viên có thể đã sửa tay).
   * Không có: lời kể được bổ sung thêm bàn, kiến tạo nhưng không làm mất số đã lưu.
   */
  function reconcileStats(player, suggested, eventStats) {
    const saved = player.currentStats || {};
    const count = value => Math.max(0, Math.trunc(Number(value) || 0));
    const atLeastSaved = key => Math.max(count(saved[key]), count(suggested[key]));
    const settled = key => (eventStats
      ? count(player.currentStats ? saved[key] : eventStats[player.id]?.[key])
      : atLeastSaved(key));
    return {
      goals: settled('goals'),
      assists: settled('assists'),
      yellowCards: atLeastSaved('yellowCards'),
      redCards: atLeastSaved('redCards')
    };
  }

  /** Người điểm cao nhất trong bảng vừa chấm. Danh hiệu MOTM của trận đã lưu xét ở motmPlayerIds (utils/playerStats.js). */
  function bestRatedPlayerId(ratings) {
    let best = null;
    ratings.forEach(r => { if (!best || Number(r.rating) > Number(best.rating)) best = r; });
    return best ? best.playerId : null;
  }

  /** Bỏ phần nhật ký tự sinh: sự kiện đã được tính trực tiếp, đọc lại sẽ cộng điểm hai lần hoặc gán nhầm người. */
  function withoutEventLog(narration) {
    const text = narration || '';
    const marker = text.indexOf(EXTRA_COMMENT_MARKER);
    if (marker !== -1) return text.slice(marker + EXTRA_COMMENT_MARKER.length);
    return text.split('\n').filter(line => !/^\s*- Phút \d+': \[/.test(line)).join('\n');
  }

  /**
   * Chấm điểm cầu thủ bằng bộ luật: dò tên và từ khóa trong lời kể, cộng sự kiện đã ghi
   * @param {Object} params
   * @param {Object} params.matchInfo
   * @param {Array} params.playerList - kèm currentStats (số liệu đang lưu trong trận)
   * @param {string} params.matchNarration
   * @param {Array} params.liveEvents
   * @returns {Object} { matchHeadline, matchSummary, motmPlayerId, ratings, source }
   */
  function analyzeMatchWithNLP({ matchInfo, playerList, matchNarration, liveEvents }) {
    const hasLiveEvents = Array.isArray(liveEvents) && liveEvents.length > 0;
    const textLower = (hasLiveEvents ? withoutEventLog(matchNarration) : (matchNarration || '')).trim().toLowerCase();

    const homeScore = Number(matchInfo?.homeScore ?? 0);
    const awayScore = Number(matchInfo?.awayScore ?? 0);
    const isWin = matchInfo?.result === 'WIN' || (homeScore > awayScore);
    const isLoss = matchInfo?.result === 'LOSS' || (homeScore < awayScore);
    const isDraw = !isWin && !isLoss;
    const isHeavyLoss = isLoss && ((awayScore - homeScore >= 2) || awayScore >= 4);

    // Thang điểm nền tảng theo kết quả trận (tránh cào bằng 7.0)
    const baseStarterRating = isWin ? 7.0 : isDraw ? 6.6 : (isHeavyLoss ? 6.0 : 6.3);
    const baseSubRating = isWin ? 6.6 : isDraw ? 6.3 : (isHeavyLoss ? 5.7 : 6.0);

    // Bước 1: Quét và lập bản đồ vị trí tên các cầu thủ trong bài mô tả
    const playerMentions = [];
    playerList.forEach(p => {
      const aliases = getPlayerAliases(p);
      aliases.forEach(alias => {
        let startIndex = 0;
        while ((startIndex = textLower.indexOf(alias, startIndex)) !== -1) {
          const prevChar = startIndex > 0 ? textLower[startIndex - 1] : ' ';
          const nextChar = startIndex + alias.length < textLower.length ? textLower[startIndex + alias.length] : ' ';
          const isWordBoundary = /[\s,.;!?:()\n\r\t[\]'"]/.test(prevChar) && /[\s,.;!?:()\n\r\t[\]'"]/.test(nextChar);

          if (isWordBoundary || startIndex === 0 || startIndex + alias.length === textLower.length) {
            playerMentions.push({
              playerId: p.id,
              playerName: p.name,
              alias,
              index: startIndex,
              endIndex: startIndex + alias.length
            });
          }
          startIndex += alias.length;
        }
      });
    });

    playerMentions.sort((a, b) => a.index - b.index);

    // Loại bỏ các mention trùng lặp
    const cleanMentions = [];
    playerMentions.forEach(m => {
      if (!cleanMentions.some(existing =>
        (m.index >= existing.index && m.index < existing.endIndex) ||
        (m.playerId === existing.playerId && Math.abs(m.index - existing.index) < 10)
      )) {
        cleanMentions.push(m);
      }
    });

    // Tách ngữ cảnh độc lập cho từng cầu thủ
    const playerContextMap = {};
    for (let i = 0; i < cleanMentions.length; i++) {
      const cur = cleanMentions[i];
      const nextMention = cleanMentions[i + 1];
      const chunkStart = cur.endIndex;
      const chunkEnd = nextMention ? nextMention.index : textLower.length;
      let chunk = textLower.substring(chunkStart, chunkEnd);

      const between = nextMention ? textLower.substring(cur.endIndex, nextMention.index).trim() : '';
      let inheritedChunk = '';
      if (nextMention && (between === 'và' || between === 'cùng' || between === 'với' || between === 'và cả' || between === ',')) {
        const nextNext = cleanMentions[i + 2];
        const afterNextEnd = nextNext ? nextNext.index : textLower.length;
        inheritedChunk = textLower.substring(nextMention.endIndex, afterNextEnd);
      }

      if (!playerContextMap[cur.playerId]) {
        playerContextMap[cur.playerId] = [];
      }
      playerContextMap[cur.playerId].push(chunk);
      if (inheritedChunk) {
        playerContextMap[cur.playerId].push(inheritedChunk);
      }
    }

    // Thu thập sự kiện trực tiếp từ Live Companion (nếu có)
    const playerEventsMap = {};
    if (hasLiveEvents) {
      liveEvents.forEach(evt => {
        if (evt.playerId) {
          if (!playerEventsMap[evt.playerId]) playerEventsMap[evt.playerId] = [];
          playerEventsMap[evt.playerId].push(evt);
        }
        if (evt.assistPlayerId) {
          if (!playerEventsMap[evt.assistPlayerId]) playerEventsMap[evt.assistPlayerId] = [];
          playerEventsMap[evt.assistPlayerId].push({
            type: 'ASSIST',
            typeLabel: 'Kiến Tạo',
            minute: evt.minute,
            note: `Kiến tạo cho ${evt.playerName || 'đồng đội'}`
          });
        }
      });
    }

    const eventStats = hasLiveEvents ? countEventStats(liveEvents) : null;

    const ratings = playerList.map(p => {
      const isStarter = p.isStarter !== false;
      const pos = (p.position || '').toUpperCase();
      const isGK = pos === 'GK' || pos.includes('THỦ MÔN');
      const isDF = pos === 'DF' || pos === 'CB' || pos === 'LB' || pos === 'RB' || pos.includes('HẬU VỆ');
      const isFW = pos === 'FW' || pos === 'CF' || pos === 'ST' || pos.includes('TIỀN ĐẠO');

      let score = isStarter ? baseStarterRating : baseSubRating;
      let goals = 0;
      let assists = 0;
      let yellowCards = 0;
      let redCards = 0;
      const noteItems = [];
      let roleTag = '';

      // 1. Áp dụng sự kiện trực tiếp trên sân
      const directEvents = playerEventsMap[p.id] || [];
      if (directEvents.length > 0) {
        directEvents.forEach(evt => {
          if (evt.type === 'WONDERGOAL') {
            goals += 1;
            score += 1.8;
            noteItems.push(evt.note || 'Ghi siêu phẩm');
            if (!roleTag) roleTag = 'Siêu Phẩm';
          } else if (evt.type === 'GOAL') {
            goals += 1;
            score += 1.3;
            noteItems.push(evt.note || 'Ghi bàn');
            if (!roleTag) roleTag = 'Ghi Bàn';
          } else if (evt.type === 'OWN_GOAL') {
            score -= 1.8;
            noteItems.push(evt.note || 'Phản lưới nhà');
            if (!roleTag) roleTag = 'Phản Lưới Nhà';
          } else if (evt.type === 'ASSIST') {
            assists += 1;
            score += 1.0;
            noteItems.push(evt.note || 'Kiến tạo');
            if (!roleTag) roleTag = 'Kiến Tạo';
          } else if (evt.type === 'SAVE') {
            score += 1.4;
            noteItems.push(evt.note || 'Cứu thua');
            if (!roleTag) roleTag = 'Cứu Thua';
          } else if (evt.type === 'GK_BLUNDER') {
            score -= 1.8;
            noteItems.push(evt.note || 'Bắt bóng lỗi');
            if (!roleTag) roleTag = 'Bắt Bóng Lỗi';
          } else if (evt.type === 'KEYPASS') {
            score += 0.8;
            noteItems.push(evt.note || 'Chọc khe');
            if (!roleTag) roleTag = 'Chọc Khe';
          } else if (evt.type === 'PRESSING_ESCAPE') {
            score += 0.7;
            noteItems.push(evt.note || 'Thoát pressing');
            if (!roleTag) roleTag = 'Thoát Pressing';
          } else if (evt.type === 'INTERCEPT') {
            score += 0.8;
            noteItems.push(evt.note || 'Đánh chặn');
            if (!roleTag) roleTag = 'Đánh Chặn';
          } else if (evt.type === 'LONG_SHOT') {
            score += 0.5;
            noteItems.push(evt.note || 'Sút xa');
            if (!roleTag) roleTag = 'Sút Xa';
          } else if (evt.type === 'DEFENSE') {
            score += 1.0;
            noteItems.push(evt.note || 'Bọc lót, cắt bóng');
            if (!roleTag) roleTag = 'Phòng Ngự';
          } else if (evt.type === 'TACKLE') {
            score += 0.8;
            noteItems.push(evt.note || 'Tranh chấp, xoạc bóng');
            if (!roleTag) roleTag = 'Tranh Chấp';
          } else if (evt.type === 'TACTICAL_FOUL') {
            score += 0.2;
            noteItems.push(evt.note || 'Phạm lỗi chiến thuật');
            if (!roleTag) roleTag = 'Phạm Lỗi Chiến Thuật';
          } else if (evt.type === 'WON_FOUL') {
            score += 0.4;
            noteItems.push(evt.note || 'Kiếm được đá phạt');
            if (!roleTag) roleTag = 'Kiếm Đá Phạt';
          } else if (evt.type === 'TURNOVER') {
            score -= isDF ? 1.0 : 0.8;
            noteItems.push(evt.note || 'Để mất bóng nguy hiểm');
            if (!roleTag) roleTag = 'Mất Bóng';
          } else if (evt.type === 'WOODWORK') {
            score += 0.4;
            noteItems.push(evt.note || 'Sút trúng xà/cột');
            if (!roleTag) roleTag = 'Trúng Xà/Cột';
          } else if (evt.type === 'MISS') {
            score -= 0.9;
            noteItems.push(evt.note || 'Bỏ lỡ cơ hội');
            if (!roleTag) roleTag = 'Bỏ Lỡ';
          } else if (evt.type === 'FUNNY') {
            score -= 0.3;
            noteItems.push(evt.note || 'Có pha tấu hài');
            if (!roleTag) roleTag = 'Tấu Hài';
          } else if (evt.note) {
            noteItems.push(evt.note);
          }
        });
      }

      // 2. Phân tích ngữ cảnh trong văn bản mô tả
      const contextChunks = playerContextMap[p.id];
      const isMentioned = !!contextChunks && contextChunks.length > 0;
      const playerCtx = isMentioned ? contextChunks.join(' ') : '';

      if (isMentioned) {
        // Khi đã có sự kiện sân cỏ trực tiếp (liveEvents), số bàn thắng và kiến tạo đã được chốt chuẩn xác từ thực tế
        if (!hasLiveEvents && goals === 0) {
          if (playerCtx.includes('poker') || playerCtx.includes('4 bàn')) {
            goals = 4;
            score += 2.6;
            noteItems.push('Ghi 4 bàn');
            roleTag = 'Poker';
          } else if (playerCtx.includes('hattrick') || playerCtx.includes('3 bàn')) {
            goals = 3;
            score += 2.1;
            noteItems.push('Ghi hat-trick');
            roleTag = 'Hat-trick';
          } else if (playerCtx.includes('cú đúp') || playerCtx.includes('2 bàn')) {
            goals = 2;
            score += 1.6;
            noteItems.push('Ghi 2 bàn');
            roleTag = 'Cú Đúp';
          } else if (playerCtx.includes('siêu phẩm') || playerCtx.includes('solo')) {
            goals = 1;
            score += 1.8;
            noteItems.push('Ghi siêu phẩm');
            if (!roleTag) roleTag = 'Siêu Phẩm';
          } else if (playerCtx.includes('ghi được 1 bàn') || playerCtx.includes('ghi 1 bàn') || playerCtx.includes('sút tung lưới') || playerCtx.includes('lập công') || playerCtx.includes('ghi bàn') || playerCtx.includes('nã đại bác') || playerCtx.includes('mở tỉ số') || playerCtx.includes('ấn định')) {
            goals = 1;
            score += 1.3;
            noteItems.push('Ghi 1 bàn');
            if (!roleTag) roleTag = 'Ghi Bàn';
          }
        }

        if (!hasLiveEvents && assists === 0) {
          const hasNoAssist = /không\s*(có\s*)?kiến\s*tạo|ko\s*(có\s*)?kiến\s*tạo|không\s*ai\s*kiến\s*tạo|chưa\s*(có\s*)?kiến\s*tạo|không\s*cần\s*kiến\s*tạo|tự\s*(?:mình\s*)?(?:ghi\s*bàn|lập\s*công|solo)|solo\s*(?:ghi\s*bàn|lập\s*công)/i.test(playerCtx);
          const isPassiveAssist = /(?:nhận|từ|sau|hưởng)\s*(?:đường|pha)?\s*kiến\s*tạo/i.test(playerCtx);

          if (!hasNoAssist && !isPassiveAssist) {
            if (playerCtx.includes('2 kiến tạo') || playerCtx.includes('cú đúp kiến tạo')) {
              assists = 2;
              score += 1.5;
              noteItems.push('2 kiến tạo');
              if (!roleTag) roleTag = 'Kiến Tạo';
            } else if (
              playerCtx.includes('1 kiến tạo') ||
              /kiến\s*tạo\s*cho/i.test(playerCtx) ||
              /dọn\s*cỗ\s*cho/i.test(playerCtx) ||
              /chọc\s*khe\s*(?:cho|xé\s*gió)/i.test(playerCtx) ||
              /tạt\s*bóng\s*chuẩn/i.test(playerCtx) ||
              /chuyền\s*cho\s*[^,.;!\n]{1,30}\s*(?:ghi\s*bàn|lập\s*công|sút)/i.test(playerCtx)
            ) {
              assists = 1;
              score += 0.9;
              noteItems.push('1 kiến tạo');
              if (!roleTag) roleTag = 'Kiến Tạo';
            }
          }
        }

        if (playerCtx.includes('cực kì tốt') || playerCtx.includes('cực kỳ tốt') || playerCtx.includes('xuất sắc') || playerCtx.includes('gánh đội') || playerCtx.includes('gánh còng lưng') || playerCtx.includes('cháy hết mình')) {
          score += 1.2;
          noteItems.push('Thi đấu xuất sắc');
          if (!roleTag) roleTag = 'Xuất Sắc';
        }
        if (playerCtx.includes('đá thòng') || playerCtx.includes('bọc lót') || playerCtx.includes('cắt bóng') || playerCtx.includes('không chiến') || playerCtx.includes('khóa chặt')) {
          score += 0.9;
          noteItems.push('Phòng ngự, bọc lót');
          if (!roleTag) roleTag = 'Phòng Ngự';
        }
        if (playerCtx.includes('cản phá') || playerCtx.includes('cứu thua') || playerCtx.includes('bắt chắc tay') || playerCtx.includes('bắt dính') || playerCtx.includes('xuất thần')) {
          score += 1.1;
          noteItems.push('Cản phá, cứu thua');
          if (!roleTag) roleTag = 'Cứu Thua';
        }
        if (playerCtx.includes('phát động tấn công') || playerCtx.includes('cầm nhịp') || playerCtx.includes('chia bài') || playerCtx.includes('làm chủ tuyến giữa')) {
          score += 0.9;
          noteItems.push('Cầm nhịp, phát động tấn công');
          if (!roleTag) roleTag = 'Cầm Nhịp';
        }

        if (playerCtx.includes('triển khai bóng bằng chân yếu') || playerCtx.includes('chân yếu') || playerCtx.includes('bắt bóng lập bập') || playerCtx.includes('ói bóng')) {
          score -= 1.3;
          noteItems.push('Xử lý bóng lỗi');
          roleTag = 'Xử Lý Lỗi';
        }
        if (playerCtx.includes('bỏ lỡ') || playerCtx.includes('chân gỗ')) {
          score -= 0.9;
          noteItems.push('Bỏ lỡ cơ hội');
          if (!roleTag) roleTag = 'Bỏ Lỡ';
        }
        if (playerCtx.includes('tấu hài') || playerCtx.includes('vấp cỏ')) {
          score -= 0.3;
          noteItems.push('Có pha tấu hài');
          if (!roleTag) roleTag = 'Tấu Hài';
        }
        if (playerCtx.includes('mắc sai lầm') || playerCtx.includes('lỗi nhiều') || playerCtx.includes('bóp team')) {
          score -= 1.0;
          noteItems.push('Mắc sai lầm');
          if (!roleTag) roleTag = 'Mắc Sai Lầm';
        }
        if (playerCtx.includes('dưới sức') || playerCtx.includes('đuối sức') || playerCtx.includes('hết pin')) {
          score -= 0.8;
          noteItems.push('Đuối sức');
          if (!roleTag) roleTag = 'Đuối Sức';
        }

        if (playerCtx.includes('thẻ đỏ')) {
          redCards = 1;
          score -= 2.0;
          noteItems.push('Nhận thẻ đỏ');
          roleTag = 'Thẻ Đỏ';
        } else if (playerCtx.includes('thẻ vàng')) {
          yellowCards = 1;
          score -= 0.4;
          noteItems.push('Nhận thẻ vàng');
        }
      }

      // 3. Bàn thắng, kiến tạo, thẻ đã lưu trong trận là số liệu chốt: điểm số phải đi theo, không được xóa mất
      const final = reconcileStats(p, { goals, assists, yellowCards, redCards }, eventStats);
      score += (final.goals - goals) * 1.3 + (final.assists - assists) * 1.0
        - (final.yellowCards - yellowCards) * 0.4 - (final.redCards - redCards) * 2.0;
      if (final.goals > goals) {
        noteItems.unshift(`Ghi ${final.goals} bàn`);
        if (!roleTag) roleTag = 'Ghi Bàn';
      }
      if (final.assists > assists) {
        noteItems.push(`${final.assists} kiến tạo`);
        if (!roleTag) roleTag = 'Kiến Tạo';
      }

      const hasRecord = final.goals + final.assists + final.yellowCards + final.redCards > 0;
      if (!isMentioned && directEvents.length === 0 && !hasRecord) {
        // Không ai ghi lại gì về cầu thủ này: điểm theo kết quả trận và vị trí, không viết nhận xét thay
        if (isGK && awayScore >= 3) {
          score = Math.max(5.8, score - 0.3);
          noteItems.push(`Thủng lưới ${awayScore} bàn`);
        } else if (isFW && isHeavyLoss) {
          score = Math.max(5.5, score - 0.4);
          noteItems.push('Không ghi bàn');
        } else {
          score = isStarter ? baseStarterRating : baseSubRating;
        }
      }

      score = Math.max(4.0, Math.min(9.9, Math.round(score * 10) / 10));

      return {
        playerId: p.id,
        name: p.name,
        rating: score,
        ...final,
        tag: roleTag || (isStarter ? 'Đá Chính' : 'Dự Bị'),
        note: noteItems.join(' • ')
      };
    });

    const opponent = matchInfo?.opponent || 'Đối thủ';
    const matchHeadline = `${isWin ? 'Thắng' : isLoss ? 'Thua' : 'Hòa'} ${opponent} ${homeScore} - ${awayScore}`;

    // Tóm tắt chỉ gồm số liệu đã có, không viết thêm diễn biến
    const namesWith = key => ratings.filter(r => r[key] > 0).map(r => r[key] > 1 ? `${r.name} (${r[key]})` : r.name).join(', ');
    const scorers = namesWith('goals');
    const assisters = namesWith('assists');
    const matchSummary = [scorers && `Ghi bàn: ${scorers}.`, assisters && `Kiến tạo: ${assisters}.`].filter(Boolean).join(' ')
      || 'Chưa ghi nhận bàn thắng hay kiến tạo nào của cầu thủ trong đội.';

    return {
      matchHeadline,
      matchSummary,
      motmPlayerId: bestRatedPlayerId(ratings),
      ratings,
      source: 'Bộ luật có sẵn, không dùng AI'
    };
  }

  return { EXTRA_COMMENT_MARKER, countEventStats, reconcileStats, bestRatedPlayerId, analyzeMatchWithNLP };
});
