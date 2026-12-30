/**
 * FC TNT - Nền sân và chữ của poster (js/poster/poster-draw.js)
 * Bốn bộ màu, mặt sân làm nền cho tỉ số, hàng logo - ngày đấu và các hàm chỉnh cỡ chữ, ngắt dòng
 */

(function (root) {
  'use strict';

  const FONT = '"Plus Jakarta Sans", sans-serif';

  // pitch: mặt sân có tỉ số. line: vạch sân. loser: số bàn của đội thua. sheet: phần thông tin bên dưới. accent: điểm của cầu thủ xuất sắc nhất.
  const THEMES = {
    green: { pitch: '#0b6b43', line: '#6da68e', loser: '#91bdaa', onPitch: '#ffffff', sheet: '#f7f8f4', ink: '#10211a', muted: '#52635b', accent: '#0b6b43', logo: 'tnt-logo' },
    gold: { pitch: '#f2a900', line: '#9c6e02', loser: '#7c5803', onPitch: '#1b1505', sheet: '#1b1609', ink: '#fdf6e4', muted: '#c5b68f', accent: '#f2a900', logo: 'tnt-logo-black' },
    red: { pitch: '#b3201c', line: '#d17977', loser: '#dd9b99', onPitch: '#ffffff', sheet: '#fbf6f3', ink: '#2a0f0d', muted: '#6f5552', accent: '#b3201c', logo: 'tnt-logo' },
    night: { pitch: '#17301f', line: '#748379', loser: '#97a29a', onPitch: '#ffffff', sheet: '#0a1410', ink: '#eef5f0', muted: '#9db0a6', accent: '#f2a900', logo: 'tnt-logo' }
  };

  const LINE = 6;            // bề dày vạch sân
  const CIRCLE_RADIUS = 118; // vòng tròn giữa sân
  const HALF_CENTER = 250;   // tâm phần sân mỗi đội, tính từ mép ngoài
  const NAME_WIDTH = 356;    // tên đội không vượt lề trái phải của poster
  const SCORE_WIDTH = 305;   // rộng hơn nữa thì tỉ số hai chữ số chạm vòng tròn

  const PosterDrawMixin = {
    themeColors() {
      return THEMES[this.theme];
    },

    setFont(ctx, weight, size) {
      ctx.font = `${weight} ${size}px ${FONT}`;
    },

    /** Tải đủ nét chữ (cả dấu tiếng Việt) trước khi vẽ, nếu không canvas sẽ dùng tạm font khác. */
    async loadFonts(text) {
      try {
        await Promise.all([500, 700, 800].map(weight => document.fonts.load(`${weight} 40px ${FONT}`, text)));
      } catch (err) {
        console.warn('[Poster] Không tải được font, vẽ bằng font của máy:', err);
      }
    },

    /** Cỡ chữ lớn nhất, không quá `size`, để `text` nằm gọn trong `maxWidth`. */
    fitSize(ctx, text, weight, size, maxWidth) {
      this.setFont(ctx, weight, size);
      return Math.min(size, size * maxWidth / ctx.measureText(text).width);
    },

    /** Tên dài quá thì tách làm hai dòng ở chỗ hai nửa cân nhau nhất, thay vì thu chữ nhỏ dần. */
    fitName(ctx, name, size, maxWidth) {
      const oneLine = this.fitSize(ctx, name, 800, size, maxWidth);
      const words = name.split(/\s+/);
      if (oneLine >= size * 0.8 || words.length < 2) return { size: oneLine, lines: [name] };

      const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
      return splits
        .map(lines => ({ size: Math.min(...lines.map(line => this.fitSize(ctx, line, 800, size, maxWidth))), longest: Math.max(...lines.map(line => line.length)), lines }))
        .sort((a, b) => b.size - a.size || a.longest - b.longest)[0];
    },

    /** Ghép các tên thành dòng, chỉ xuống dòng giữa hai tên. */
    wrapItems(ctx, items, maxWidth) {
      const lines = [];
      let line = '';
      items.forEach(item => {
        const longer = line ? `${line}, ${item}` : item;
        if (line && ctx.measureText(longer).width > maxWidth) {
          lines.push(`${line},`);
          line = item;
        } else {
          line = longer;
        }
      });
      if (line) lines.push(line);
      return lines;
    },

    /** Mặt sân: các dải cỏ, vạch giữa sân và đường biên ngang ngăn với phần thông tin. */
    drawPitch(ctx, width, height, colors) {
      ctx.fillStyle = colors.pitch;
      ctx.fillRect(0, 0, width, height);

      const band = width / 8;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
      for (let i = 0; i < 8; i += 2) ctx.fillRect(i * band, 0, band, height);

      ctx.fillStyle = colors.line;
      ctx.fillRect((width - LINE) / 2, 0, LINE, height - LINE * 4);
      ctx.fillRect(0, height - LINE * 4, width, LINE);
    },

    drawCenterCircle(ctx, x, y, colors) {
      ctx.strokeStyle = colors.line;
      ctx.fillStyle = colors.line;
      ctx.lineWidth = LINE;
      ctx.beginPath();
      ctx.arc(x, y, CIRCLE_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, LINE * 2, 0, Math.PI * 2);
      ctx.fill();
    },

    /** Logo bên trái, ngày giờ và sân bên phải. Trả về mép dưới của hàng. */
    drawHeader(ctx, width, y, match, logo, colors) {
      const { left, right } = this.sheet;
      const logoHeight = 70;
      if (logo) ctx.drawImage(logo, left, y, logoHeight * logo.naturalWidth / logo.naturalHeight, logoHeight);

      ctx.textAlign = 'right';
      ctx.fillStyle = colors.onPitch;
      const maxWidth = width / 2 - (width - right) - 40;
      const when = [window.formatDay(match.date), match.time].filter(Boolean).join(', ');
      [[when, 700, y + 27], [match.venue || '', 500, y + 69]].forEach(([text, weight, baseline]) => {
        if (!text) return;
        this.setFont(ctx, weight, this.fitSize(ctx, text, weight, 32, maxWidth));
        ctx.fillText(text, right, baseline);
      });
      return y + logoHeight;
    },

    /** Tỉ số: mỗi đội một nửa sân, tên ở trên, số bàn ở dưới. Đội thua mờ hơn, hòa thì hai bên như nhau. */
    drawScore(ctx, width, top, bottom, match, teamName, colors) {
      const teams = [
        { name: teamName, score: Number(match.homeScore) || 0, x: HALF_CENTER },
        { name: match.opponent || 'Đối thủ', score: Number(match.awayScore) || 0, x: width - HALF_CENTER }
      ];
      const best = Math.max(...teams.map(team => team.score));

      const names = teams.map(team => this.fitName(ctx, team.name, 48, NAME_WIDTH));
      const nameSize = Math.min(...names.map(name => name.size));
      const lineHeight = nameSize * 1.2;
      const nameHeight = lineHeight * Math.max(...names.map(name => name.lines.length));
      const gap = 38;

      // Chữ số cao khoảng 0,71 cỡ chữ
      const byWidth = Math.min(...teams.map(team => this.fitSize(ctx, String(team.score), 800, 620, SCORE_WIDTH)));
      const scoreSize = Math.min(byWidth, (bottom - top - nameHeight - gap) / 0.71);
      const scoreHeight = scoreSize * 0.71;
      const start = top + (bottom - top - nameHeight - gap - scoreHeight) / 2;
      const nameBaseline = start + nameHeight - nameSize * 0.25;
      const scoreBaseline = start + nameHeight + gap + scoreHeight;

      this.drawCenterCircle(ctx, width / 2, scoreBaseline - scoreHeight / 2, colors);

      ctx.textAlign = 'center';
      teams.forEach((team, i) => {
        ctx.fillStyle = colors.onPitch;
        this.setFont(ctx, 800, nameSize);
        const { lines } = names[i];
        lines.forEach((line, row) => ctx.fillText(line, team.x, nameBaseline - (lines.length - 1 - row) * lineHeight));

        ctx.fillStyle = team.score === best ? colors.onPitch : colors.loser;
        this.setFont(ctx, 800, scoreSize);
        ctx.fillText(String(team.score), team.x, scoreBaseline);
      });
    }
  };

  root.TNTPosterMixins = root.TNTPosterMixins || {};
  root.TNTPosterMixins.draw = PosterDrawMixin;

})(typeof window !== 'undefined' ? window : this);
