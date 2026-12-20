// SPDX-License-Identifier: GPL-3.0-or-later
/*
 * u60-reboot-bootloader.c - Minimal syscall wrapper to reboot into Fastboot
 * via LINUX_REBOOT_CMD_RESTART2 ("bootloader").
 */
#define _GNU_SOURCE
#include <linux/reboot.h>
#include <sys/syscall.h>
#include <unistd.h>

int main(void)
{
    sync();
    syscall(SYS_reboot, LINUX_REBOOT_MAGIC1, LINUX_REBOOT_MAGIC2,
            LINUX_REBOOT_CMD_RESTART2, "bootloader");
    return 0;
}
