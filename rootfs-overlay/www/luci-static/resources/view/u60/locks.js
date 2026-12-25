'use strict';
'require view';
'require dom';
'require fs';
'require poll';
'require ui';
'require rpc';

/* Use <div> / <span> instead of <button> or <h3> on custom cards & pills
 * so Argon Theme's global `button { height: ... }` and `.cbi-map h3` rules never clip or distort layout. */
var LOCKS_CSS = [
	'.u60-lk-body { --lk-hero-bg:var(--surface-raised, var(--surface-color, #ffffff)); display:flex; flex-direction:column; gap:16px; }',
	'[data-darkmode="true"] .u60-lk-body { --lk-hero-bg:var(--surface-raised, var(--surface-color, #1e293b)); }',
	'.u60-lk-hero { padding:18px 22px; border-radius:14px; background-color:var(--lk-hero-bg); background-image:linear-gradient(135deg, rgba(79,70,229,0.13), rgba(14,165,233,0.10)); border:1px solid rgba(99,102,241,0.26); box-shadow:var(--section-shadow, 0 4px 12px rgba(15,23,42,0.04)); display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:14px; }',
	'.u60-lk-sec { margin:0 !important; padding:20px 22px !important; border-radius:14px !important; display:flex; flex-direction:column; gap:14px; }',
	'.u60-lk-sec-hdr { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding-bottom:10px; border-bottom:1px solid rgba(148,163,184,0.18); }',
	'.u60-lk-sec-title { font-size:16px; font-weight:700; line-height:1.35; display:flex; align-items:center; gap:8px; }',
	'.u60-lk-sub { margin:0; font-size:12.5px; opacity:0.72; line-height:1.5; }',
	'.u60-sim-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(250px, 1fr)); gap:12px; }',
	'.u60-sim-card { box-sizing:border-box; padding:14px 18px; border-radius:12px; border:1.5px solid rgba(148,163,184,0.28); background:rgba(148,163,184,0.05); cursor:pointer; display:flex; justify-content:space-between; align-items:center; gap:12px; transition:all 0.18s ease; user-select:none; }',
	'.u60-sim-card:hover { border-color:rgba(59,130,246,0.65); transform:translateY(-1px); }',
	'.u60-sim-card.is-active { border-color:#3b82f6; background:linear-gradient(135deg, rgba(59,130,246,0.16), rgba(14,165,233,0.08)); box-shadow:0 4px 14px rgba(37,99,235,0.12); }',
	'.u60-sim-card.is-disabled { opacity:0.52; cursor:not-allowed; pointer-events:none; }',
	'.u60-mode-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:12px; }',
	'.u60-mode-card { box-sizing:border-box; padding:14px 16px; border-radius:12px; border:1.5px solid rgba(148,163,184,0.26); background:rgba(148,163,184,0.05); cursor:pointer; display:flex; flex-direction:column; justify-content:space-between; gap:6px; min-height:74px; transition:all 0.18s ease; user-select:none; }',
	'.u60-mode-card:hover { border-color:rgba(59,130,246,0.6); background:rgba(59,130,246,0.06); transform:translateY(-1px); }',
	'.u60-mode-card.is-active { border-color:#3b82f6; background:linear-gradient(135deg, rgba(59,130,246,0.16), rgba(37,99,235,0.07)); box-shadow:0 4px 12px rgba(37,99,235,0.12); }',
	'.u60-band-rows { display:grid; gap:16px; }',
	'.u60-band-rows .u60-band-group { margin-top:8px; }',
	'.u60-band-actions { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }',
	'.u60-band-extra { border-inline-start:3px solid #ca8a04; padding:4px 12px; display:grid; gap:8px; }',
	'.u60-band-ro { display:inline-block; border:1px dashed currentColor; padding:4px 10px; border-radius:999px; font-size:13px; font-weight:600; cursor:not-allowed; opacity:0.78; }',
	'.u60-band-ro-row { display:flex; flex-wrap:wrap; align-items:center; gap:6px; }',
	'.u60-band-fold > summary { display:list-item; cursor:pointer; font-weight:600; padding:10px 0; }',
	'.u60-band-fold > summary:focus-visible { outline:3px solid #0ea5e9; outline-offset:2px; }',
	'.u60-band-catalog { display:grid; gap:10px; }',
	'.u60-band-evidence { display:flex; gap:10px; align-items:baseline; flex-wrap:wrap; }',
	'.u60-band-evidence .u60-band-ro-row { flex:1 1 220px; }',
	'.u60-band-evidence > b { font-size:13px; min-width:104px; }',
	'.u60-band-ro.is-listed { border-style:solid; border-color:rgba(99,102,241,0.48); background:rgba(99,102,241,0.08); cursor:default; opacity:1; }',
	'.u60-band-ro-row > b { font-size:13px; margin-inline-end:6px; }',
	'.u60-band-status { font-size:13px; margin:0; line-height:1.6; }',
	'.u60-band-pill[aria-disabled="true"] { cursor:not-allowed; opacity:0.72; }',
	'.u60-band-pill:focus-visible { outline:3px solid #0ea5e9; outline-offset:2px; }',
	'.u60-band-pill.is-mixed { border:2px dashed #ca8a04; opacity:1; background:rgba(202,138,4,.12); }',
	'.u60-band-pill.is-mixed .u60-band-dot { width:9px; height:3px; background:#ca8a04; }',
	'.u60-band-pill.is-candidate { border:2px dashed #ca8a04; opacity:1; }',
	'.u60-band-pill.is-candidate.is-on { background:#92400e; color:white; border:2px solid #92400e; }',
	'.u60-band-opts { display:flex; flex-wrap:wrap; gap:8px; margin-top:10px; align-items:center; }',
	'.u60-band-group { display:flex; flex-wrap:wrap; gap:8px; }',
	'.u60-band-pill { box-sizing:border-box; display:inline-flex; align-items:center; gap:6px; padding:6px 14px; border-radius:999px; border:1.5px solid rgba(148,163,184,0.38); background:rgba(148,163,184,0.06); font-size:13px; font-weight:700; line-height:1.3; cursor:pointer; user-select:none; opacity:0.65; transition:all 0.15s ease; }',
	'.u60-band-pill:hover { opacity:0.95; border-color:#3b82f6; }',
	'.u60-band-pill.is-on { opacity:1; border-color:#2563eb; background:#2563eb; color:#ffffff !important; box-shadow:0 2px 6px rgba(37,99,235,0.22); }',
	'.u60-band-dot { width:7px; height:7px; border-radius:50%; background:rgba(148,163,184,0.55); flex-shrink:0; transition:all 0.15s ease; }',
	'.u60-band-pill.is-on .u60-band-dot { background:rgba(255,255,255,0.88); }',
	'.u60-band-pill.is-camped.is-on { border-color:#059669; background:#059669; box-shadow:0 2px 8px rgba(16,185,129,0.28); }',
	'.u60-band-pill.is-camped .u60-band-dot { background:#a7f3d0; box-shadow:0 0 0 3px rgba(255,255,255,0.28); }',
	'.u60-carrier-chip { display:inline-flex; align-items:center; gap:5px; padding:5px 12px; border-radius:999px; font-size:12px; font-weight:600; line-height:1.3; border:1px solid rgba(59,130,246,0.38); background:rgba(59,130,246,0.10); cursor:pointer; user-select:none; transition:all 0.15s ease; }',
	'.u60-carrier-chip:hover { background:rgba(59,130,246,0.20); border-color:#3b82f6; }',
	'.u60-carrier-chip.is-active { background:#2563eb; border-color:#2563eb; color:#ffffff !important; box-shadow:0 2px 6px rgba(37,99,235,0.22); }',
	'.u60-form-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(190px, 1fr)); gap:14px; align-items:end; }',
	'.u60-lock-alert { padding:10px 14px; border-radius:10px; background:rgba(245,158,11,0.14); border:1px solid rgba(245,158,11,0.42); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; font-size:13px; }'
].join('\n');

function normPdpType(v) {
	var s = String(v || 'IPV4V6').trim().toUpperCase();
	if (s === 'IPV4' || s === 'IP') return 'IP';
	if (s === 'IPV6') return 'IPV6';
	if (s === 'ETHERNET' || s === 'ETH') return 'Ethernet';
	return 'IPV4V6';
}

function pdpLabelZh(v) {
	var p = normPdpType(v);
	if (p === 'IP') return '仅 IPv4';
	if (p === 'IPV6') return '仅 IPv6';
	if (p === 'Ethernet') return 'Ethernet (二层以太网)';
	return 'IPv4/IPv6 双栈';
}

function toastInfo(msg) {
	try {
		var note = ui.addNotification(null, E('p', msg), 'info');
		window.setTimeout(function() {
			if (note && note.parentNode) note.parentNode.removeChild(note);
		}, 2400);
		return note;
	} catch (e) {
		return null;
	}
}

function parseExecJson(res, fallbackErr) {
	if (!res || res.code !== 0) {
		var errOut = (res && (res.stderr || res.stdout)) ? String(res.stderr || res.stdout).trim() : '';
		var parsedErr = null;
		try { parsedErr = JSON.parse((res && res.stdout) || ''); } catch (e) {}
		throw new Error((parsedErr && parsedErr.error) || errOut || fallbackErr || '命令执行失败');
	}
	var raw = String((res && res.stdout) || '').trim();
	if (!raw)
		throw new Error(fallbackErr || '未收到后端确认响应');
	var j = null;
	try { j = JSON.parse(raw); } catch (e) {
		throw new Error(fallbackErr || '后端返回格式异常');
	}
	if (!j || typeof j !== 'object' || j.ok !== true)
		throw new Error((j && j.error) || fallbackErr || '操作未获基带确认');
	var subFails = [];
	if (j.lte != null && (!j.lte || j.lte.ok !== true))
		subFails.push('LTE 解锁未确认' + (j.lte && j.lte.error ? ' (' + j.lte.error + ')' : ''));
	if (j.nr != null && (!j.nr || j.nr.ok !== true))
		subFails.push('5G NR 解锁未确认' + (j.nr && j.nr.error ? ' (' + j.nr.error + ')' : ''));
	if (j.bands != null && (!j.bands || j.bands.ok !== true))
		subFails.push('默认频段恢复未确认' + (j.bands && j.bands.error ? ' (' + j.bands.error + ')' : ''));
	if (subFails.length > 0)
		throw new Error(subFails.join('；'));
	return j;
}

var RADIO_BUSY = '行動網路設定忙碌中，這次未套用。請稍後重試。';

// These lists are shortcuts for *removing* choices from a draft, never device defaults.
var BAND_ROWS = [
	{ key: 'lte', name: '4G LTE', prefix: 'B', common: [1,3,5,7,8,20,28,34,38,39,40,41], local: [1,3,5,8] },
	{ key: 'nr_sa', name: '5G SA', prefix: 'n', common: [1,3,5,8,20,28,38,40,41,77,78,79], local: [1,28,41,78] },
	{ key: 'nr_nsa', name: '5G NSA', prefix: 'n', common: [1,3,5,8,20,28,38,40,41,77,78,79], local: [1,28,41,78] }
];
var BAND_TTL = 30;
var queryBands = rpc.declare({ object: 'u60.bands', method: 'status', reject: true, expect: { '': {} } });

function bandList(x, limit, empty) {
	if (!Array.isArray(x) || (!empty && !x.length) || x.length > limit) return null;
	var a = [];
	for (var i = 0; i < x.length; i++) {
		if (!Number.isInteger(x[i]) || x[i] < 1 || x[i] > limit || a.indexOf(x[i]) >= 0) return null;
		a.push(x[i]);
	}
	return a.sort(function(a, b) { return a - b; });
}

