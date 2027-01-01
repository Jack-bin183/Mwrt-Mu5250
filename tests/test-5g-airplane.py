#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Run the daemon's DMS and reattach blocks without a modem or host state."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

SCRIPT = Path(__file__).resolve().parents[1] / "rootfs-overlay/usr/libexec/u60-5g-daemon.sh"
SOURCE = SCRIPT.read_text()
DMS = SOURCE[SOURCE.index("# 1. Wait for modem QRTR"):SOURCE.index("# Ensure MPSS OTA")]
APN = SOURCE[SOURCE.index("# On live SIM hot-swap"):SOURCE.index("# Arm MPSS OTA QoS capture (0xB800")]

STUBS = r"""
set -u
event=$1
flag=airplane-mode.enabled
reattach_needed=true cid1_changed=false
mark() { if [ "$event" = "$1" ]; then : > "$flag"; fi; }
log() { echo "$*" >> messages; }
sleep() { mark delay; }
run_qmi_diag() { mark arm; }
flock() {
    n=$(wc -l < calls)
    mark "lock$n"
    [ "$event" != timeout ]
}
fake_at() {
    echo "$2" >> calls
    mark at
    [ "$event" != fallback ] && [ "$event" != at ]
}
qmicli() {
    case "$2" in
        --dms-get-operating-mode)
            if [ -f queried ] || [ "$event" = online ]; then echo "Mode: 'online'"
            else : > queried; echo "Mode: 'low-power'"; fi ;;
        --dms-set-operating-mode=online) echo online >> calls ;;
        *) exit 2 ;;
    esac
}
: >calls
: >messages
case "$event" in
    active) echo '{"call_state":"active"}' > u60-voice-state.json ;;
    unchanged) reattach_needed=false ;;
esac
mark before
"""


def run(block, event):
    script = (block.replace("/usr/sbin/u60-nas-ctl", "fake_at")
              .replace("/data/openwrt-custom/state/", "").replace("/tmp/", ""))
    assert "u60-nas-ctl" not in script and "/data/" not in script and "/tmp/" not in script
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([os.environ.get("TEST_SH", "sh"), "-c", STUBS + script, "fixture", event],
                       cwd=tmp, check=True, timeout=5)
        return (Path(tmp) / "calls").read_text().splitlines(), (Path(tmp) / "messages").read_text()


class TestAirplane(unittest.TestCase):
    def test_dms(self):
        for event, expected in [("online", []), ("before", []), ("arm", []), ("at", ["AT+CFUN=1"]),
                                ("normal", ["AT+CFUN=1"]), ("fallback", ["AT+CFUN=1", "online"])]:
            with self.subTest(event=event):
                self.assertEqual(run(DMS, event)[0], expected)

    def test_reattach(self):
        for event, expected in [("active", []), ("unchanged", []), ("before", []),
                                ("lock0", []), ("delay", ["AT+CFUN=4"]),
                                ("lock1", ["AT+CFUN=4"]), ("timeout", []),
                                ("normal", ["AT+CFUN=4", "AT+CFUN=1"])]:
            with self.subTest(event=event):
                self.assertEqual(run(APN, event)[0], expected)

    def test_low_power_does_not_identify_a_cold_boot(self):
        messages = run(DMS, "normal")[1]
        self.assertIn("low-power", messages)
        self.assertNotIn("cold-booted", messages)


if __name__ == "__main__":
    unittest.main()
