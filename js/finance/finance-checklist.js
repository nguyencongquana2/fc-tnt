/**
 * FC TNT - Finance Checklist & Settlement Submodule (js/finance/finance-checklist.js)
 * Danh sách chia tiền từng cầu thủ, trừ quỹ & xuất báo cáo Zalo
 */

(function (root) {
  'use strict';

  function formatMoney(amount) {
    if (root.TNT && root.TNT.utils && typeof root.TNT.utils.formatMoney === 'function') {
      return root.TNT.utils.formatMoney(amount);
    }
    if (typeof root.formatMoney === 'function') {
      return root.formatMoney(amount);
    }
    const num = Number(amount) || 0;
    return num.toLocaleString('vi-VN') + 'đ';
  }

  const canManageFinance = () => window.stateManager.isAdmin || window.stateManager.isTreasurer;
  const isGuestPlayer = pl => (root.TNTGuestJersey?.isGuestPlayer ?? (x => Boolean(x && (x.isGuest || x.invitedBy))))(pl);
  const sponsorOf = (pl, players) => root.TNTGuestJersey?.resolveGuestSponsor?.(pl, players) ?? null;
  const PAID_DOT = '<svg class="icon icon-fill tone-green" aria-hidden="true"><use href="#i-point-f"/></svg>';
  const UNPAID_DOT = '<svg class="icon icon-fill tone-red" aria-hidden="true"><use href="#i-point-f"/></svg>';

  const FinanceChecklistMixin = {
    // Render danh sách chia tiền và trạng thái trừ quỹ của từng người
    renderChecklistTable() {
      const listContainer = document.getElementById('fin-checklist-tbody');
      if (!listContainer || !this.currentFinanceData) return;

      const canManage = canManageFinance();
      const allPlayers = window.stateManager ? window.stateManager.getPlayers() : [];
      const payments = this.currentFinanceData.payments;

      if (payments.length === 0) {
        listContainer.innerHTML = `<tr><td colspan="4" style="text-align:center; padding: 1.5rem; color: var(--text-dim);">Chưa có cầu thủ nào được chọn tham gia chia tiền.</td></tr>`;
        return;
      }

      listContainer.innerHTML = payments.map((p, idx) => {
        const player = allPlayers.find(x => x.id === p.playerId);
        const isGuest = isGuestPlayer(player);
        let avatar = player ? player.avatar : 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80';
        if (isGuest && root.TNTGuestJersey && (!avatar || avatar.includes('unsplash'))) {
          avatar = root.TNTGuestJersey.generateJerseyDataUri(player?.jerseyColor || 'white', player?.number || 'K', player?.invitedBy);
        }
        const isPayer = (p.playerId === this.currentFinanceData.payerPlayerId);

        return `
          <tr class="fin-payment-row ${p.isPaid ? 'paid' : 'unpaid'}">
            <td style="width: 40px; text-align: center; color: var(--text-dim); font-weight: 600;">${idx + 1}</td>
            <td>
              <div style="display: flex; align-items: center; gap: 0.6rem;">
                <img src="${window.escapeHtml(avatar || '')}" alt="${window.escapeHtml(p.playerName)}" style="width: 32px; height: 32px; border-radius: 50%; object-fit: cover; border: 1.5px solid ${p.isPaid ? 'var(--accent-emerald)' : (isGuest ? 'rgba(245, 158, 11, 0.7)' : 'rgba(255,255,255,0.1)')};">
                <div>
                  <div style="display: flex; align-items: center; gap: 4px; flex-wrap: wrap;">
                    <strong style="color: var(--text-main); font-size: 0.95rem;">${window.escapeHtml(p.playerName)}</strong>
                    ${isPayer ? '<span class="badge" style="background: rgba(245, 158, 11, 0.2); color: var(--accent-gold); font-size: max(0.7rem, var(--text-min)); padding: 2px 6px; border-radius: 4px;">Người ứng tiền</span>' : ''}
                    ${isGuest ? `<span class="badge" style="background: rgba(245, 158, 11, 0.15); color: var(--accent-gold); border: 1px solid rgba(245, 158, 11, 0.35); font-size: max(0.68rem, var(--text-min)); padding: 1px 5px; border-radius: 4px;" title="${p.isPaid ? 'Cầu thủ Khách (Đã nộp)' : (player && player.invitedBy ? 'Cầu thủ Khách có bảo lãnh: Sẽ trừ vào ví người bảo lãnh khi trừ quỹ' : 'Cầu thủ Khách chưa có người bảo lãnh: thu tiền mặt')}"><svg class="icon" aria-hidden="true"><use href="#i-heart-handshake"/></svg> Khách${player && player.invitedBy ? ` (${window.escapeHtml(player.invitedBy)})` : ''}</span>` : ''}
                  </div>
                  ${p.note ? `<div style="font-size: max(0.72rem, var(--text-min)); color: var(--text-dim); margin-top: 1px;">${window.escapeHtml(p.note)}</div>` : ''}
                </div>
              </div>
            </td>
            <td style="font-weight: 700; color: var(--accent-gold);">${formatMoney(p.amount)}</td>
            <td style="text-align: right;">${this.paymentStatusHTML(p, isPayer, canManage && isGuest && !sponsorOf(player, allPlayers))}</td>
          </tr>
        `;
      }).join('');
    },

    paymentStatusHTML(payment, isPayer, canCollectCash) {
      if (isPayer) return `<span class="fin-toggle-paid-btn btn-paid" style="cursor: default;">${PAID_DOT} ĐÃ ỨNG</span>`;
      if (canCollectCash) {
        return `
          <button type="button" class="fin-toggle-paid-btn ${payment.isPaid ? 'btn-paid' : 'btn-unpaid'}"
            onclick="window.financeModule.toggleCashPayment('${payment.playerId}')"
            title="Khách không có người bảo lãnh: bấm khi đã thu tiền mặt">
            ${payment.isPaid ? `${PAID_DOT} ĐÃ THU` : `${UNPAID_DOT} THU TIỀN MẶT`}
          </button>`;
      }
      return payment.isPaid
        ? `<span class="fin-toggle-paid-btn btn-paid" style="cursor: default;">${PAID_DOT} ĐÃ TRỪ</span>`
        : `<span class="fin-toggle-paid-btn btn-unpaid" style="cursor: default;">${UNPAID_DOT} CHƯA TRỪ</span>`;
    },

    // Khách không có người bảo lãnh thì không có ví để trừ: ghi nhận khi đã thu tiền mặt
    async toggleCashPayment(playerId) {
      if (!this.currentFinanceData || !canManageFinance()) return;
      const payment = this.currentFinanceData.payments.find(p => p.playerId === playerId);
      if (!payment) return;
      const isPaid = !payment.isPaid;
      await this.changeFinance(
        matchId => window.stateManager.setMatchPayment(matchId, playerId, isPaid),
        `${payment.playerName}: ${isPaid ? 'đã thu tiền mặt' : 'chuyển về chưa thu'}`
      );
    },

    // Trừ trực tiếp tiền sân vào ví số dư quỹ của các cầu thủ tham gia (Quyền Thủ Quỹ - 1 Chạm)
    // Hỗ trợ tự động trừ ví người bảo lãnh cho khách mời
    async deductFromMemberFunds() {
      if (!this.currentFinanceData || !this.currentFinanceData.payments || this.currentFinanceData.payments.length === 0) {
        window.showToast('Không có danh sách cầu thủ để trừ tiền quỹ!', 'error');
        return;
      }

      const fin = this.currentFinanceData;
      const splitAmount = fin.splitAmountPerPerson;
      if (!splitAmount || splitAmount <= 0) {
        window.showToast('Số tiền chia mỗi người phải lớn hơn 0đ!', 'error');
        return;
      }

      const payerId = fin.payerPlayerId;
      const allPlayers = window.stateManager ? window.stateManager.getPlayers() : [];

      // Phân nhóm: Thành viên chính thức vs Khách có bảo lãnh vs Khách chưa có bảo lãnh
      const unpaidOfficial = [];
      const sponsoredGuests = [];
      const unsponsoredGuests = [];

      (fin.payments || []).forEach(p => {
        if (p.isPaid || p.playerId === payerId) return;
        const pl = allPlayers.find(x => x.id === p.playerId);
        if (isGuestPlayer(pl) || (p.note && p.note.includes('Khách'))) {
          const sponsor = sponsorOf(pl, allPlayers);
          if (sponsor) {
            sponsoredGuests.push({ payment: p, guestPlayer: pl, sponsorPlayer: sponsor });
          } else {
            unsponsoredGuests.push({ payment: p, guestPlayer: pl });
          }
        } else {
          unpaidOfficial.push({ payment: p, player: pl });
        }
      });

      if (unpaidOfficial.length === 0 && sponsoredGuests.length === 0) {
        if (unsponsoredGuests.length > 0) {
          const guestNames = unsponsoredGuests.map(g => g.payment.playerName).join(', ');
          window.TNT.ui.alert(
            `ℹ️ Tất cả THÀNH VIÊN và KHÁCH CÓ BẢO LÃNH đều đã nộp (hoặc ứng tiền)!\n\n` +
            `⚠️ Còn ${unsponsoredGuests.length} KHÁCH MỜI CHƯA CÓ BẢO LÃNH:\n👉 ${guestNames}\n\n` +
            `💡 Thu tiền mặt rồi bấm "Thu tiền mặt" ở dòng của khách.`
          );
        } else {
          window.TNT.ui.alert('✅ Tất cả thành viên trong trận đấu này đều ĐÃ NỘP TIỀN SÂN (hoặc là người ứng tiền)!\nKhông còn ai chưa nộp để trừ ví.');
        }
        return;
      }

      // Chưa có quyền Thủ Quỹ trong phiên: yêu cầu nhập PIN (chỉ nhập 1 lần)
      if (!window.stateManager.isTreasurer) {
        const pin = prompt('🔐 Thao tác trừ ví yêu cầu quyền THỦ QUỸ!\nVui lòng nhập Mã PIN Thủ Quỹ:');
        if (!pin) return;
        const login = await window.stateManager.loginTreasurer(pin);
        if (!login.success) {
          window.showToast(login.error, 'error');
          return;
        }
      }

      const match = window.stateManager ? window.stateManager.getMatchById(this.currentMatchId) : null;
      const opponent = match ? match.opponent : 'Đối thủ';

      // Gom nhóm số tiền trừ theo từng thành viên
      const sponsorSummaryMap = new Map();
      unpaidOfficial.forEach(item => {
        const p = item.player || { id: item.payment.playerId, name: item.payment.playerName };
        if (!sponsorSummaryMap.has(p.id)) {
          sponsorSummaryMap.set(p.id, { player: p, selfDeduct: splitAmount, guestDeducts: [] });
        } else {
          sponsorSummaryMap.get(p.id).selfDeduct = splitAmount;
        }
      });

      sponsoredGuests.forEach(sg => {
        const s = sg.sponsorPlayer;
        if (!sponsorSummaryMap.has(s.id)) {
          sponsorSummaryMap.set(s.id, { player: s, selfDeduct: 0, guestDeducts: [] });
        }
        sponsorSummaryMap.get(s.id).guestDeducts.push({
          guestPlayerId: sg.payment.playerId,
          guestName: sg.payment.playerName
        });
      });

      let confirmMsg = `📋 XÁC NHẬN TRỪ TIỀN SÂN VÀO VÍ SỐ DƯ QUỸ:\n` +
        `- Trận đấu: FC TNT vs ${opponent}\n` +
        `- Số tiền chia mỗi suất: ${formatMoney(splitAmount)}\n` +
        `- Thành viên chính thức (${unpaidOfficial.length} người): ${formatMoney(unpaidOfficial.length * splitAmount)}\n\n`;

      if (sponsoredGuests.length > 0) {
        confirmMsg += `🤝 SUẤT BẢO LÃNH KHÁCH (${sponsoredGuests.length} người):\n`;
        sponsoredGuests.forEach(sg => {
          const s = sg.sponsorPlayer;
          const sLabel = s.nickname ? `${s.nickname} (#${s.number})` : `${s.name} (#${s.number})`;
          confirmMsg += `• ${sg.payment.playerName} -> Trừ vào ví người bảo lãnh: ${sLabel} (-${formatMoney(splitAmount)})\n`;
        });
        confirmMsg += `\n`;
      }

      confirmMsg += `👉 TỔNG HỢP TRỪ VÍ TỪNG THÀNH VIÊN:\n`;
      sponsorSummaryMap.forEach(info => {
        const s = info.player;
        const sLabel = s.nickname ? `${s.nickname} (#${s.number})` : `${s.name} (#${s.number})`;
        const total = info.selfDeduct + (info.guestDeducts.length * splitAmount);
        const parts = [];
        if (info.selfDeduct > 0) parts.push(`1 suất mình: -${formatMoney(splitAmount)}`);
        info.guestDeducts.forEach(gd => parts.push(`1 suất khách ${gd.guestName}: -${formatMoney(splitAmount)}`));
        confirmMsg += `• ${sLabel} sẽ bị trừ: ${formatMoney(total)} (${parts.join(', ')})\n`;
      });
      confirmMsg += `\n`;

      if (unsponsoredGuests.length > 0) {
        const unNames = unsponsoredGuests.map(g => g.payment.playerName).join(', ');
        confirmMsg += `⚠️ KHÁCH CHƯA CÓ BẢO LÃNH (${unsponsoredGuests.length} người - cần thu tiền mặt):\n• ${unNames}\n\n`;
      }

      confirmMsg += `Bạn có chắc chắn muốn thực hiện trừ ví ngay bây giờ?`;

      if (!await window.TNT.ui.confirm(confirmMsg)) return;

      const participantIds = unpaidOfficial.map(item => item.payment.playerId);
      const guestPayload = sponsoredGuests.map(sg => ({
        guestPlayerId: sg.payment.playerId,
        sponsorPlayerId: sg.sponsorPlayer.id,
        guestName: sg.payment.playerName,
        sponsorName: sg.sponsorPlayer.nickname || sg.sponsorPlayer.name
      }));

      let message = '';
      const deducted = await this.changeFinance(async matchId => {
        const result = await window.stateManager.write('POST', '/funds/deduct-match', {
          matchId, splitAmount, participantIds, sponsoredGuests: guestPayload, note: `Tiền sân trận vs ${opponent}`
        });
        window.stateManager.assertSaved(result);
        message = result.data.message;
        window.stateManager.adoptPlayers(result.data.updatedPlayers.map(p => ({ id: p.playerId, fundBalance: p.balanceAfter })));
        window.stateManager.adoptMatch(result.data.match);
      });
      if (!deducted) return;
      window.showToast(`🎉 ${message}`, 'success');
    },

    // Sao chép báo cáo tiền sân để dán vào nhóm Zalo
    copyMessengerReport() {
      if (!this.currentFinanceData || !this.currentMatchId) return;

      const match = window.stateManager ? window.stateManager.getMatchById(this.currentMatchId) : null;
      const fin = this.currentFinanceData;
      const allPlayers = window.stateManager ? window.stateManager.getPlayers() : [];
      const label = p => {
        if (p.playerId === fin.payerPlayerId) return `${p.playerName} (ứng tiền)`;
        return isGuestPlayer(allPlayers.find(x => x.id === p.playerId)) ? `${p.playerName} (khách)` : p.playerName;
      };
      const done = fin.payments.filter(p => p.isPaid).map(label);
      const pending = fin.payments.filter(p => !p.isPaid).map(label);

      const text = [
        `⚽ TIỀN SÂN FC TNT - ${match ? match.date : 'Hôm nay'}`,
        `🏟️ FC TNT vs ${match ? match.opponent : 'Đối thủ'}`,
        `💰 Tổng chi: ${formatMoney(fin.totalAmount)} (Sân ${formatMoney(fin.pitchFee)}, Nước ${formatMoney(fin.waterFee)}${fin.otherFee ? `, Khác ${formatMoney(fin.otherFee)}` : ''})`,
        `👉 Mỗi người: ${formatMoney(fin.splitAmountPerPerson)} (${fin.payments.length} người)`,
        `✅ Đã trừ quỹ (${done.length}): ${done.length ? done.join(', ') : 'Chưa có ai'}`,
        pending.length ? `⏳ Chưa trừ (${pending.length}): ${pending.join(', ')}` : '',
        `Anh em xem số dư quỹ của mình trên web nhé!`
      ].filter(Boolean).join('\n');

      const notifyCopySuccess = () => {
        const btn = document.getElementById('btn-copy-messenger');
        if (btn) {
          const originalText = btn.innerHTML;
          btn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-circle-check"/></svg> Đã Copy!';
          setTimeout(() => { btn.innerHTML = originalText; }, 2500);
        }
      };

      root.TNT.utils.copyToClipboard(text, '📋 Đã sao chép báo cáo tiền sân!')
        .then(notifyCopySuccess)
        .catch(() => window.prompt('Sao chép nội dung báo cáo bên dưới:', text));
    }
  };

  root.TNTFinanceMixins = root.TNTFinanceMixins || {};
  root.TNTFinanceMixins.checklist = FinanceChecklistMixin;

})(typeof window !== 'undefined' ? window : this);
