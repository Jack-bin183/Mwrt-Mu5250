#!/usr/bin/env python3
"""Exercise the patched ath12k partner gate and vdev accounting without hardware."""
import argparse
from pathlib import Path
import re
import subprocess
import tempfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("linux", type=Path, help="patched Linux 7.3.9 tree")
args = parser.parse_args()
mac = (args.linux / "drivers/net/wireless/ath/ath12k/mac.c").read_text()


def function(start):
    i = mac.index(start)
    return mac[i:mac.index("\n}", i) + 2]


gate = function("static bool ath12k_mac_u60_partner_ready(")
for fn in ("ath12k_mac_op_sta_state(", "ath12k_mac_op_change_sta_links("):
    assert "if (!ath12k_mac_u60_partner_ready(" in function(fn), fn

start = function("ath12k_mac_vdev_start_restart(")
change = re.findall(r"(?:if \(!restart\)\s*)?ar->num_started_vdevs\+\+;", start)
assert len(change) == 1
stop = function("int ath12k_mac_vdev_stop(")
assert "ar->num_started_vdevs--;" in stop

reconfig_iter = function("static void ath12k_u60_reconfig_kick_ap_sta_iter(")
reconfig_done = function("ath12k_mac_op_reconfig_complete(")
assert "ahvif->vdev_type == WMI_VDEV_TYPE_AP" in reconfig_done
assert "has_up_ap = true;" in reconfig_done
assert "ieee80211_iterate_stations_mtx(hw," in reconfig_done
assert "ath12k_u60_reconfig_kick_ap_sta_iter," in reconfig_done

source = """
#include <assert.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
typedef uint32_t u32;
enum { NL80211_IFTYPE_AP, NL80211_IFTYPE_STATION, OTHER };
struct ieee80211_vif { int type; };
struct ath12k_vif { struct ieee80211_vif *vif; };
struct ath12k_sta { struct ath12k_vif *ahvif; };
struct ieee80211_sta { struct ath12k_sta drv; int low_ack_pkts; };
static inline struct ath12k_sta *ath12k_sta_to_ahsta(struct ieee80211_sta *sta)
{
    return sta ? &sta->drv : NULL;
}
static inline void ieee80211_report_low_ack(struct ieee80211_sta *sta, u32 num_packets)
{
    sta->low_ack_pkts = (int)num_packets;
}
struct ieee80211_bss_conf { void *chanctx_conf; };
struct params { bool vdev_start_delay; };
struct base { struct params *hw_params; };
struct ath12k { struct base *ab; int num_started_vdevs; };
struct ath12k_link_vif {
    struct ath12k *ar;
    bool is_created, is_started, is_up, u60_cac_running;
    struct ieee80211_bss_conf *conf;
};
#define rcu_access_pointer(p) (p)
#define ath12k_mac_get_link_bss_conf(v) ((v)->conf)
""" + gate + "\n" + reconfig_iter + """
static void started(struct ath12k *ar, bool restart)
{
    (void)restart;
    """ + change[0] + """
}

int main(void)
{
    struct params hw = {0};
    struct base ab = {&hw};
    struct ath12k ar = {.ab = &ab};
    struct ieee80211_vif vif = {NL80211_IFTYPE_STATION};
    struct ieee80211_bss_conf bss = {0};
    struct ath12k_link_vif link = {0};
    #define ready() ath12k_mac_u60_partner_ready(&vif, &link)
    assert(!ath12k_mac_u60_partner_ready(&vif, NULL));
    assert(!ready());
    link.is_created = true;
    assert(!ready());
    link.ar = &ar;
    hw.vdev_start_delay = true;
    assert(!ready());
    link.conf = &bss;
    assert(!ready());
    bss.chanctx_conf = &ar;
    assert(ready());
    link.is_created = false;
    assert(!ready());
    link.is_created = true;
    hw.vdev_start_delay = false;
    assert(!ready());
    link.is_started = true;
    assert(ready());
    link.is_started = false;
    hw.vdev_start_delay = true;
    vif.type = OTHER;
    assert(!ready());
    vif.type = NL80211_IFTYPE_AP;
    assert(!ready());
    link.is_started = true;
    assert(!ready());
    link.is_up = true;
    assert(ready());
    link.u60_cac_running = true;
    assert(!ready());

    started(&ar, false);
    for (int i = 0; i < 64; i++)
        started(&ar, true);
    assert(ar.num_started_vdevs == 1);
    ar.num_started_vdevs--;
    assert(ar.num_started_vdevs == 0);
    started(&ar, false);
    assert(ar.num_started_vdevs == 1);

    struct ieee80211_vif ap_vif = {NL80211_IFTYPE_AP};
    struct ieee80211_vif sta_vif = {NL80211_IFTYPE_STATION};
    struct ath12k_vif ap_ahvif = {&ap_vif};
    struct ath12k_vif sta_ahvif = {&sta_vif};
    struct ieee80211_sta ap_client = {{&ap_ahvif}, 0};
    struct ieee80211_sta repeater_peer = {{&sta_ahvif}, 0};
    struct ieee80211_sta orphan_sta = {{NULL}, 0};
    u32 kicked = 0;
    ath12k_u60_reconfig_kick_ap_sta_iter(&kicked, &repeater_peer);
    ath12k_u60_reconfig_kick_ap_sta_iter(&kicked, &orphan_sta);
    assert(kicked == 0 && repeater_peer.low_ack_pkts == 0 && orphan_sta.low_ack_pkts == 0);
    ath12k_u60_reconfig_kick_ap_sta_iter(&kicked, &ap_client);
    assert(kicked == 1 && ap_client.low_ack_pkts >= 20);
}
"""
with tempfile.TemporaryDirectory() as td:
    exe = Path(td) / "lifecycle"
    subprocess.run(["cc", "-std=c11", "-Wall", "-Wextra", "-Werror",
                    "-x", "c", "-", "-o", exe], input=source, text=True, check=True)
    subprocess.run([exe], check=True)
print("partner gate and vdev restart count: ok")
