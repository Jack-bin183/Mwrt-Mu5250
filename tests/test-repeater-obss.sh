#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
# Pass the prepared, unmodified OpenWrt wpa_supplicant/sme.c.
# Exercise the real OBSS timer and channel selector, without a radio.
set -eu
src=${1:?usage: test-repeater-obss.sh /path/to/wpa_supplicant/sme.c}
repo=$(cd "$(dirname "$0")/.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/wpa_supplicant"
cp "$src" "$tmp/wpa_supplicant/sme.c"
patch -s --fuzz=0 -d "$tmp" -p1 < "$repo/patches/950-u60-obss-scan-freq.patch"

cat > "$tmp/test.c" <<'C'
#include <assert.h>
#include <stdbool.h>
#include <stdlib.h>
#include <string.h>
typedef unsigned char u8;
enum { HT_SEC_CHAN_UNKNOWN, HT_SEC_CHAN_ABOVE, HT_SEC_CHAN_BELOW };
#define HT_INFO_HT_PARAM_SECONDARY_CHNL_OFF_MASK 3
#define HT_INFO_HT_PARAM_SECONDARY_CHNL_ABOVE 1
#define HT_INFO_HT_PARAM_SECONDARY_CHNL_BELOW 3
#define HOSTAPD_CHAN_DISABLED 1
struct channel { int freq, flag; };
struct hostapd_hw_modes { int num_channels; struct channel *channels; };
struct wpa_driver_scan_params { int *freqs, low_priority; };
struct bss { int freq; };
struct wpa_supplicant {
	int assoc_freq;
	struct bss *current_bss;
	struct { int ht_sec_chan, sched_obss_scan, obss_scan_int; } sme;
	struct { struct hostapd_hw_modes *modes; } hw;
};
static int requests, timers, oom, fail;
static int freqs[16];
#define get_mode(modes, ...) (modes)
#define wpa_bss_get_ie(...) NULL
#define wpa_printf(...) ((void) 0)
#define os_memset memset
#define os_free free
#define os_zalloc(n) calloc(1, n)
#define os_calloc(n,s) (oom ? NULL : calloc(n, s))
#define eloop_register_timeout(t, ...) do { assert((t) == 300); timers++; } while (0)
static int wpa_supplicant_trigger_scan(struct wpa_supplicant *s,
	struct wpa_driver_scan_params *p, bool own, bool clear)
{
	assert(own && !clear && p->low_priority);
	assert(p->freqs && p->freqs[0]);
	requests++;
	memset(freqs, 0, sizeof(freqs));
	for (int i = 0; p->freqs[i]; i++) {
		assert(i < 15);
		freqs[i] = p->freqs[i];
	}
	return fail;
}
C
sed -n '/^static void wpa_obss_scan_freqs_list(/,/^void sme_sched_obss_scan(/{ /^void sme_sched_obss_scan(/!p; }' \
	"$tmp/wpa_supplicant/sme.c" >> "$tmp/test.c"
cat >> "$tmp/test.c" <<'C'
static void check(struct wpa_supplicant *s, int expected)
{
	int assoc = s->assoc_freq;
	s->sme.sched_obss_scan = requests = timers = 0;
	sme_obss_scan_timeout(s, NULL);
	assert(s->assoc_freq == assoc);
	assert(requests == expected && timers == 1);
	assert(s->sme.sched_obss_scan == (expected && !fail));
}
int main(void)
{
	struct channel ch[] = {{2412, 0}, {2442, 0}, {2447, 0}, {2452, 1}, {2462, 0}};
	struct hostapd_hw_modes mode = {5, ch};
	struct bss bss = {2462};
	struct wpa_supplicant s = { .current_bss = &bss, .hw.modes = &mode,
		.sme.obss_scan_int = 300 };
	check(&s, 1);
	assert(freqs[0] == 2447 && freqs[1] == 2462 && !freqs[2]);
	s.assoc_freq = 2462;
	check(&s, 1);
	assert(freqs[0] == 2447 && freqs[1] == 2462 && !freqs[2]);
	s.assoc_freq = 2412;
	check(&s, 1);
	assert(freqs[0] == 2412 && !freqs[1]);
	s.assoc_freq = 0;
	bss.freq = 0;
	check(&s, 0);
	bss.freq = 5180;
	check(&s, 0);
	bss.freq = 2462;
	fail = 1;
	check(&s, 1);
	oom = 1;
	check(&s, 0);
	oom = 0;
	s.hw.modes = NULL;
	check(&s, 0);
	return 0;
}
C
cc -std=c99 -Wall -Werror "$tmp/test.c" -o "$tmp/test"
"$tmp/test"
echo 'OBSS channel selection and retry: ok'