function minus(a, b) {
	return a && b ? a.filter(function(x) { return b.indexOf(x) < 0; }) : null;
}

function equal(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

function recent(ts, seconds) {
	if (!Number.isSafeInteger(ts) || ts <= 0) return false;
	var age = Date.now() / 1000 - ts;
	return age >= -2 && age <= seconds;
}

// Presentation vocabulary only: accept the same 3G tokens as u60.bands.
// Missing or unexpected inputs remain unknown, and never enter the LTE/NR draft.
function labels3G(raw, td) {
	if (!Array.isArray(raw) || !raw.length || raw.length > (td ? 6 : 13)) return null;
	var allowed = td ? /^tdscdma-[a-f]$/ :
		/^wcdma-(?:2100|pcs-1900|dcs-1800|1700-us|850-us|800|2600|900|1700-japan|850-japan|1500|850|1500-japan)$/;
	var labels = [];
	for (var i = 0; i < raw.length; i++) {
		var token = raw[i];
		if (typeof token !== 'string' || !allowed.test(token) || raw.indexOf(token) !== i) return null;
		labels.push(td ? 'TD-SCDMA ' + token.slice(-1).toUpperCase() : token.toUpperCase().replace(/-/g, ' '));
	}
	return labels;
}

// A broken token invalidates the editable snapshot. Keep each identifiable
// capability visible in a separate, read-only catalog, never as command input.
function dmsCatalog(result, snapshot) {
	var d = (result && result.data) || {}, source = d.dms_reported || {};
	var legacy = d.lte_legacy || {};
	return [ 'lte', 'nr', 'wcdma' ].map(function(family) {
		var raw = source[family], is3g = family === 'wcdma';
		var values = [], incomplete = !Array.isArray(raw) || !raw.length ||
			(family === 'lte' && legacy.dms !== false);
		if (Array.isArray(raw)) raw.forEach(function(token) {
			var valid = is3g ? labels3G([ token ]) : bandList([ token ], family === 'lte' ? 256 : 512);
			if (!valid || values.indexOf(token) >= 0) incomplete = true;
			else values.push(token);
		});
		if (!is3g) values.sort(function(a, b) { return a - b; });
		var items = values.map(function(token) {
			var label = is3g ? labels3G([ token ])[0] : (family === 'lte' ? 'B' : 'n') + token;
			function has(row) { return row ? row.indexOf(is3g ? label : token) >= 0 : null; }
			var state, detail, listed;
			if (family === 'nr') {
				var sa = has(snapshot.rows[1]), nsa = has(snapshot.rows[2]);
				listed = sa || nsa;
				if (sa == null || nsa == null) {
					state = 'partial';
					detail = (sa == null ? 'SA 未知' : sa ? 'SA 已列' : 'SA 未列') + ' · ' +
						(nsa == null ? 'NSA 未知' : nsa ? 'NSA 已列' : 'NSA 未列');
				} else {
					state = sa && nsa ? 'sa+nsa' : sa ? 'sa' : nsa ? 'nsa' : 'reported-only';
					detail = sa && nsa ? 'SA+NSA' : sa ? '僅 SA' : nsa ? '僅 NSA' : '僅能力';
				}
			} else {
				listed = is3g ? has(snapshot.g3.nas) : legacy.nas === false ? has(snapshot.rows[0]) : null;
				state = listed == null ? 'partial' : listed ? 'preferred' : 'reported-only';
				detail = listed == null ? '偏好未知' : listed ? '偏好' : '僅能力';
			}
			return { token: token, label: label, detail: detail, state: state, listed: listed };
		});
		return { family: family, name: is3g ? '3G WCDMA' : family === 'lte' ? '4G LTE' : '5G NR',
			items: items, incomplete: incomplete };
	});
}

function bandSnapshot(result) {
	var d = (result && result.data) || {};
	var cap = d.dms_reported || {}, pref = d.nas_preferences || {}, rf = d.rf_observed || {};
	var reported = d.reported_not_in_preferences || {};
	var s = {
		ts: d.sampled_at, cached: result && result.cached,
		dms: [ bandList(cap.lte, 256), bandList(cap.nr, 512) ],
		rows: [ bandList(pref.lte, 256), bandList(pref.nr_sa, 512), bandList(pref.nr_nsa, 512) ],
		rf: [ rf.lte === null ? [] : bandList(rf.lte, 256), rf.nr === null ? [] : bandList(rf.nr, 512) ],
		extra: [ null, null ], reason: '',
		g3: { nas: labels3G(pref.wcdma), td: labels3G(pref.td_scdma, true) }
	};
	if (!s.dms.every(Boolean) || !s.rows.every(Boolean))
		s.reason = 'DMS 或 NAS 清單缺漏、重複或格式異常。不以空值推斷已全選。';
	else if (!d.lte_legacy || d.lte_legacy.dms !== false || d.lte_legacy.nas !== false)
		s.reason = '未取得完整 LTE 延伸清單，不能確定所有 LTE 偏好。';
	else {
		var nas = [ s.rows[0], s.rows[1].concat(s.rows[2]) ];
		s.extra = [ minus(s.dms[0], nas[0]), minus(s.dms[1], nas[1]) ];
		if (minus(nas[0], s.dms[0]).length || minus(nas[1], s.dms[1]).length ||
		    !equal(s.extra, [ bandList(reported.lte, 256, true), bandList(reported.nr, 512, true) ]))
			s.reason = '能力與偏好回報不一致，不會裁掉未核對的項目。';
		else if (!s.rf.every(Boolean) || !(s.rf[0].length + s.rf[1].length) ||
		         minus(s.rf[0], nas[0]).length || minus(s.rf[1], nas[1]).length)
			s.reason = '欠缺可核對的駐網回報，或與偏好衝突。';
	}
	function modes(a) {
		var known = [ 'lte', '5gnr', 'umts', 'gsm', 'td-scdma', 'cdma-1x', 'cdma-1xevdo' ];
		if (!Array.isArray(a) || a.length > known.length) return null;
		for (var i = 0; i < a.length; i++)
			if (known.indexOf(a[i]) < 0 || a.indexOf(a[i]) !== i) return null;
		return a.slice().sort();
	}
	s.modes = [ modes(d.mode_preference), modes(d.disabled_modes) ];
	if (!s.reason && (!s.modes.every(Boolean) || [ 'lte', '5gnr' ].some(function(x) {
		return s.modes[0].indexOf(x) < 0 || s.modes[1].indexOf(x) >= 0;
	}))) s.reason = '請確認 LTE 與 5G 均已啟用，且制式回報完整。';
	if (!result || result.error || typeof s.cached !== 'boolean' || result.ttl !== BAND_TTL ||
	    !recent(s.ts, BAND_TTL))
		s.reason = '快照逾時或讀取失敗。請確認時鐘或重新讀取。';
	return s;
}

// Use the daemon for context only. Its band strings may be left over from an older poll.
function bandContext(st) {
	var m = (st && st.modem) || {}, cell = m.cell_lock || {};
	// Match u60-modemd decode_iccid_bcd: up to ten octets, internal A-F preserved,
	// trailing F filler removed. Reject IMSI-* and SIM-* fallback tokens.
	if (!st || st.ok !== true || !recent(st.ts, 20) || st.airplane_mode !== false ||
	    m.sim_state !== 'ready' || m.registered !== true || [ 'internal', 'external' ].indexOf(m.current_sim) < 0 ||
	    typeof m.iccid !== 'string' || !/^[0-9A-F]{14,19}[0-9A-E]$/.test(m.iccid) ||
	    cell.lte_locked !== false || cell.nr_locked !== false ||
	    [ '5g_4g', 'auto' ].indexOf(m.mode_pref) < 0) return null;
	// In-memory comparison only. Never put a card identifier in markup, output or RPC arguments.
	return [ m.current_sim, m.iccid, m.mode_pref ];
}

function bandPlan(snapshot, rows, live) {
	if (snapshot.reason || !Array.isArray(rows) || rows.length !== 3) return null;
	var args = [], removed = [], added = [];
	for (var i = 0; i < 3; i++) {
		var before = snapshot.rows[i], after = bandList(rows[i], i ? 512 : 256);
		var cap = snapshot.dms[i ? 1 : 0];
		if (!after || !before || !cap || minus(after, cap).length) return null;
		var drop = minus(before, after), add = minus(after, before);
		var observed = snapshot.rf[i ? 1 : 0].concat(live[i ? 1 : 0]);
		if (drop.some(function(n) { return observed.indexOf(n) >= 0; })) return null;
		removed.push(drop);
		added.push(add);
		args.push(drop.length || add.length ? after.join(',') : 'keep');
	}
	// Untouched NR bands may differ. A changed NR band must end up on both lists or neither.
	for (var j = 1; j <= 2; j++) {
		var other = rows[3 - j];
		if (added[j].some(function(n) { return other.indexOf(n) < 0; }) ||
		    removed[j].some(function(n) { return other.indexOf(n) >= 0; })) return null;
	}
	// An opt-in change only adds reported choices. Never replace a working baseline
	// with new candidates or silently narrow another mode in the same request.
	var expanding = added.some(function(row) { return row.length > 0; });
	var shrinking = removed.some(function(row) { return row.length > 0; });
	if (expanding === shrinking) return null; // neither, or both
	return { args: args, removed: removed, added: added, expanding: expanding };
}

function bandLabel(numbers, prefix) {
	if (!numbers) return '未知';
	return numbers.map(function(n) { return prefix + n; }).join('、') || '無';
}

function liveCarriers(m) {
	var out = [ [], [] ];
	function add(token) {
		var match = /^(b|eutran-|n|nr5g-)([1-9][0-9]{0,2})$/i.exec(token);
		if (!match) return;
		var group = /^n/i.test(match[1]) ? 1 : 0;
		var n = Number(match[2]);
		if (n <= (group ? 512 : 256) && out[group].indexOf(n) < 0) out[group].push(n);
	}
	String(m.band || '').split(/[+,\s/]+/).forEach(add);
	if (Array.isArray(m.carriers)) m.carriers.forEach(function(c) { if (c) add(c.band); });
	return out;
}

// Explicit, one-shot contract: read before confirm, send at most once, and read back once.
// No timers can send a write. A stale or partial result never becomes a default mask.
function bandEditor(page, available, result, st) {
	var section = E('div', { 'class': 'cbi-section u60-lk-sec', 'id': 'u60-local-bands' });
	var list = E('div', { 'class': 'u60-band-rows' });
	var catalog = E('div', {}), legacy = E('div', {});
	var status = E('p', { 'class': 'u60-band-status', 'aria-live': 'polite' });
	var stamp = E('p', { 'class': 'u60-lk-sub' });
	var busy = false, invalid = '', version = 0, last, identity, draft, live, pills = [];
	var previous = null, counts = [];
	var api = { root: section, observe: observe, invalidate: invalidate };
	var refresh = button('重新讀取', 'neutral', reload);
	var all = button('全選本機偏好', 'neutral', function() { preset(null); });
	var undo = button('還原這次勾選', 'neutral', undoLast);
	var common = button('常用頻段預設', 'neutral', function() { preset('common'); });
	var local = button('中國大陸主力預設', 'neutral', function() { preset('local'); });
	var apply = button('核對並套用', 'save', review);
	var note = '橙色虛線表示可新增的頻段。全選與預設只影響原有偏好。';
	function button(label, kind, fn) {
		return E('button', { 'type': 'button', 'class': 'cbi-button cbi-button-' + kind, 'click': fn }, [ label ]);
	}
	function line(text) { return E('p', { 'class': 'u60-lk-sub' }, [ text ]); }
	function active() { return section.isConnected !== false && page.bandPanel === api; }
	function blocked() {
		return busy || invalid || !available || L.hasViewPermission() !== true || page.simPending || page.operatorChecking;
	}
	function canUse(fresh) {
		return active() && !invalid && identity && equal(bandContext(fresh), identity) &&
			!page.simPending && !page.operatorChecking && L.hasViewPermission() === true;
	}
	function paint(message) {
		var disabled = !!blocked(), plan = bandPlan(last, draft, live);
		refresh.disabled = busy;
		all.disabled = common.disabled = local.disabled = disabled;
		undo.disabled = disabled || !previous;
		counts[0].textContent = '4G LTE · NAS 偏好 ' + (last.rows[0] ?
			last.rows[0].length + ' 個 · 已勾選 ' + draft[0].length : '未知');
		counts[1].textContent = '5G NR（SA + NSA） · ' + [ 1, 2 ].map(function(i) {
			return (i === 1 ? 'SA ' : 'NSA ') + (last.rows[i] ? last.rows[i].length + ' → ' + draft[i].length : '未知');
		}).join(' · ');
		apply.disabled = disabled || !plan;
		pills.forEach(function(x) {
			var state = choice(draft, x.row, x.band), selected = state === 'on';
			var mixed = state === 'sa' || state === 'nsa';
			var observed = protectedChoice(x.row, x.band);
			var label = (x.row ? 'n' : 'B') + x.band;
			if (mixed) label += ' · 僅 ' + state.toUpperCase();
			x.text.textContent = label;
			x.el.classList.toggle('is-on', selected);
			x.el.classList.toggle('is-mixed', mixed);
			x.el.classList.toggle('is-camped', observed);
			x.el.setAttribute('aria-checked', mixed ? 'mixed' : String(selected));
			x.el.setAttribute('aria-label', (x.row ? '5G SA + NSA ' : '4G LTE ') + label +
				(observed ? '，目前載波，保留原狀' : mixed ? '，勾選會新增另一模式' : x.optIn ? '，可新增' : ''));
			x.el.setAttribute('aria-disabled', String(disabled || observed));
			x.el.setAttribute('tabindex', disabled || observed ? '-1' : '0');
		});
		if (message != null) status.textContent = message;
	}
	function invalidate(why) {
		version++;
		invalid = why || '網路狀態已改變，請重新讀取後再編輯。';
		paint(invalid);
	}
	function observe(fresh) {
		if (busy || invalid) return;
		if (!identity || !equal(identity, bandContext(fresh)) || page.simPending) return invalidate();
		live = liveCarriers(fresh.modem);
		paint();
	}
	function protectedBand(i, n) {
		var k = i ? 1 : 0;
		return !!(last.rows[i] && last.rows[i].indexOf(n) >= 0 &&
			((last.rf[k] || []).indexOf(n) >= 0 || live[k].indexOf(n) >= 0));
	}
	function protectedChoice(i, n) {
		return protectedBand(i, n) || (i === 1 && protectedBand(2, n));
	}
	function choice(rows, i, n) {
		var first = rows[i].indexOf(n) >= 0;
		if (i === 1) {
			var second = rows[2].indexOf(n) >= 0;
			if (first !== second) return first ? 'sa' : 'nsa';
		}
		return first ? 'on' : 'off';
	}
	function undoLast() {
		if (blocked() || !previous) return;
		// If a carrier appeared since editing, keep it even when undoing.
		draft = last.rows.map(function(row, i) {
			return row.filter(function(n) { return previous[i].indexOf(n) >= 0 || protectedBand(i, n); });
		});
		previous = null;
		paint('已還原上一次勾選並保留目前載波。');
	}
	function remember() { previous = draft.map(function(row) { return row.slice(); }); }
	function preset(key) {
		if (blocked()) return;
		var next = last.rows.map(function(row, i) {
			return row.filter(function(n) {
				return !key || BAND_ROWS[i][key].indexOf(n) >= 0 || protectedBand(i, n);
			});
		});
		if (!next[0].length) next[0] = last.rows[0].slice();
		// A preset must not leave a combined NR choice half-cleared to avoid an empty mode.
		if (!next[1].length || !next[2].length) {
			next[1] = last.rows[1].slice(); next[2] = last.rows[2].slice();
		}
		if (!equal(next, draft)) { remember(); draft = next; }
		paint(key ? '僅變更草稿，已保留目前載波。若 SA 或 NSA 會清空，兩者均保留原偏好。' :
			'已還原本次 LTE、SA、NSA 的各自偏好，不會補選另一模式。未寫入數據機。');
	}
	function makePill(i, n, candidate) {
		// One checkbox changes exactly this band, not either mode’s other preferences.
		var origin = last, initial = choice(last.rows, i, n), optIn = initial !== 'on';
		function toggle() {
			if (origin !== last || blocked() || !active() || protectedChoice(i, n)) return;
			var enable = choice(draft, i, n) !== 'on';
			var next = draft.map(function(row) { return row.slice(); });
			(i ? [ 1, 2 ] : [ 0 ]).forEach(function(j) {
				var where = next[j].indexOf(n);
				if (enable && where < 0) next[j].push(n);
				if (!enable && where >= 0) next[j].splice(where, 1);
				next[j].sort(function(a, b) { return a - b; });
			});
			// When removal would clear a mode or conflict with other additions, a second
			// click still cancels this one addition and keeps all unrelated draft edits.
			if (!enable && (initial === 'sa' || initial === 'nsa') && next.some(function(row, j) {
				return !row.length || minus(row, last.rows[j]).length;
			})) {
				var j = initial === 'sa' ? 1 : 2;
				next[j] = draft[j].slice();
				remember(); draft = next;
				return paint('已取消這個頻段的補選，保留原有模式及其他草稿。每個模式須至少保留一項，新增與移除不能同時套用。');
			}
			if (next.some(function(row) { return !row.length; })) return paint('LTE、SA、NSA 各至少保留一個頻段。');
			var plan = bandPlan(last, next, live);
			if (!plan && !equal(next, last.rows))
				return paint('新增與移除須分次處理，載波不能移除。可按「全選本機偏好」清除草稿。');
			remember(); draft = next;
			paint(!plan ? '尚未變更，未送出設定。' : plan.expanding ?
				'已加入草稿，按「核對並套用」儲存。' : note);
		}
		var text = E('span', {});
		var pill = E('span', { 'role': 'checkbox', 'class': 'u60-band-pill' + (optIn ? ' is-candidate' : ''),
			'data-candidate': candidate ? 'true' : 'false', 'data-band': String(n), 'data-family': i ? 'nr' : 'lte',
			'data-origin': initial, 'click': toggle, 'keydown': function(ev) {
				if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); if (!ev.repeat) toggle(); }
			} }, [ E('span', { 'class': 'u60-band-dot' }), text ]);
		pills.push({ row: i, band: n, el: pill, text: text, optIn: optIn });
		return pill;
	}
	function readonlyRow(label, values, reason) {
		// Non-interactive and deliberately separate from pills, command arguments and draft.
		var children = [ E('b', {}, [ label ]) ];
		if (!values || !values.length) children.push(E('span', {}, [ values ? '無' : '未取得完整資料' ]));
		else values.forEach(function(value) {
			children.push(E('span', { 'class': 'u60-band-ro', 'aria-disabled': 'true',
				'title': reason, 'aria-label': value + '：' + reason }, [ value ]));
		});
		return E('div', { 'class': 'u60-band-ro-row' }, children);
	}
	function capabilityRows(next) {
		var children = [
			line('此表顯示數據機回報的能力。請在上方選取頻段。'),
			line('5G 只有一份共用能力；SA／NSA 標示取自各自偏好，不代表兩種模式都可用。')
		];
		dmsCatalog(next, last).forEach(function(group) {
			var title = group.name + ' · ' + (group.items.length ? group.items.length + ' 個' : '未知');
			if (group.incomplete) title += '（回報不完整）';
			var tags = group.items.map(function(item) {
				var text = item.label + ' · ' + item.detail;
				return E('span', { 'class': 'u60-band-ro' + (item.listed ? ' is-listed' : ''),
					'data-dms-family': group.family, 'data-dms-band': String(item.token),
					'data-dms-state': item.state, 'aria-disabled': 'true',
					'title': '此表不更動設定。選項以上方本機偏好欄為準。' }, [ text ]);
			});
			children.push(E('div', { 'class': 'u60-band-evidence' }, [
				E('b', {}, [ title ]), E('div', { 'class': 'u60-band-ro-row' }, tags)
			]));
		});
		return E('div', { 'class': 'u60-band-extra u60-band-catalog' }, children);
	}
	function legacyRows() {
		var g = last.g3, reason = '現有頻段設定介面不支援寫入 3G。';
		return E('div', { 'class': 'u60-band-extra' }, [
			E('strong', {}, [ '3G 偏好（NAS，唯讀）' ]), line(reason),
			readonlyRow('WCDMA 偏好', g.nas, reason),
			readonlyRow('TD-SCDMA 偏好', g.td, '此介面沒有 TD-SCDMA 能力清單。'),
			line('TD-SCDMA 只提供偏好，未回報不等於不支援。')
		]);
	}
	function install(next, current, message) {
		version++;
		last = bandSnapshot(next);
		identity = bandContext(current);
		live = liveCarriers(current.modem || {});
		draft = last.rows.map(function(a) { return (a || []).slice(); });
		invalid = !available ? '無法取得頻段資料，請確認讀取權限或稍後再試。' : last.reason ||
			(!identity ? '請確認已駐網、沒有鎖定小區、SIM 身分與時間有效，並啟用 4G／5G 自動模式。' : '');
		previous = null;
		pills = []; counts = [];
		var groups = [ 0, 1 ].map(function(i) {
			counts[i] = E('strong', {});
			var rowNodes = [ counts[i] ];
			if (i) {
				rowNodes.push(line('半選表示只有標示的模式。點一下可加入另一模式，保留半選則維持原設定。'));
				if (!last.rows[1] || !last.rows[2]) {
					rowNodes.push(line('SA 或 NSA 偏好不完整，暫不合併。請重新讀取。'));
					return E('div', {}, rowNodes);
				}
			}
			var union = i ? draft[1].concat(minus(draft[2], draft[1])).sort(function(a,b) { return a - b; }) : draft[0];
			rowNodes.push(E('div', { 'class': 'u60-band-group' }, union.map(function(n) { return makePill(i, n, false); })));
			var additions = !last.reason && minus(last.dms[i], union);
			if (additions && additions.length) {
				var hint = i ? '可新增的 5G 頻段（SA／NSA 共用）' :
					'可新增的 LTE 頻段';
				rowNodes.push(E('div', { 'class': 'u60-band-opts' }, [ line(hint) ].concat(
					additions.map(function(n) { return makePill(i, n, true); }))));
			}
			return E('div', {}, rowNodes);
		});
		dom.content(list, groups);
		dom.content(catalog, [ capabilityRows(next) ]);
		dom.content(legacy, [ legacyRows() ]);
		stamp.textContent = (recent(last.ts, BAND_TTL) ?
			(last.cached ? '快取' : '取樣') + ' ' + new Date(last.ts * 1000).toLocaleString() + '。' : '') +
			'綠色為觀測到的載波，不能取消。5G 數字為原有偏好 → 草稿數量。';
		paint(message || invalid || (L.hasViewPermission() === true ? note : '此帳號僅可查看。'));
	}
	function sample() {
		return page.fetchState().then(function(before) {
			var context = bandContext(before);
			return queryBands().then(function(r) {
				return page.fetchState().then(function(state) {
					if (!equal(context, bandContext(state))) throw new Error('context_changed');
					return { result: r, state: state };
				});
			});
		});
	}
	function reload() {
		if (busy) return;
		busy = true; paint('正在核對本機偏好…');
		return sample().then(function(x) { available = !!x.result; install(x.result, x.state); })
			.catch(function() { install(null, {}); }).finally(function() { busy = false; paint(); });
	}
	function review() {
		if (blocked() || !active() || !bandPlan(last, draft, live)) return;
		busy = true; paint('正向數據機核對偏好；尚未寫入。');
		var number = version;
		return sample().then(function(x) {
			var direct = bandSnapshot(x.result);
			if (version !== number || !canUse(x.state) || direct.reason ||
			    !equal(direct.rows, last.rows) || !equal(direct.dms, last.dms) || !equal(direct.modes, last.modes))
				return invalidate('資料不完整或 SIM、制式、偏好有變，未送出。請重新讀取。');
			if (direct.cached || direct.ts <= last.ts)
				return paint('仍在 30 秒快取期內，請稍後再按「核對並套用」。草稿已保留，不會自動送出。');
			var plan = bandPlan(direct, draft, liveCarriers(x.state.modem));
			if (!plan) return invalidate('載波或偏好已改變，未送出。請重新讀取。');
			var used = false;
			var confirm = button(plan.expanding ? '確認永久新增' : '確認永久縮減', 'save', function() {
				if (used || blocked() || !active() || version !== number) return;
				used = true; ui.hideModal();
				busy = true; paint('送出前最後核對中…');
				return page.fetchState().then(function(current) {
					if (number !== version || !canUse(current) || !recent(direct.ts, 12) ||
					    !equal(plan, bandPlan(direct, draft, liveCarriers(current.modem))))
						return invalidate('確認已逾時或狀態改變，未送出。請重新核對。');
					return send(plan, direct);
				}).catch(function() {
					invalidate('未能確認結果，請重新讀取。沒有自動重送。');
				}).finally(function() { if (!waiting) { busy = false; paint(); } });
			});
			ui.showModal('永久變更頻段偏好？', [
				line('可能短暫中斷連線，且重啟後仍有效。' + (plan.expanding ?
					'新增頻段會保留原有偏好。' :
					'移除後仍可從本機回報的頻段中重新選取。')),
				line(plan.added[1].length || plan.added[2].length ?
					'NR 能力不分 SA／NSA。新增的頻段會套用至兩個模式。' : '未變更的欄位不會送出。'),
				E('ul', {}, (plan.expanding ? plan.added : plan.removed).map(function(a, i) {
					return E('li', {}, [ BAND_ROWS[i].name + '：' + (a.length ?
						(plan.expanding ? '新增 ' : '移除 ') + bandLabel(a, BAND_ROWS[i].prefix) : '不變') ]);
				})),
				E('div', { 'class': 'right' }, [ button('取消', 'neutral', function() { used = true; ui.hideModal(); }), confirm ])
			]);
		}).catch(function() { invalidate('核對失敗，未送出。請重新讀取。'); })
			.finally(function() { busy = false; paint(); });
	}
	var waiting = false;
	function send(plan, direct) {
		version++;
		return fs.exec('/usr/bin/u60-ctl', [ 'set-bands' ].concat(plan.args)).then(function(res) {
			var ack;
			try { ack = JSON.parse((res && res.stdout) || '{}'); } catch (e) {}
			if (ack && ack.ok === false && ack.error === 'radio_busy') return invalidate(RADIO_BUSY);
			if (ack && ack.ok === false && typeof ack.error === 'string' && /^QMI protocol error/i.test(ack.error))
				return invalidate('數據機拒絕這次設定。請重新讀取確認偏好；不會自動重送。');
			if (!res || res.code !== 0 || !ack || ack.ok !== true)
				return invalidate('未取得有效受理回覆，結果未確認。請重新讀取；不會自動重送。');
			waiting = true;
			paint('數據機已受理，等待回讀。約 31 秒後只讀核對一次，請保持此頁開啟。');
			window.setTimeout(function() {
				if (!active()) return;
				return sample().then(function(x) {
					var readback = bandSnapshot(x.result);
					if (!canUse(x.state) || readback.reason || readback.cached || readback.ts < direct.ts + BAND_TTL ||
					    !equal(readback.dms, direct.dms) || !equal(readback.modes, direct.modes))
						return invalidate('回讀不完整、仍是快取或狀態改變，結果未確認。請重新讀取；不會重送。');
					if (!equal(readback.rows, draft))
						return invalidate('數據機已受理，但三欄回讀與送出偏好不符，未確認生效。請重新讀取；不會重送。');
					install(x.result, x.state, '已核對三欄 NAS 偏好。');
				}).catch(function() { invalidate('回讀失敗，結果未確認。不會自動重送。'); })
					.finally(function() { waiting = busy = false; paint(); });
			}, (BAND_TTL + 1) * 1000);
		});
	}
	section.appendChild(E('div', { 'class': 'u60-lk-sec-hdr' }, [
		E('div', { 'class': 'u60-lk-sec-title' }, [ '全頻段選擇' ]),
		refresh
	]));
	section.appendChild(line('清單依本機數據機回報顯示。'));
	section.appendChild(stamp);
	section.appendChild(E('div', { 'class': 'u60-band-actions' }, [ all, undo, common, local ]));
	section.appendChild(list);
	section.appendChild(E('div', { 'class': 'u60-band-actions' }, [ apply ]));
	section.appendChild(status);
	// Keep the native disclosure and focus intact across new samples.
	section.appendChild(E('div', { 'class': 'u60-band-rows' }, [
		E('details', { 'class': 'u60-band-fold' }, [
			E('summary', {}, [ '本機回報的全部能力（DMS，唯讀）' ]), catalog
		]),
		legacy
	]));
	install(result, st);
	return api;
}

