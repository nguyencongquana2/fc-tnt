/**
 * FC TNT - Phần thông tin của poster (js/poster/poster-elements.js)
 * Cầu thủ xuất sắc nhất, ghi bàn, kiến tạo, đội hình và dòng cuối.
 * Mỗi khối trả về { height, gap, draw(y) }: đo xong hết rồi mới vẽ, phần còn lại của ảnh dành cho mặt sân và tỉ số.
 */

(function (root) {
  'use strict';

  const SITE = 'fc-tnt.onrender.com';

  const PosterElementsMixin = {
    sheet: { left: 72, right: 1008 },

    /** Xếp các khối từ trên xuống. Cao quá `maxHeight` (nhiều người ghi bàn) thì thu nhỏ chữ dần. */
    layoutSheet(ctx, content, colors, scale, maxHeight) {
      const blocks = this.sheetBlocks(ctx, content, colors, scale);
      let height = 48 * scale;
      blocks.forEach((block, i) => {
        if (i > 0) height += block.gap;
        block.top = height;
        height += block.height;
      });
      if (height > maxHeight && scale > 0.6) return this.layoutSheet(ctx, content, colors, scale - 0.05, maxHeight);
      return { blocks, height };
    },

    /** Mép trái của cột nội dung, thẳng hàng với tên cầu thủ xuất sắc nhất. */
    contentLeft(scale) {
      return this.sheet.left + 184 * scale;
    },

    /** Các khối cần vẽ theo lựa chọn của người dùng. `scale` phóng to hoặc thu nhỏ mọi cỡ chữ. */
    sheetBlocks(ctx, { motm, motmImages, players, slogan, isStory }, colors, scale) {
      const tally = key => players
        .filter(p => p[key] > 0)
        .map(p => (p[key] > 1 ? `${p.name} (${p[key]})` : p.name));
      const scorers = this.options.showScorers && this.namesBlock(ctx, 'Ghi bàn', tally('goals'), 36, colors, scale);

      return [
        this.options.showMotm && motm.length > 0 && this.motmBlock(ctx, motm, motmImages, colors, scale),
        scorers,
        this.options.showAssists && this.namesBlock(ctx, 'Kiến tạo', tally('assists'), scorers ? 12 : 36, colors, scale),
        isStory && this.options.showLineup && this.lineupBlock(ctx, players, colors, scale),
        this.footerBlock(ctx, this.options.showSlogan ? slogan : '', colors, scale)
      ].filter(Boolean);
    },

    /** Vẽ ảnh cắt tròn, đường kính `size`, góc trên trái ở (x, y). */
    drawAvatar(ctx, image, x, y, size) {
      if (!image) return;
      ctx.save();
      ctx.beginPath();
      ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
      ctx.clip();
      const side = Math.min(image.naturalWidth, image.naturalHeight);
      ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, x, y, size, size);
      ctx.restore();
    },

    /** Cầu thủ xuất sắc nhất. Nhiều người bằng điểm: ghi đủ tên, hai ảnh nhỏ đặt chéo, không ghi bàn thắng của riêng ai. */
    motmBlock(ctx, motm, images, colors, scale) {
      const { left, right } = this.sheet;
      const size = 152 * scale;
      const textX = this.contentLeft(scale);
      const [first] = motm;
      const names = motm.map(p => p.name).join(', ');
      const rating = first.rating.toFixed(1);
      const record = motm.length > 1 ? ''
        : [first.goals > 0 && `${first.goals} bàn`, first.assists > 0 && `${first.assists} kiến tạo`].filter(Boolean).join(', ');

      return {
        height: size,
        gap: 0,
        draw: (y) => {
          if (images.length > 1) {
            const small = size * 0.6;
            this.drawAvatar(ctx, images[0], left, y, small);
            this.drawAvatar(ctx, images[1], left + size - small, y + size - small, small);
          } else {
            this.drawAvatar(ctx, images[0], left, y, size);
          }

          ctx.textAlign = 'right';
          ctx.fillStyle = colors.accent;
          this.setFont(ctx, 800, 116 * scale);
          ctx.letterSpacing = `${-7 * scale}px`; // dấu chấm của font này đứng khá xa hai chữ số
          const ratingWidth = ctx.measureText(rating).width;
          ctx.fillText(rating, right, y + 98 * scale);
          ctx.letterSpacing = '0px';
          ctx.fillStyle = colors.muted;
          this.setFont(ctx, 500, 30 * scale);
          ctx.fillText('điểm', right, y + 142 * scale);

          ctx.textAlign = 'left';
          const nameWidth = right - ratingWidth - 32 * scale - textX;
          const top = record ? y : y + 22 * scale;
          ctx.fillStyle = colors.ink;
          this.setFont(ctx, 800, this.fitSize(ctx, names, 800, 58 * scale, nameWidth));
          ctx.fillText(names, textX, top + 50 * scale);
          ctx.fillStyle = colors.muted;
          this.setFont(ctx, 500, 32 * scale);
          ctx.fillText('Xuất sắc nhất trận', textX, top + 98 * scale);
          if (record) {
            ctx.fillStyle = colors.ink;
            this.setFont(ctx, 700, 32 * scale);
            ctx.fillText(record, textX, y + 142 * scale);
          }
        }
      };
    },

    namesBlock(ctx, label, names, gap, colors, scale) {
      if (names.length === 0) return null;
      const { left, right } = this.sheet;
      const textX = this.contentLeft(scale);
      const size = 36 * scale;
      const lineHeight = 48 * scale;
      this.setFont(ctx, 700, size);
      const lines = this.wrapItems(ctx, names, right - textX);

      return {
        height: lines.length * lineHeight,
        gap: gap * scale,
        draw: (y) => {
          const baseline = y + 36 * scale;
          this.drawLabel(ctx, label, left, baseline, colors, scale);
          ctx.fillStyle = colors.ink;
          this.setFont(ctx, 700, size);
          lines.forEach((line, i) => ctx.fillText(line, textX, baseline + i * lineHeight));
        }
      };
    },

    /** Đội hình hai cột: tên bên trái, điểm bên phải. */
    lineupBlock(ctx, players, colors, scale) {
      if (players.length === 0) return null;
      const { left, right } = this.sheet;
      const textX = this.contentLeft(scale);
      const gutter = 48;
      const columnWidth = (right - textX - gutter) / 2;
      const rows = Math.ceil(players.length / 2);
      const lineHeight = 48 * scale;
      const size = 32 * scale;

      return {
        height: rows * lineHeight,
        gap: 40 * scale,
        draw: (y) => {
          const baseline = y + 36 * scale;
          this.drawLabel(ctx, 'Đội hình', left, baseline, colors, scale);
          players.forEach((player, i) => {
            const x = textX + Math.floor(i / rows) * (columnWidth + gutter);
            const lineY = baseline + (i % rows) * lineHeight;
            ctx.textAlign = 'left';
            ctx.fillStyle = colors.ink;
            this.setFont(ctx, 500, this.fitSize(ctx, player.name, 500, size, columnWidth - 76 * scale));
            ctx.fillText(player.name, x, lineY);
            if (player.rating > 0) {
              ctx.textAlign = 'right';
              ctx.fillStyle = colors.muted;
              this.setFont(ctx, 700, size);
              ctx.fillText(player.rating.toFixed(1), x + columnWidth, lineY);
            }
          });
        }
      };
    },

    footerBlock(ctx, slogan, colors, scale) {
      const { left, right } = this.sheet;
      const size = 27 * scale;
      const lineHeight = 40 * scale;
      this.setFont(ctx, 700, size);
      const siteWidth = ctx.measureText(SITE).width;
      this.setFont(ctx, 500, size);
      const sameLine = !slogan || ctx.measureText(slogan).width + siteWidth + 28 <= right - left;

      return {
        height: sameLine ? size : size + lineHeight,
        gap: 44 * scale,
        draw: (y) => {
          ctx.textAlign = 'left';
          ctx.fillStyle = colors.muted;
          if (slogan) {
            this.setFont(ctx, 500, this.fitSize(ctx, slogan, 500, size, right - left));
            ctx.fillText(slogan, left, y + size * 0.8);
          }
          ctx.textAlign = slogan && sameLine ? 'right' : 'left';
          ctx.fillStyle = colors.ink;
          this.setFont(ctx, 700, size);
          ctx.fillText(SITE, slogan && sameLine ? right : left, y + size * 0.8 + (sameLine ? 0 : lineHeight));
        }
      };
    },

    drawLabel(ctx, label, x, baseline, colors, scale) {
      ctx.textAlign = 'left';
      ctx.fillStyle = colors.muted;
      this.setFont(ctx, 500, 32 * scale);
      ctx.fillText(label, x, baseline);
    }
  };

  root.TNTPosterMixins = root.TNTPosterMixins || {};
  root.TNTPosterMixins.elements = PosterElementsMixin;

})(typeof window !== 'undefined' ? window : this);
