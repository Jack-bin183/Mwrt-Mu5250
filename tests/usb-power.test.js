// Run with node tests/usb-power.test.js. No modem or USB hardware required.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '../rootfs-overlay/www', name), 'utf8');
const app = read('u60/app.js');
const resources = 'luci-static/resources/';
const luci = new Function('baseclass', read(resources + 'u60/power.js'))({ extend: x => x });
const functions = ['powerFlow', 'fmtPowerW', 'powerReading', 'fmtSysPowerLive'];
const bodies = functions.map(name => {
  const start = app.indexOf('  function ' + name + '(');
  assert.notEqual(start, -1, name);
  return app.slice(start, app.indexOf('\n  }', start) + 4);
});
const spa = new Function(bodies.join('\n') + '\nreturn { ' + functions.join(',') + ' };')();
const pc = { battery_pct: 35, mode: 'charging', charging: true, usb_online: true,
  voltage_mv: 3800, current_ma: 100, usb_power_w: 2.25, bat_power_w: 0.38,
  power_w: 22, reverse_charge_mode: 2, otg_out: false };

for (const format of [spa.fmtSysPowerLive, luci.detail]) {
  const input = format(pc);
  assert.match(input, /USB 輸入 2\.25 W/);
  assert.match(input, /電池 \+0\.38 W \(\+100 mA \/ 3\.80 V\)/);
  assert.doesNotMatch(input, /OTG|18W|22\.00|反向/);
  const drop = format({ ...pc, current_ma: -100 });
  assert.match(drop, /瞬時放電/);
  assert.match(drop, /電池 -0\.38 W \(-100 mA/);
  assert.doesNotMatch(drop, /充電中|旁路/);
  const zero = format({ ...pc, current_ma: 0, bat_power_w: 0 });
  assert.match(zero, /0\.00 W \(0 mA/);
  assert.doesNotMatch(zero, /充電中|放電|旁路/);
  const direct = format({ ...pc, mode: 'direct', chg_policy: 1, current_ma: -100 });
  assert.match(direct, /旁路直供 \(80% 保護\)/);
  assert.match(direct, /-100 mA/);
  const out = format({ ...pc, mode: 'otg', current_ma: -100, otg_power_w: 0.2 });
  assert.match(out, /OTG 估計輸出 0\.20 W/);
  assert.doesNotMatch(out, /USB 輸入|18W|22\.00/);
  const battery = format({ ...pc, usb_online: false, charging: false, mode: 'battery', current_ma: -100 });
  assert.match(battery, /電池供電/);
  assert.doesNotMatch(battery, /USB|OTG/);
  assert.doesNotMatch(format({ usb_online: true, power_w: 22 }), /22|0\.00|NaN|undefined/);
}
assert.equal(spa.powerReading(pc), 'USB 輸入 2.25 W');
assert.equal(spa.powerFlow({ ...pc, current_ma: -100 }).tag, '放電 ');
assert.equal(luci.flow({ ...pc, current_ma: -100 }).active, false);
assert.equal(luci.flow({ ...pc, otg_out: true }).otg, true);
assert.doesNotMatch(app, /\b(?:state|st)\.power\.(?:mode|charging|current_ma|chg_suspend|charge_suspend)\s*=(?!=)/);
for (const file of ['view/status/include/15_u60.js', 'view/u60/modem.js', 'menu-mwrt.js', 'argon-overview.js']) {
  const source = read(resources + file);
  assert.match(source, /'require u60\.power as powerInfo';/);
  assert.match(source, /powerInfo\.(detail|flow)\(p\)/);
  new Function(source);
}
console.log('OK: SPA, LuCI, USB input, battery direction, zero, direct, OTG, battery-only, missing telemetry');