function inferBandByRatArfcn(rat, arfcn) {
	var a = Number(arfcn || 0);
	if (!(a > 0)) return 0;
	if (rat === 'LTE') {
		if (a <= 599) return 1;
		if (a >= 1200 && a <= 1949) return 3;
		if (a >= 2400 && a <= 2649) return 5;
		if (a >= 2750 && a <= 3449) return 7;
		if (a >= 3450 && a <= 3799) return 8;
		if (a >= 6150 && a <= 6449) return 20;
		if (a >= 9210 && a <= 9659) return 28;
		if (a >= 36200 && a <= 36349) return 34;
		if (a >= 37750 && a <= 38249) return 38;
		if (a >= 38250 && a <= 38649) return 39;
		if (a >= 38650 && a <= 39649) return 40;
		if (a >= 39650 && a <= 41589) return 41;
		return 0;
	}
	if (a >= 123400 && a <= 130400) return 71;
	if (a >= 151600 && a <= 160600) return 28;
	if (a >= 160601 && a <= 164200) return 20;
	if (a >= 173800 && a <= 178800) return 5;
	if (a >= 185000 && a <= 192000) return 8;
	if (a >= 361000 && a <= 376000) return 3;
	if (a >= 422000 && a <= 434000) return 1;
	if (a >= 460000 && a <= 480000) return 40;
	if (a >= 499200 && a <= 537999) return 41;
	if (a >= 620000 && a <= 653333) return 78;
	if (a >= 653334 && a <= 680000) return 77;
	if (a >= 693334 && a <= 733333) return 79;
	return 0;
}

