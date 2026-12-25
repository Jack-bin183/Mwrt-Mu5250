#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Offline only. Run on Linux with ucode + fs, Python 3 and Node.js on PATH."""
import fcntl
import json
import os
import re
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OVERLAY = ROOT / "rootfs-overlay"
RPC = OVERLAY / "usr/libexec/rpcd/u60.bands"
VIEW = OVERLAY / "www/luci-static/resources/view/u60/locks.js"
MENU = OVERLAY / "usr/share/luci/menu.d/luci-app-u60.json"
ACL = OVERLAY / "usr/share/rpcd/acl.d/luci-app-u60-bands.json"
READS = ["--dms-get-band-capabilities", "--nas-get-system-selection-preference", "--nas-get-rf-band-info"]

# Synthetic qmicli 1.36 text. The mock rejects any other command line.
DMS = """Bands: 'gsm-850, wcdma-2100, wcdma-800'
LTE bands: 'eutran-1'
LTE bands (extended): '1, 3, 30, 71'
NR5G bands: '30, 41, 78'
Other: 'PRIVATE_SENTINEL'
"""
NAS = """Mode preference: 'umts, lte, 5gnr'
Disabled modes: 'none'
Band preference: 'wcdma-2100'
TD-SCDMA band preference: 'a, f'
LTE band preference (extended): '71, 3, 1, 1'
NR5G SA band preference: '78'
NR5G NSA band preference: '41'
"""
RF = """Band Information:
 Radio Interface:   'lte'
 Active Band Class: 'eutran-1'
Band Information (Extended):
 Radio Interface:   '5gnr'
 Active Band Class: 'nr5g-41'
 Active Channel: '78'
 Radio Interface: 'lte'
 Active Band Class: 'nr5g-78'
Bandwidth:
 Radio Interface: '5gnr'
 Bandwidth: '5gnr-100'
"""


