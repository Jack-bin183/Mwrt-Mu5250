'use strict';
'require baseclass';

// A configured output policy is not evidence that VBUS is sourcing power.
function flow(p) {
	if (p.mode === 'otg' || p.otg_out || p.otg_reverse_charging)
		return { label: '反向供電 (OTG)', active: true, otg: true };
	if (p.mode === 'direct' || p.bypass_active) {
		const care = (p.chg_policy ?? p.charge_policy) === 1;
		return { label: care ? '旁路直供 (80% 保護)' : '旁路直供', active: true };
	}
	if (p.usb_online || p.charging || p.mode === 'charging') {
		if (p.current_ma < 0) return { label: '電池瞬時放電', active: false };
		if (p.current_ma > 0) return { label: p.fast_charge ? '快充中' : '充電中', active: true };
		return { label: 'USB 已接入', active: false };
	}
	return { label: '電池供電', active: false };
}

function watts(value) {
	return Number.isFinite(value) ? value.toFixed(2) + ' W' : '-- W';
}

function detail(p) {
	const state = flow(p);
	const parts = [state.label];
	if (state.otg) parts.push('OTG 估計輸出 ' + watts(p.otg_power_w));
	else if (p.usb_online) parts.push('USB 輸入 ' + watts(p.usb_power_w));

	// bat_power_w is an absolute magnitude. Only current_ma gives its direction.
	const ma = p.current_ma;
	const mv = p.voltage_mv;
	const sign = !Number.isFinite(p.bat_power_w) ? '' : (ma < 0 ? '-' : (ma > 0 ? '+' : ''));
	const current = Number.isFinite(ma) ? (ma > 0 ? '+' : '') + ma + ' mA' : '-- mA';
	const volts = Number.isFinite(mv) ? (mv / 1000).toFixed(2) + ' V' : '-- V';
	parts.push('電池 ' + sign + watts(p.bat_power_w) + ' (' + current + ' / ' + volts + ')');
	return parts.join(' · ');
}

return baseclass.extend({ flow, detail });