return view.extend({
	simPending: false,
	simTarget: '',

	fetchState: function() {
		return L.resolveDefault(fs.read('/tmp/u60-state.json'), '{}').then(function(raw) {
			try { return JSON.parse(raw || '{}'); }
			catch (e) { return {}; }
		});
	},

	fetchApnCfg: function() {
		return fs.exec('/usr/bin/u60-ctl', [ 'apn-get' ]).then(function(res) {
			try { return JSON.parse((res && res.stdout) || '{}') || {}; }
			catch (e) { return {}; }
		}).catch(function() { return {}; });
	},

	load: function() {
		var self = this;
		// rpcd enforces the dedicated read-only u60.bands ACL. A denial must
		// not hide the existing SIM, APN or PLMN controls on this route.
		var inventory = L.resolveDefault(queryBands(), null);
		return Promise.all([ inventory.then(function() { return self.fetchState(); }),
			this.fetchApnCfg(), inventory.then(Boolean), inventory ]);
	},

	buildOperatorSection: function() {
		var self = this;
		var writable = L.hasViewPermission();
		var statusEl = E('p', { 'class': 'u60-lk-sub', 'aria-live': 'polite' }, [
			'用于国际/港澳台漫游或边境多网覆盖场景下手动扫描并指定驻留运营商；若所选运营商拒绝注册，基带将自动回滚恢复原网络配置。'
		]);
		var stateEl = E('span', { 'style': 'font-size:12px;opacity:0.84;' });
		var choiceEl = E('select', {
			'class': 'cbi-input-select',
			'id': 'u60-operator-plmn',
			'style': 'width:100%;'
		}, [ E('option', { 'value': '' }, [ '请先点击「扫描周边运营商」获取可用基站列表' ]) ]);

		var scanBtn = E('button', { 'type': 'button', 'class': 'cbi-button cbi-button-neutral' }, [ '扫描周边运营商' ]);
		var lockBtn = E('button', { 'type': 'button', 'class': 'cbi-button cbi-button-save' }, [ '锁定所选运营商' ]);
		var autoBtn = E('button', { 'type': 'button', 'class': 'cbi-button cbi-button-neutral' }, [ '恢复自动选网' ]);
		var pending = false, loadedScan = '', expectedSlot = '', reported = '';

		function invoke(args) {
			return fs.exec('/usr/bin/u60-ctl', args).then(function(res) {
				return JSON.parse((res && res.stdout) || '{}');
			});
		}
		function currentSlot() {
			var latest = self.lastState || {};
			return (latest.modem || {}).current_sim || latest.current_sim || 'external';
		}
		function syncControls(busy) {
			scanBtn.disabled = autoBtn.disabled = choiceEl.disabled = !!(busy || !writable);
			lockBtn.disabled = !!(busy || !writable || !choiceEl.value || expectedSlot !== currentSlot());
		}
		function refreshPlmn() {
			return invoke([ 'plmn-scan', 'status' ]).then(function(found) {
				var job = found.selection || {}, slot = currentSlot();
				var busy = !!(pending || found.scanning || job.selecting || found.confirming);
				var serving = found.serving;
				var reportKey = [ job.ts, serving && serving.plmn, found.selection_mode ].join('/');
				self.operatorServing = serving || null;
				self.operatorChecking = !!(job.selecting || found.confirming);
				var heroName = document.getElementById('u60-lk-serving-name');
				if (heroName) heroName.textContent = self.servingNetworkLabel(self.lastState || {});

				var marker = [ found.ts, found.scanning, found.slot, slot, serving && serving.plmn ].join('/');
				if (marker !== loadedScan && !found.scanning) {
					loadedScan = marker;
					var selected = expectedSlot === slot ? choiceEl.value : '';
					expectedSlot = found.ok && (!found.slot || found.slot === slot) ? slot : '';
					var entries = expectedSlot && Array.isArray(found.items) ? found.items : [];
					dom.content(choiceEl, [ E('option', { 'value': '' }, [
						entries.length ? ('请选择目标运营商（共扫到 ' + entries.length + ' 个网络）') : '请先点击「扫描周边运营商」获取可用基站列表'
					]) ].concat(
						entries.filter(function(item) {
							return /^[0-9]{3}$/.test(item.mcc) && /^[0-9]{2,3}$/.test(item.mnc);
						}).map(function(item) {
							var plmn = item.mcc + item.mnc;
							var name = item.name ? (item.name + ' · ') : '';
							var ratTag = item.rat ? (' (' + item.rat + ')') : '';
							var note = item.forbidden ? ' [禁止注册]' : (item.current ? ' [当前驻留]' : '');
							var option = E('option', { 'value': plmn }, [ name + plmn + ratTag + note ]);
							option.disabled = !!item.forbidden;
							return option;
						})
					));
					if (selected) choiceEl.value = selected;
					if (found.ts && found.ok === false)
						statusEl.textContent = '运营商基站扫描未成功，请确认未开启飞行模式后重试。';
				}

				if (found.scanning) {
					statusEl.textContent = '⏳ 正在全频段扫描周边运营商基站（约需 15～45 秒，期间蜂窝数据短暂挂起，扫描结束后自动恢复）…';
				} else if (job.selecting || found.confirming) {
					statusEl.textContent = '⏳ 正在向所选运营商发起注册并等待 NAS 驻留确认（若被拒将自动回滚恢复原网络）…';
				} else if (job.ts && reported !== reportKey && (!job.slot || job.slot === slot)) {
					reported = reportKey;
					if (!job.ok) {
						statusEl.textContent = job.restored
							? '⚠ 目标运营商拒绝注册或选网超时，已自动回滚恢复原网络配置。'
							: '⚠ 无法确认选网结果，请点击「恢复自动选网」重试。';
					} else if (job.mode === 'auto') {
						statusEl.textContent = '✓ 已恢复自动选网模式。';
					} else if (serving && serving.plmn === job.plmn) {
						statusEl.textContent = '✓ 已成功锁定并驻留至 ' + (serving.name ? (serving.name + ' (' + job.plmn + ')') : job.plmn) + '。';
					} else {
						statusEl.textContent = '⚠ 尚未确认驻留于所选运营商，请稍候查看驻留状态。';
					}
				} else if (statusEl.textContent.indexOf('正在全频段扫描') >= 0) {
					statusEl.textContent = choiceEl.options.length > 1
						? '✓ 周边运营商扫描完成，可在下拉框中选择目标网络进行锁定。'
						: '扫描完成，未发现可用的运营商网络。';
				}

				var selectionMode = found.selection_mode;
				var modeLabel = selectionMode === 'manual' ? '手动锁网' :
					(selectionMode === 'auto' ? '自动选网' : '等待基带回报选网模式');
				if (!busy && job.ok && job.mode === 'manual' && selectionMode === 'auto')
					statusEl.textContent = '当前基带已恢复为自动选网模式。';
				var regTxt = serving ? [ serving.name, serving.plmn ].filter(Boolean).join(' · ') : '';
				stateEl.textContent = modeLabel + ' · ' +
					(regTxt ? ('当前驻留：' + regTxt) : (busy ? '正在确认驻网…' : '暂未驻留'));
				syncControls(busy);
			}).catch(function() {
				syncControls(pending);
			});
		}
		function submitPlmn(args, hintMsg) {
			pending = true;
			syncControls(true);
			if (hintMsg) toastInfo(hintMsg);
			return invoke(args).then(function(result) {
				if (!result || !result.ok) {
					var msg = (result && result.error === 'busy')
						? '当前正在执行扫描或选网操作，请稍候完成后再试'
						: '无法启动运营商选网操作';
					statusEl.textContent = '⚠ ' + msg;
					ui.addNotification(null, E('p', msg), 'warning');
				}
			}).catch(function() {
				statusEl.textContent = '⚠ 请求发送异常，无法启动操作。';
			}).finally(function() {
				pending = false;
				return refreshPlmn();
			});
		}

		scanBtn.addEventListener('click', function() {
			return submitPlmn([ 'plmn-scan' ], '已启动周边运营商扫描，请等待 15～45 秒...');
		});
		lockBtn.addEventListener('click', function() {
			var plmn = choiceEl.value;
			if (/^[0-9]{5,6}$/.test(plmn) && expectedSlot === currentSlot())
				return submitPlmn([ 'plmn-select', 'manual', plmn.slice(0, 3), plmn.slice(3), expectedSlot ],
					'正在锁定运营商 ' + plmn + ' 并验证驻留...');
		});
		autoBtn.addEventListener('click', function() {
			return submitPlmn([ 'plmn-select', 'auto', '', '', currentSlot() ], '正在恢复自动选网模式...');
		});
		choiceEl.addEventListener('change', function() { syncControls(false); });
		syncControls(true);
		poll.add(refreshPlmn, 3);

		return E('div', { 'class': 'cbi-section u60-lk-sec', 'id': 'u60-operator-lock' }, [
			E('div', { 'class': 'u60-lk-sec-hdr' }, [
				E('div', { 'class': 'u60-lk-sec-title' }, [ '运营商搜索与手动锁定 (PLMN)' ]),
				stateEl
			]),
			E('div', { 'class': 'u60-form-grid' }, [
				E('div', {}, [
					E('label', { 'style': 'display:block;font-size:12px;margin-bottom:6px;font-weight:600;' }, [ '周边可用运营商 (MCC / MNC)' ]),
					choiceEl
				]),
				E('div', { 'style': 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;' }, [ scanBtn, lockBtn, autoBtn ])
			]),
			statusEl
		]);
	},

	servingNetworkLabel: function(st) {
		var m = (st && st.modem) || {};
		if (st && st.airplane_mode) return '蜂窝射频已关闭';
		if (this.operatorChecking) return '正在确认驻网…';
		if (m.operator_zh) return m.operator_zh;
		if (this.operatorServing) return this.operatorServing.name || this.operatorServing.plmn;
		if (m.registered) return m.serving_name || m.registered_plmn || m.plmn || '已注册';
		return '搜索网络中';
	},

	buildHeroContent: function(st) {
		var self = this;
		var m = st.modem || {};
		var cl = m.cell_lock || {};
		var airMode = !!st.airplane_mode;
		var hasIntSim = !!(m.has_internal_sim || st.has_internal_sim);
		var curSim = m.current_sim || st.current_sim || 'external';
		var rsrp = Number(m.rsrp != null ? m.rsrp : -110);
		var ratCol = airMode ? '#f59e0b' : (!m.registered ? '#64748b' : ((rsrp >= -85) ? '#10b981' : ((rsrp >= -100) ? '#3b82f6' : '#f59e0b')));

		var netTitle = this.servingNetworkLabel(st);
		var badges = [
			E('span', {
				'style': 'padding:4px 12px;border-radius:999px;font-weight:700;font-size:12.5px;color:#fff;background:' + ratCol
			}, [ airMode ? '飞行模式' : (m.rat || '5G') ]),
			E('span', { 'id': 'u60-lk-serving-name', 'style': 'font-size:20px;font-weight:800;' }, [ netTitle ])
		];
		if (!airMode && m.spn && netTitle.indexOf(m.spn) < 0) {
			badges.push(E('span', {
				'style': 'padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;background:rgba(148,163,184,0.14);border:1px solid rgba(148,163,184,0.32);'
			}, [ 'SIM 品牌：' + m.spn ]));
		}

		if (hasIntSim) {
			var simTxt = self.simPending
				? ('正在切换至' + (self.simTarget === 'internal' ? '内置贴片卡' : '外插实体卡') + '…')
				: (curSim === 'internal' ? '当前数据卡：内置贴片卡' : '当前数据卡：外插实体卡');
			badges.push(E('span', {
				'style': 'padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700;background:rgba(59,130,246,0.16);border:1px solid rgba(59,130,246,0.4);'
			}, [ simTxt ]));
		}
		if (cl.nr_locked || cl.lte_locked) {
			badges.push(E('span', {
				'style': 'padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700;background:#f59e0b;color:#fff;'
			}, [ cl.nr_locked ? ('已锁 NR PCI ' + cl.nr_pci) : ('已锁 LTE PCI ' + cl.lte_pci) ]));
		}

		return [
			E('div', { 'style': 'display:flex;flex-direction:column;gap:6px;' }, [
				E('div', { 'style': 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;' }, badges),
				E('div', { 'style': 'font-size:13px;opacity:0.84;' }, [
					'主载波 ', E('b', {}, [ airMode ? '--' : (m.band || '--') ]),
					' · 聚合带宽 ', E('b', {}, [ airMode ? '--' : ((m.bandwidth_mhz || 0) + ' MHz') ]),
					' · PCI ', E('b', {}, [ (!airMode && m.registered && m.pci != null) ? String(m.pci) : '--' ]),
					' · ARFCN ', E('b', {}, [ (!airMode && m.registered && m.arfcn != null) ? String(m.arfcn) : '--' ]),
					(m.rsrp != null && !airMode && m.registered)
						? E('span', {}, [ ' · RSRP ', E('b', {}, [ m.rsrp + ' dBm' ]), ' / SINR ', E('b', {}, [ (m.sinr != null ? m.sinr : '--') + ' dB' ]) ])
						: ''
				])
			])
		];
	},

	buildSimSectionContent: function(st) {
		var self = this;
		var m = st.modem || {};
		var hasIntSim = !!(m.has_internal_sim || st.has_internal_sim);
		if (!hasIntSim) return null;

		var hasExtSim = (m.has_external_sim != null) ? !!m.has_external_sim : (st.has_external_sim !== false);
		var curSim = self.simPending ? self.simTarget : (m.current_sim || st.current_sim || 'external');
		var airMode = !!st.airplane_mode;
		var iccidTail = (m.iccid && m.iccid.length >= 6) ? ('尾号 ' + m.iccid.slice(-6)) : '';

		var slots = [
			{
				key: 'external',
				title: '外插实体卡',
				sub: !hasExtSim
					? '物理卡槽 1 · 未检测到外插卡'
					: (curSim === 'external'
						? ('物理卡槽 1 · ' + (m.operator_zh || '当前数据卡') + (iccidTail ? ' · ' + iccidTail : ''))
						: '物理卡槽 1 · 已在位，点击切换为主数据卡'),
				avail: hasExtSim
			},
			{
				key: 'internal',
				title: '内置贴片卡',
				sub: curSim === 'internal'
					? ('主板内置卡槽 2 · ' + (m.operator_zh || '当前数据卡') + (iccidTail ? ' · ' + iccidTail : ''))
					: '主板内置卡槽 2 · 贴片卡在位，点击切换为主数据卡',
				avail: true
			}
		];

		var grid = E('div', { 'class': 'u60-sim-grid' });
		slots.forEach(function(item) {
			var isAct = (curSim === item.key);
			var disabled = !!(self.simPending || !item.avail || airMode);
			var badgeTxt = (self.simPending && self.simTarget === item.key)
				? '正在切卡重拨…'
				: (!item.avail ? '未插卡' : (isAct ? '当前使用' : '点击切换'));
			var badgeStyle = isAct
				? 'padding:4px 11px;border-radius:999px;font-size:12px;font-weight:700;background:#2563eb;color:#fff;white-space:nowrap;'
				: 'padding:4px 11px;border-radius:999px;font-size:12px;font-weight:600;background:rgba(148,163,184,0.18);white-space:nowrap;';

			var card = E('div', {
				'role': 'button',
				'tabindex': disabled ? '-1' : '0',
				'class': 'u60-sim-card' + (isAct ? ' is-active' : '') + (disabled ? ' is-disabled' : ''),
				'click': function() {
					if (disabled || isAct) return;
					ui.showModal('切换当前蜂窝数据卡？', [
						E('p', {}, [ '即将切换至「' + item.title + '」，切换期间蜂窝网络连接会短暂中断数秒并自动重新拨号。' ]),
						E('div', { 'class': 'right', 'style': 'display:flex;justify-content:flex-end;gap:8px;' }, [
							E('button', { 'class': 'btn', 'click': ui.hideModal }, [ '取消' ]),
							E('button', {
								'class': 'btn cbi-button-action important',
								'click': function() {
									ui.hideModal();
									if (self.bandPanel) self.bandPanel.invalidate();
									self.simPending = true;
									self.simTarget = item.key;
									self.updateLiveRegions(st);
									toastInfo('正在切换至' + item.title + '并重新拨号...');
									return fs.exec('/usr/bin/u60-ctl', [ 'set-sim', item.key ]).then(function(res) {
										var j = {};
										try { j = JSON.parse((res && res.stdout) || '{}'); } catch (e) {}
										if (!j.ok) {
											throw new Error(j.error || (res && res.stderr) || '切换指令未确认');
										}
										toastInfo('已切换至' + item.title + '，正在等待网络注册...');
										window.setTimeout(function() {
											self.simPending = false;
											self.refreshAllFromState(false);
										}, 3500);
									}).catch(function(err) {
										self.simPending = false;
										self.simTarget = '';
										self.refreshAllFromState(false);
										ui.addNotification(null, E('p', '切换 SIM 卡失败：' + (err && err.message ? err.message : err)), 'warning');
									});
								}
							}, [ '确认切换' ])
						])
					]);
				}
			}, [
				E('div', { 'style': 'display:flex;flex-direction:column;gap:4px;' }, [
					E('div', { 'style': 'font-size:15px;font-weight:700;' }, [ item.title ]),
					E('div', { 'style': 'font-size:12px;opacity:0.78;line-height:1.4;' }, [ item.sub ])
				]),
				E('span', { 'style': badgeStyle }, [ badgeTxt ])
			]);
			grid.appendChild(card);
		});

		return [
			E('div', { 'class': 'u60-lk-sec-hdr' }, [
				E('div', { 'class': 'u60-lk-sec-title' }, [ '双卡数据切换' ]),
				E('span', { 'style': 'font-size:12px;opacity:0.7;' }, [ '切换选择将持久保存，重启后自动保持当前数据卡' ])
			]),
			grid
		];
	},

	buildCarrierQuickFill: function(m) {
		if (!Array.isArray(m.carriers) || m.carriers.length === 0) return E('span');
		var pillItems = [];
		var self = this;
		m.carriers.forEach(function(cc, idx) {
			if (!cc || !cc.arfcn || cc.pci == null) return;
			var isNr = String(cc.rat || '').toLowerCase().indexOf('5g') >= 0 || Number(cc.arfcn) >= 100000;
			var cRat = isNr ? 'NR5G' : 'LTE';
			var cScs = isNr ? ((Number(cc.arfcn) < 460000) ? '15' : '30') : '15';
			var role = (idx === 0) ? '主载波 PCC' : ('辅载波 SCC' + idx);
			var bwTxt = cc.bandwidth_mhz ? (' · ' + cc.bandwidth_mhz + 'MHz') : '';
			pillItems.push(E('span', {
				'role': 'button',
				'tabindex': '0',
				'class': 'u60-carrier-chip',
				'click': function() {
					var ratEl = document.getElementById('u60-lock-rat');
					var pciEl = document.getElementById('u60-lock-pci');
					var arEl  = document.getElementById('u60-lock-arfcn');
					var scsEl = document.getElementById('u60-lock-scs');
					if (ratEl) ratEl.value = cRat;
					if (pciEl) pciEl.value = String(cc.pci);
					if (arEl)  arEl.value  = String(cc.arfcn);
					if (scsEl) scsEl.value = cScs;
					self.updateArfcnPreview();
				}
			}, [ role + ' · ' + (cc.band || '--') + bwTxt + ' · PCI ' + cc.pci + ' · ' + cc.arfcn ]));
		});
		if (pillItems.length === 0) return E('span');
		return E('div', { 'style': 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;' },
			[ E('span', { 'style': 'font-size:12.5px;opacity:0.75;font-weight:600;' }, [ '点击快速填入当前载波：' ]) ].concat(pillItems));
	},

	buildCellLockBanner: function(st) {
		var self = this;
		var m = st.modem || {};
		var cl = m.cell_lock || {};
		if (!cl.nr_locked && !cl.lte_locked) return E('span');
		var desc = cl.nr_locked
			? ('当前已启用 5G NR 物理小区锁定：PCI ' + cl.nr_pci + ' · 频点 ' + cl.nr_arfcn + ' · SCS ' + (cl.nr_scs || 30) + ' kHz')
			: ('当前已启用 4G LTE 物理小区锁定：PCI ' + cl.lte_pci + ' · 频点 ' + cl.lte_earfcn);
		return E('div', { 'class': 'u60-lock-alert' }, [
			E('span', { 'style': 'font-weight:700;' }, [ desc ]),
			E('button', {
				'type': 'button',
				'class': 'cbi-button cbi-button-reset',
				'click': function() { return self.doUnlockCell(cl); }
			}, [ '立即解除锁定' ])
		]);
	},

	doUnlockCell: function(cl) {
		var self = this;
		toastInfo('正在发送解除物理小区锁定指令...');
		var waitMs = (cl && cl.lte_locked) ? 4500 : 2500;
		if (self.bandPanel) self.bandPanel.invalidate();
		return fs.exec('/usr/bin/u60-ctl', [ 'unlock-cell' ]).then(function(res) {
			parseExecJson(res, '解除物理小区锁定未获确认');
			toastInfo('已受理解除小区锁定指令，正在等待基带刷新驻留状态...');
			window.setTimeout(function() {
				fs.exec('/usr/bin/u60-ctl', [ 'refresh' ]).finally(function() {
					self.refreshAllFromState(true);
				});
			}, waitMs);
		}).catch(function(err) {
			ui.addNotification(null, E('p', '解除小区锁定失败：' + (err && err.message ? err.message : err)), 'danger');
		});
	},

	updateArfcnPreview: function() {
		var arEl = document.getElementById('u60-lock-arfcn');
		var ratEl = document.getElementById('u60-lock-rat');
		var scsEl = document.getElementById('u60-lock-scs');
		var hintEl = document.getElementById('u60-lock-band-hint');
		if (!arEl || !ratEl || !scsEl) return;
		var v = Number(arEl.value || 0);
		if (v > 0 && v < 100000) {
			ratEl.value = 'LTE';
		} else if (v >= 100000) {
			ratEl.value = 'NR5G';
			scsEl.value = (v < 460000) ? '15' : '30';
		}
		if (hintEl) {
			var b = inferBandByRatArfcn(ratEl.value, v);
			hintEl.textContent = (v > 0 && b > 0)
				? ('自动识别频段：' + (ratEl.value === 'LTE' ? ('4G B' + b) : ('5G n' + b + ' · SCS ' + scsEl.value + ' kHz')))
				: '输入频点后将自动推断所属 4G/5G 频段与子载波间隔';
		}
	},

	updateLiveRegions: function(st) {
		var m = st.modem || {};
		var hasIntSim = !!(m.has_internal_sim || st.has_internal_sim);

		var h2El = document.getElementById('u60-lk-h2');
		if (h2El) {
			h2El.textContent = hasIntSim
				? '双卡切换 · 网络制式 · 频段与小区锁定'
				: '网络制式 · 频段锁定 · 小区锁定';
		}

		var heroEl = document.getElementById('u60-lk-hero');
		if (heroEl) dom.content(heroEl, this.buildHeroContent(st));

		var simHost = document.getElementById('u60-lk-sim-host');
		if (simHost) {
			var simContent = this.buildSimSectionContent(st);
			if (simContent) {
				simHost.style.display = '';
				dom.content(simHost, simContent);
			} else {
				simHost.style.display = 'none';
				dom.content(simHost, []);
			}
		}

		var curMode = m.mode_pref || 'auto';
		document.querySelectorAll('.u60-mode-card').forEach(function(card) {
			var isCur = (card.getAttribute('data-mode') === curMode);
			card.classList.toggle('is-active', isCur);
			var tag = card.querySelector('.u60-mode-tag');
			if (tag) tag.style.display = isCur ? 'inline-block' : 'none';
		});

		if (this.bandPanel) this.bandPanel.observe(st);

		var apnLiveEl = document.getElementById('u60-apn-live-meta');
		if (apnLiveEl) {
			var curPdp = normPdpType(m.cfg_pdp || st.cfg_pdp || 'IPV4V6');
			apnLiveEl.textContent = (m.data_apn || m.dnn || '自动默认') + ' · ' + pdpLabelZh(curPdp);
		}

		var lockBanner = document.getElementById('u60-lk-cell-banner');
		if (lockBanner) dom.content(lockBanner, this.buildCellLockBanner(st));

		var carrierHost = document.getElementById('u60-lk-carriers');
		if (carrierHost) dom.content(carrierHost, this.buildCarrierQuickFill(m));
	},

	refreshAllFromState: function(syncBandSelection) {
		var self = this;
		return this.fetchState().then(function(st) {
			self.lastState = st;
			self.updateLiveRegions(st);
			if (syncBandSelection && self.bandPanel) self.bandPanel.invalidate();
		});
	},

	render: function(loadData) {
		var self = this;
		var st = Array.isArray(loadData) ? (loadData[0] || {}) : (loadData || {});
		var apnCfg = Array.isArray(loadData) ? (loadData[1] || {}) : {};
		this.lastState = st;
		this.apnHasPassword = !!apnCfg.has_password;
		var m = st.modem || {};
		var cl = m.cell_lock || {};
		var curMode = m.mode_pref || 'auto';
		var hasIntSim = !!(m.has_internal_sim || st.has_internal_sim);

		var body = E('div', { 'class': 'u60-lk-body' }, [
			E('div', { 'id': 'u60-lk-hero', 'class': 'u60-lk-hero' }, this.buildHeroContent(st))
		]);

		/* First child of div.cbi-map MUST be <h2> so Argon Theme renders it cleanly in the top header banner! */
		var root = E('div', { 'id': 'u60-locks-root', 'class': 'cbi-map' }, [
			E('h2', { 'id': 'u60-lk-h2' }, [
				hasIntSim ? '双卡切换 · 网络制式 · 频段与小区锁定' : '网络制式 · 频段锁定 · 小区锁定'
			]),
			E('style', {}, [ LOCKS_CSS ]),
			body
		]);

		// 0. Conditional Dual-SIM Selector (Hidden automatically when device has no internal SIM)
		var simContent = this.buildSimSectionContent(st);
		var simSec = E('div', {
			'id': 'u60-lk-sim-host',
			'class': 'cbi-section u60-lk-sec',
			'style': hasIntSim ? '' : 'display:none !important;'
		}, simContent || []);
		body.appendChild(simSec);

		// 1. Network RAT Mode Selection
		var modeSec = E('div', { 'class': 'cbi-section u60-lk-sec' }, [
			E('div', { 'class': 'u60-lk-sec-hdr' }, [
				E('div', { 'class': 'u60-lk-sec-title' }, [ '首选网络制式 (RAT)' ]),
				E('span', { 'style': 'font-size:12px;opacity:0.7;' }, [ '切换制式后基带将在数秒内重新驻留恢复连接' ])
			])
		]);
		var modeModes = [
			[ '5g_4g',   '5G / 4G 自动切换',       '推荐 · 屏蔽废弃 3G 防弱网掉线假死' ],
			[ 'auto',    '全制式含 3G (5G/4G/3G)', '国际漫游或老旧 3G 网络兼容' ],
			[ '5g_sa',   '仅 5G SA 独立组网',      '强制驻留纯 5G 核心网，拒绝回落 4G' ],
			[ '4g_only', '仅 4G LTE 网络',         '无 5G 覆盖区域降低基带搜网功耗' ]
		];
		var modeGrid = E('div', { 'class': 'u60-mode-grid' });
		modeModes.forEach(function(item) {
			var isCur = (curMode === item[0]);
			modeGrid.appendChild(E('div', {
				'role': 'button',
				'tabindex': '0',
				'class': 'u60-mode-card' + (isCur ? ' is-active' : ''),
				'data-mode': item[0],
				'click': function() {
					toastInfo('正在切换网络制式：' + item[1] + '...');
					if (self.bandPanel) self.bandPanel.invalidate();
					return fs.exec('/usr/bin/u60-ctl', [ 'set-mode', item[0] ]).then(function(res) {
						var reply = JSON.parse((res && res.stdout) || '{}');
						if (!res || res.code !== 0 || !reply.ok)
							throw new Error(reply.error || '基带未接受制式设置');
						toastInfo('网络制式已更新为 ' + item[1]);
						window.setTimeout(function() { self.refreshAllFromState(false); }, 1200);
					}).catch(function(err) {
						ui.addNotification(null, E('p', '网络制式设置失败：' + (err && err.message ? err.message : err)), 'warning');
					});
				}
			}, [
				E('div', { 'style': 'display:flex;justify-content:space-between;align-items:center;gap:8px;' }, [
					E('span', { 'style': 'font-weight:700;font-size:14px;line-height:1.3;' }, [ item[1] ]),
					E('span', {
						'class': 'u60-mode-tag',
						'style': 'display:' + (isCur ? 'inline-block' : 'none') + ';padding:2px 9px;border-radius:999px;font-size:11px;font-weight:700;background:#2563eb;color:#fff;white-space:nowrap;'
					}, [ '当前生效' ])
				]),
				E('div', { 'style': 'font-size:12px;opacity:0.75;line-height:1.45;' }, [ item[2] ])
			]));
		});
		modeSec.appendChild(modeGrid);
		body.appendChild(modeSec);
		body.appendChild(this.buildOperatorSection());

		// 1.5 APN Access Point & PDP / PDU Bearer Protocol Stack
		var initApnMode = (apnCfg.mode || m.apn_mode || st.apn_mode || 'auto') === 'manual' ? 'manual' : 'auto';
		var initApnVal  = String(apnCfg.apn != null ? apnCfg.apn : (m.cfg_apn || st.cfg_apn || ''));
		var initPdpVal  = normPdpType(apnCfg.pdp_type || m.cfg_pdp || st.cfg_pdp || 'IPV4V6');
		var initAuthVal = String(apnCfg.auth || 'NONE').toUpperCase();
		if (initAuthVal !== 'PAP' && initAuthVal !== 'CHAP' && initAuthVal !== 'BOTH') initAuthVal = 'NONE';
		var initUserVal = String(apnCfg.username || '');
		var livePdpZh   = pdpLabelZh(initPdpVal);

		var apnPresets = [
			[ '',      '自动默认 (随卡匹配)' ],
			[ 'cmnet', '移动 cmnet' ],
			[ '3gnet', '联通 3gnet' ],
			[ 'ctnet', '电信 ctnet' ],
			[ 'cbnet', '广电 cbnet' ],
			[ 'cmiot', '物联卡 cmiot' ]
		];

		var syncApnUi = function() {
			var modeEl = document.getElementById('u60-apn-mode');
			var nameEl = document.getElementById('u60-apn-name');
			var authEl = document.getElementById('u60-apn-auth');
			var authRow = document.getElementById('u60-apn-auth-row');
			var md = modeEl ? modeEl.value : 'auto';
			var nm = nameEl ? nameEl.value.trim().toLowerCase() : '';
			if (nameEl) {
				nameEl.placeholder = (md === 'auto') ? '自动匹配当前运营商默认 APN' : '例如 cmnet / 3gnet / ctnet / 专网 APN';
			}
			if (authRow && authEl) {
				authRow.style.display = (authEl.value === 'NONE') ? 'none' : '';
			}
			document.querySelectorAll('.u60-apn-preset').forEach(function(chip) {
				var pv = chip.getAttribute('data-apn') || '';
				var on = (pv === '') ? (md === 'auto') : (md === 'manual' && nm === pv);
				chip.classList.toggle('is-active', on);
			});
		};

		var presetRow = E('div', { 'style': 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;' }, [
			E('span', { 'style': 'font-size:12.5px;opacity:0.75;font-weight:600;' }, [ '快捷预设：' ])
		]);
		apnPresets.forEach(function(pr) {
			var pv = pr[0];
			var isAct = (pv === '') ? (initApnMode === 'auto') : (initApnMode === 'manual' && initApnVal.toLowerCase() === pv);
			presetRow.appendChild(E('span', {
				'role': 'button',
				'tabindex': '0',
				'class': 'u60-carrier-chip u60-apn-preset' + (isAct ? ' is-active' : ''),
				'data-apn': pv,
				'click': function() {
					var modeEl = document.getElementById('u60-apn-mode');
					var nameEl = document.getElementById('u60-apn-name');
					if (pv === '') {
						if (modeEl) modeEl.value = 'auto';
						if (nameEl) nameEl.value = '';
					} else {
						if (modeEl) modeEl.value = 'manual';
						if (nameEl) nameEl.value = pv;
					}
					syncApnUi();
				}
			}, [ pr[1] ]));
		});

		var submitApnConfig = function(payload, msgStart) {
			toastInfo(msgStart || '正在保存 APN 与 PDP 承载配置并重拨蜂窝网络...');
			return fs.exec('/usr/bin/u60-ctl', [ 'apn-set', JSON.stringify(payload) ]).then(function(res) {
				var j = {};
				try { j = JSON.parse((res && res.stdout) || '{}'); } catch (e) {}
				if (j && j.ok) {
					self.apnHasPassword = !!j.has_password;
					var passEl = document.getElementById('u60-apn-pass');
					if (passEl) {
						passEl.value = '';
						passEl.placeholder = self.apnHasPassword ? '已保存密码（留空保持不变）' : '无密码可留空';
					}
					var pdpTxt = pdpLabelZh(j.pdp_type);
					var apnTxt = (j.mode === 'manual' && j.apn) ? j.apn : '自动默认';
					if (j.profile_sync === 'session_only' && j.mode === 'manual' && j.pdp_type !== 'Ethernet') {
						toastInfo('已保存拨号 APN；未确认可安全写入的默认数据配置，未修改基带 CID。');
					} else if (j.apply === 'unchanged') {
						toastInfo('APN 与承载配置未变更，保持当前连接无需重拨');
					} else if (j.apply === 'deferred') {
						toastInfo('APN [' + apnTxt + '] 已保存，将在恢复移动数据后自动应用');
					} else {
						toastInfo('已应用 APN [' + apnTxt + '] · 承载协议 [' + pdpTxt + ']，正在重新拨号...');
						window.setTimeout(function() { self.refreshAllFromState(false); }, 3200);
					}
				} else {
					ui.addNotification(null, E('p', 'APN / PDP 配置保存失败：' + ((j && j.error) || (res && res.stderr) || '')), 'warning');
				}
			}).catch(function(err) {
				ui.addNotification(null, E('p', 'APN / PDP 请求异常：' + (err && err.message ? err.message : err)), 'danger');
			});
		};

		var apnSec = E('div', { 'class': 'cbi-section u60-lk-sec' }, [
			E('div', { 'class': 'u60-lk-sec-hdr' }, [
				E('div', { 'class': 'u60-lk-sec-title' }, [ 'APN 接入点与 PDP 承载协议' ]),
				E('span', { 'style': 'font-size:12px;opacity:0.84;' }, [
					'当前生效：',
					E('b', { 'id': 'u60-apn-live-meta' }, [ (m.data_apn || apnCfg.live_apn || m.dnn || '自动默认') + ' · ' + livePdpZh ])
				])
			]),
			presetRow,
			E('div', { 'class': 'u60-form-grid' }, [
				E('div', {}, [
					E('label', { 'style': 'display:block;font-size:12px;margin-bottom:6px;font-weight:600;' }, [ 'APN 匹配模式' ]),
					E('select', {
						'id': 'u60-apn-mode',
						'class': 'cbi-input-select',
						'style': 'width:100%;',
						'change': function() {
							var nameEl = document.getElementById('u60-apn-name');
							if (this.value === 'auto' && nameEl) nameEl.value = '';
							syncApnUi();
						}
					}, [
						E('option', { 'value': 'auto',   'selected': initApnMode === 'auto'   ? '' : null }, [ '自动默认 (随 SIM 卡匹配)' ]),
						E('option', { 'value': 'manual', 'selected': initApnMode === 'manual' ? '' : null }, [ '手动指定自定义 APN' ])
					])
				]),
				E('div', {}, [
					E('label', { 'style': 'display:block;font-size:12px;margin-bottom:6px;font-weight:600;' }, [ '接入点名称 (APN)' ]),
					E('input', {
						'id': 'u60-apn-name',
						'type': 'text',
						'class': 'cbi-input-text',
						'style': 'width:100%;',
						'placeholder': initApnMode === 'auto' ? '自动匹配当前运营商默认 APN' : '例如 cmnet / 3gnet / ctnet / 专网 APN',
						'value': initApnMode === 'manual' ? initApnVal : '',
						'input': function() {
							var modeEl = document.getElementById('u60-apn-mode');
							if (this.value.trim() !== '' && modeEl && modeEl.value !== 'manual') {
								modeEl.value = 'manual';
							}
							syncApnUi();
						}
					})
				]),
				E('div', {}, [
					E('label', { 'style': 'display:block;font-size:12px;margin-bottom:6px;font-weight:600;' }, [ 'PDP 承载协议栈' ]),
					E('select', {
						'id': 'u60-apn-pdp',
						'class': 'cbi-input-select',
						'style': 'width:100%;'
					}, [
						E('option', { 'value': 'IPV4V6',   'selected': initPdpVal === 'IPV4V6'   ? '' : null }, [ 'IPv4 / IPv6 双栈 (推荐)' ]),
						E('option', { 'value': 'IP',       'selected': initPdpVal === 'IP'       ? '' : null }, [ '仅 IPv4 (单栈)' ]),
						E('option', { 'value': 'IPV6',     'selected': initPdpVal === 'IPV6'     ? '' : null }, [ '仅 IPv6 (单栈)' ]),
						E('option', { 'value': 'Ethernet', 'selected': initPdpVal === 'Ethernet' ? '' : null }, [ 'Ethernet (5G 二层以太网承载)' ])
					])
				]),
				E('div', {}, [
					E('label', { 'style': 'display:block;font-size:12px;margin-bottom:6px;font-weight:600;' }, [ '专网鉴权方式' ]),
					E('select', {
						'id': 'u60-apn-auth',
						'class': 'cbi-input-select',
						'style': 'width:100%;',
						'change': syncApnUi
					}, [
						E('option', { 'value': 'NONE', 'selected': initAuthVal === 'NONE' ? '' : null }, [ '无鉴权 (NONE · 常规手机卡)' ]),
						E('option', { 'value': 'PAP',  'selected': initAuthVal === 'PAP'  ? '' : null }, [ 'PAP 鉴权' ]),
						E('option', { 'value': 'CHAP', 'selected': initAuthVal === 'CHAP' ? '' : null }, [ 'CHAP 鉴权' ]),
						E('option', { 'value': 'BOTH', 'selected': initAuthVal === 'BOTH' ? '' : null }, [ 'PAP / CHAP 自动' ])
					])
				])
			]),
			E('div', {
				'id': 'u60-apn-auth-row',
				'class': 'u60-form-grid',
				'style': (initAuthVal === 'NONE') ? 'display:none;' : ''
			}, [
				E('div', {}, [
					E('label', { 'style': 'display:block;font-size:12px;margin-bottom:6px;font-weight:600;' }, [ '鉴权用户名 (Username)' ]),
					E('input', {
						'id': 'u60-apn-user',
						'type': 'text',
						'class': 'cbi-input-text',
						'style': 'width:100%;',
						'placeholder': '专网 / 物联卡 APN 用户名',
						'value': initUserVal
					})
				]),
				E('div', {}, [
					E('label', { 'style': 'display:block;font-size:12px;margin-bottom:6px;font-weight:600;' }, [ '鉴权密码 (Password)' ]),
					E('input', {
						'id': 'u60-apn-pass',
						'type': 'password',
						'class': 'cbi-input-text',
						'style': 'width:100%;',
						'placeholder': this.apnHasPassword ? '已保存密码（留空保持不变）' : '专网 / 物联卡 APN 密码',
						'value': ''
					})
				])
			]),
			E('div', { 'style': 'display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:4px;' }, [
				E('button', {
					'type': 'button',
					'class': 'cbi-button cbi-button-save',
					'click': function() {
						var mode = document.getElementById('u60-apn-mode').value;
						var apn  = document.getElementById('u60-apn-name').value.trim();
						var pdp  = document.getElementById('u60-apn-pdp').value;
						var auth = document.getElementById('u60-apn-auth').value;
						var user = document.getElementById('u60-apn-user').value.trim();
						var pass = document.getElementById('u60-apn-pass').value;
						if (mode === 'manual' && !apn) {
							ui.addNotification(null, E('p', '手动指定模式下请填写接入点名称 (APN)，或切换回自动默认'), 'warning');
							return;
						}
						if (apn && !/^[A-Za-z0-9._-]+$/.test(apn)) {
							ui.addNotification(null, E('p', 'APN 名称仅允许包含字母、数字、点 (.)、下划线 (_) 与连字符 (-)'), 'warning');
							return;
						}
						return submitApnConfig({
							mode: mode,
							apn: (mode === 'manual') ? apn : '',
							pdp_type: pdp,
							auth: auth,
							username: (auth === 'NONE') ? '' : user,
							password: (auth === 'NONE') ? '' : pass,
							keep_password: (auth !== 'NONE' && pass === '' && self.apnHasPassword)
						});
					}
				}, [ '应用 APN 与承载配置' ]),
				E('button', {
					'type': 'button',
					'class': 'cbi-button cbi-button-neutral',
					'click': function() {
						document.getElementById('u60-apn-mode').value = 'auto';
						document.getElementById('u60-apn-name').value = '';
						document.getElementById('u60-apn-pdp').value  = 'IPV4V6';
						document.getElementById('u60-apn-auth').value = 'NONE';
						document.getElementById('u60-apn-user').value = '';
						document.getElementById('u60-apn-pass').value = '';
						syncApnUi();
						return submitApnConfig({
							mode: 'auto',
							apn: '',
							pdp_type: 'IPV4V6',
							auth: 'NONE',
							username: '',
							password: ''
						}, '正在恢复默认自动 APN 与 IPv4/IPv6 双栈承载...');
					}
				}, [ '恢复默认自动双栈' ])
			]),
			E('p', { 'class': 'u60-lk-sub' }, [
				'修改 APN 或 PDP 承载协议栈后，蜂窝数据会话将自动重拨生效；支持 IPv4/IPv6 双栈、单栈以及 3GPP 5G SA 二层 Ethernet PDU 会话承载 (rmnet_eth0)。'
			])
		]);
		body.appendChild(apnSec);

		// 2. Preserve each independent, modem-reported NAS preference.
		this.bandPanel = bandEditor(this, Array.isArray(loadData) && loadData[2] === true,
			Array.isArray(loadData) ? loadData[3] : null, st);
		body.appendChild(this.bandPanel.root);

		// 3. Physical Cell Lock (PCI + ARFCN)
		var defRat = cl.lte_locked ? 'LTE' : (cl.nr_locked ? 'NR5G' : (String(m.rat || '').indexOf('4G') >= 0 ? 'LTE' : 'NR5G'));
		var initArfcn = cl.nr_locked ? Number(cl.nr_arfcn || 0) : (cl.lte_locked ? Number(cl.lte_earfcn || 0) : Number(m.arfcn || 0));
		var defScs = cl.nr_locked ? Number(cl.nr_scs || 30) : ((initArfcn >= 100000 && initArfcn < 460000) ? 15 : 30);
		var initBand = inferBandByRatArfcn(defRat, initArfcn);

		var cellSec = E('div', { 'class': 'cbi-section u60-lk-sec' }, [
			E('div', { 'class': 'u60-lk-sec-hdr' }, [
				E('div', { 'class': 'u60-lk-sec-title' }, [ '物理小区锁定 (PCI + ARFCN)' ]),
				E('span', { 'id': 'u60-lock-band-hint', 'style': 'font-size:12px;opacity:0.75;' }, [
					(initArfcn > 0 && initBand > 0)
						? ('自动识别频段：' + (defRat === 'LTE' ? ('4G B' + initBand) : ('5G n' + initBand + ' · SCS ' + defScs + ' kHz')))
						: '输入频点后将自动推断所属 4G/5G 频段与子载波间隔'
				])
			]),
			E('div', { 'id': 'u60-lk-cell-banner' }, [ this.buildCellLockBanner(st) ]),
			E('div', { 'id': 'u60-lk-carriers' }, [ this.buildCarrierQuickFill(m) ]),
			E('div', { 'class': 'u60-form-grid' }, [
				E('div', {}, [
					E('label', { 'style': 'display:block;font-size:12px;margin-bottom:6px;font-weight:600;' }, [ '接入制式' ]),
					E('select', {
						'id': 'u60-lock-rat',
						'class': 'cbi-input-select',
						'style': 'width:100%;',
						'change': function() { self.updateArfcnPreview(); }
					}, [
						E('option', { 'value': 'NR5G', 'selected': defRat === 'NR5G' ? '' : null }, [ '5G NR (SA)' ]),
						E('option', { 'value': 'LTE',  'selected': defRat === 'LTE'  ? '' : null }, [ '4G LTE' ])
					])
				]),
				E('div', {}, [
					E('label', { 'style': 'display:block;font-size:12px;margin-bottom:6px;font-weight:600;' }, [ '物理小区标识 (PCI)' ]),
					E('input', {
						'id': 'u60-lock-pci',
						'type': 'number',
						'class': 'cbi-input-text',
						'style': 'width:100%;',
						'placeholder': String(m.pci != null ? m.pci : 0),
						'value': cl.nr_locked ? String(cl.nr_pci) : (cl.lte_locked ? String(cl.lte_pci) : String(m.pci != null ? m.pci : ''))
					})
				]),
				E('div', {}, [
					E('label', { 'style': 'display:block;font-size:12px;margin-bottom:6px;font-weight:600;' }, [ '下行频点 (NR-ARFCN / EARFCN)' ]),
					E('input', {
						'id': 'u60-lock-arfcn',
						'type': 'number',
						'class': 'cbi-input-text',
						'style': 'width:100%;',
						'placeholder': String(m.arfcn || 504990),
						'value': cl.nr_locked ? String(cl.nr_arfcn) : (cl.lte_locked ? String(cl.lte_earfcn) : String(m.arfcn || '')),
						'input': function() { self.updateArfcnPreview(); },
						'change': function() { self.updateArfcnPreview(); }
					})
				]),
				E('div', {}, [
					E('label', { 'style': 'display:block;font-size:12px;margin-bottom:6px;font-weight:600;' }, [ '5G 子载波间隔 (SCS)' ]),
					E('select', {
						'id': 'u60-lock-scs',
						'class': 'cbi-input-select',
						'style': 'width:100%;',
						'change': function() { self.updateArfcnPreview(); }
					}, [
						E('option', { 'value': '30', 'selected': defScs === 30 ? '' : null }, [ '30 kHz (TDD n41/n78/n79)' ]),
						E('option', { 'value': '15', 'selected': defScs === 15 ? '' : null }, [ '15 kHz (FDD n1/n3/n8/n28)' ])
					])
				])
			]),
			E('div', { 'style': 'display:flex;gap:10px;flex-wrap:wrap;margin-top:4px;' }, [
				E('button', {
					'type': 'button',
					'class': 'cbi-button cbi-button-action',
					'click': function() {
						var rat = document.getElementById('u60-lock-rat').value;
						var pci = document.getElementById('u60-lock-pci').value.trim();
						var arfcn = document.getElementById('u60-lock-arfcn').value.trim();
						var scs = document.getElementById('u60-lock-scs').value;
						if (pci === '' || !arfcn) {
							ui.addNotification(null, E('p', '请填写完整的 PCI 与 ARFCN 频点'), 'warning');
							return;
						}
						var band = inferBandByRatArfcn(rat, arfcn);
						toastInfo('正在写入物理小区锁 (频段 + PCI + 频点) 并触发基带重搜驻留...');
						if (self.bandPanel) self.bandPanel.invalidate();
						return fs.exec('/usr/bin/u60-ctl', [ 'lock-cell', rat, pci, arfcn, scs, String(band) ]).then(function(res) {
							var j = {};
							try { j = JSON.parse((res && res.stdout) || '{}'); } catch (e) {}
							if (j.ok) {
								var useArfcn = j.arfcn || arfcn;
								var waitMs = (j.via === 'qmi_nas') ? 2600 : 4800;
								toastInfo('已锁定 ' + rat + ' 小区 (PCI ' + pci + ' / 频点 ' + useArfcn + ')，正在切换驻留...');
								window.setTimeout(function() {
									fs.exec('/usr/bin/u60-ctl', [ 'refresh' ]).finally(function() {
										self.refreshAllFromState(false);
									});
								}, waitMs);
							} else {
								ui.addNotification(null, E('p', '小区锁定失败：' + ((j && j.error) || (res && res.stdout) || '')), 'warning');
							}
						}).catch(function(err) {
							ui.addNotification(null, E('p', '小区锁定请求异常：' + (err && err.message ? err.message : err)), 'danger');
						});
					}
				}, [ '锁定指定小区' ]),
				E('button', {
					'type': 'button',
					'class': 'cbi-button cbi-button-reset',
					'click': function() { self.doUnlockCell((self.lastState && self.lastState.modem && self.lastState.modem.cell_lock) || {}); }
				}, [ '解除小区锁定' ])
			])
		]);
		body.appendChild(cellSec);

		poll.add(function() {
			return self.fetchState().then(function(fresh) {
				self.lastState = fresh;
				if (self.simPending) {
					var fm = fresh.modem || {};
					var fcur = fm.current_sim || fresh.current_sim || '';
					if (fcur === self.simTarget && fm.registered) {
						self.simPending = false;
					}
				}
				self.updateLiveRegions(fresh);
			});
		}, 4);

		return root;
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