class BandInventory(unittest.TestCase):
    def setUp(self):
        task = tempfile.TemporaryDirectory(prefix="u60-bands-", dir="/tmp")
        self.addCleanup(task.cleanup)
        self.path = Path(task.name)
        self.cache = self.path / "runtime"
        self.script = self.path / "u60.bands"
        mock = self.path / "mock"
        mock.write_text("""#!/bin/sh
printf '%s\\n' "$*" >> calls
[ "$#" = 3 ] && [ "$1" = -d ] && [ "$2" = qrtr://3 ] || exit 7
case "$3" in
  --dms-get-band-capabilities) file=dms ;;
  --nas-get-system-selection-preference) file=nas ;;
  --nas-get-rf-band-info) file=rf ;;
  *) exit 8 ;;
esac
cat "$file"
[ ! -f "$file.fail" ]
""")
        mock.chmod(0o700)
        code = RPC.read_text()
        self.assertEqual(code.count("/usr/bin/qmicli"), 1)
        self.assertEqual(code.count("/var/run/u60-bands"), 1)
        self.assertEqual(re.findall(r"'(--[a-z0-9-]+)'", code), READS)
        self.assertNotRegex(code, r"\b(system|require|uci|ubus|eval)\s*\(|/data/|/dev/diag")
        self.script.write_text(code.replace("/usr/bin/qmicli", str(mock))
                               .replace("/var/run/u60-bands", str(self.cache))
                               .replace("st.uid != 0", f"st.uid != {os.getuid()}"))
        self.fixtures()

    def fixtures(self, dms=DMS, nas=NAS, rf=RF):
        for name, data in (("dms", dms), ("nas", nas), ("rf", rf)):
            (self.path / name).write_text(data)

    def run_rpc(self, *args):
        ucode = [os.getenv("UCODE", "ucode")]
        if os.getenv("UCODE_LIB"):
            ucode.extend(["-L", os.environ["UCODE_LIB"]])
        proc = subprocess.run(ucode + [str(self.script), *(args or ["call", "status"])],
                              input='{"option":"PRIVATE_SENTINEL","force":true}\n',
                              text=True, capture_output=True, cwd=self.path, check=True, timeout=17)
        self.assertNotIn("PRIVATE_SENTINEL", proc.stdout + proc.stderr)
        self.assertEqual(proc.stderr, "")
        return json.loads(proc.stdout)

    def test_entrypoints(self):
        self.assertEqual(self.run_rpc("list"), {"status": {}})
        self.assertEqual(self.run_rpc("call", "anything"), {"error": "invalid_method"})
        self.assertFalse((self.path / "calls").exists())
        menu = json.loads(MENU.read_text())
        self.assertEqual(menu['admin/modem/locks']['action'], {'type': 'view', 'path': 'u60/locks'})
        self.assertEqual(menu['admin/modem']['depends']['acl'], ['luci-app-u60'])
        self.assertFalse(MENU.with_name('luci-app-u60-bands.json').exists())
        self.assertFalse(VIEW.with_name('bands.js').exists())
        for item in MENU.parent.glob('*.json'):
            self.assertNotIn('admin/modem/bands',json.loads(item.read_text()))
        self.assertNotIn("L.url('admin', 'modem', 'bands')", VIEW.read_text())
        group = json.loads(ACL.read_text())["luci-app-u60-bands"]
        group.pop("description")
        self.assertEqual(group, {"read": {"ubus": {"u60.bands": ["status"]}}})
        for f in (RPC, VIEW, MENU, ACL):
            self.assertNotIn(b"\r", f.read_bytes())

    def test_snapshot(self):
        result = self.run_rpc()
        self.assertFalse(result["cached"])
        data = result["data"]
        self.assertEqual(data["reported_not_in_preferences"],
                         {"wcdma": ["wcdma-800"], "lte": [30], "nr": [30]})
        self.assertEqual(data["nas_preferences"]["td_scdma"], ["tdscdma-a", "tdscdma-f"])
        self.assertEqual(data["nas_preferences"]["lte"], [1, 3, 71])
        self.assertEqual(data["nas_preferences"]["nr_sa"], [78])
        self.assertEqual(data["nas_preferences"]["nr_nsa"], [41])
        self.assertEqual(data["rf_observed"], {"nr": [41], "wcdma": None, "lte": None, "td_scdma": None})
        self.assertEqual(data["disabled_modes"], [])
        self.assertEqual((self.path / "calls").read_text().splitlines(),
                         ["-d qrtr://3 " + op for op in READS])

    def test_cache_lock_and_expiry(self):
        result = self.run_rpc()
        self.fixtures("", "", "")
        self.assertEqual(self.run_rpc(), dict(result, cached=True))
        cache = self.cache / "snapshot.json"
        self.assertEqual(cache.stat().st_mode & 0o777, 0o600)
        self.assertNotIn("PRIVATE_SENTINEL", cache.read_text())
        with (self.cache / "lock").open("a") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            self.assertEqual(self.run_rpc(), {"error": "busy"})
        self.assertEqual(len((self.path / "calls").read_text().splitlines()), 3)
        old = json.loads(cache.read_text())
        old["at"] -= result["ttl"] + 1
        cache.write_text(json.dumps(old))
        self.assertIsNone(self.run_rpc()["data"]["dms_reported"]["nr"])
        self.assertTrue(self.run_rpc()["cached"])
        self.assertEqual(len((self.path / "calls").read_text().splitlines()), 6)

    def test_partial_unknown(self):
        self.fixtures(DMS, "LTE band preference: 'eutran-3'\nNR5G SA band preference: '41'\n", "")
        data = self.run_rpc()["data"]
        self.assertEqual(data["reported_not_in_preferences"], {"lte": None, "nr": None, "wcdma": None})
        self.assertTrue(data["lte_legacy"]["nas"])
        self.assertIsNone(data["nas_preferences"]["nr_nsa"])

    def test_invalid_or_failed(self):
        self.fixtures(DMS.replace("1, 3, 30, 71", "999") + "NR5G bands: '78'\n",
                      NAS.replace("a, f", "PRIVATE_SENTINEL"), RF)
        (self.path / "rf.fail").touch()
        data = self.run_rpc()["data"]
        self.assertIsNone(data["dms_reported"]["lte"])
        self.assertIsNone(data["dms_reported"]["nr"])
        self.assertIsNone(data["nas_preferences"]["td_scdma"])
        self.assertIsNone(data["rf_observed"]["nr"])

    def test_empty_difference_not_unknown(self):
        self.fixtures(DMS.replace("3, 30, 71", "3, 71"), NAS, RF)
        self.assertEqual(self.run_rpc()["data"]["reported_not_in_preferences"]["lte"], [])

    def test_view(self):
        initial = self.run_rpc()
        self.fixtures("", "", "")
        (self.cache / "snapshot.json").write_text("invalid")
        empty = self.run_rpc()
        subprocess.run(["node", str(ROOT / "tests/u60-locks-live.test.js"), str(VIEW), "--rpc-fixture"],
                       input=json.dumps([initial, empty]), check=True, text=True, timeout=10)


if __name__ == "__main__":
    unittest.main()
