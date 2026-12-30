#!/usr/bin/env python3
"""Exercise the board-2 compatibility path without production firmware."""
import contextlib
import io
import pathlib
import runpy
import struct
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
board = runpy.run_path(str(ROOT / "kernel-7.3.9/mk_ath12k_board2.py"))
prepare = board["patch_regdb_wcn7850_mlo_sap"]


def fixture(n=156, dirty_tail=False):
    data = bytearray(24278)
    struct.pack_into("<H", data, 2, 4)
    for i in range(n):
        struct.pack_into("<HHHB", data, 8602 + i * 12, 5170, 5250, 80, 0x0a)
    if dirty_tail:
        data[10521] = 1
    checksum = 0xffff
    for (word,) in struct.iter_unpack("<H", data):
        checksum ^= word
    struct.pack_into("<H", data, 0, checksum)
    return bytes(data)


class StockRegdb(unittest.TestCase):
    def test_keep_original(self):
        raw = fixture()
        with contextlib.redirect_stdout(io.StringIO()) as out:
            result = prepare(raw)
        self.assertIn("keeping stock", out.getvalue())
        self.assertEqual(result, raw)
        packed = board["build_board2"](b"\x7fELF" + bytes(4092), result)
        self.assertEqual(board["verify_board2_like_kernel"](
            packed, "bus=pci", board["ATH12K_BD_IE_REGDB"]), raw)

    def test_reject_other_layouts(self):
        for raw in (fixture(155), fixture(157), fixture(dirty_tail=True),
                    fixture()[:-1], fixture()[:-1] + b"\x01"):
            with self.assertRaises(ValueError):
                prepare(raw)

    def test_full_table_still_checks_domains(self):
        with self.assertRaisesRegex(ValueError, "regDomain"):
            prepare(fixture(160))


if __name__ == "__main__":
    unittest.main()
