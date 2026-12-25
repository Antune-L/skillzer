#!/usr/bin/env python3
from __future__ import annotations

import argparse
import fcntl
import os
import signal
import subprocess
import sys
import time
from pathlib import Path
from typing import TextIO

# NOTE(ali): path and variable shared with the jalon companion skill, so both take turns on one lock
LOCK_PATH = Path.home() / ".cache" / "jalon" / "checks.lock"
LOCK_HELD_VARIABLE = "JALON_CHECK_LOCK_HELD"
CGROUP_ROOT = Path("/sys/fs/cgroup")
CGROUP_LIMITS = ("memory.high", "memory.max")
RECLAIMABLE_COUNTERS = ("inactive_file", "slab_reclaimable")
EXIT_NOT_STARTED = 75
EXIT_COMMAND_NOT_FOUND = 127
EXIT_SIGNAL_BASE = 128
DEFAULT_WAIT_SECONDS = 60
DEFAULT_NEED_MB = 1024
SEPARATOR = "--"
POLL_SECONDS = 1
STOP_POLL_SECONDS = 0.1
STOP_GRACE_SECONDS = 10
STOP_SIGNALS = (signal.SIGTERM, signal.SIGINT, signal.SIGHUP)
BYTES_PER_KB = 1024
BYTES_PER_MB = 1024 * 1024

received_signals: list[int] = []


def report(message: str) -> None:
    print(f"[heavy-check] {message}", file=sys.stderr, flush=True)


def read_counters(path: Path) -> dict[str, int]:
    pairs = (line.split()[:2] for line in path.read_text().splitlines())
    return {name.rstrip(":"): int(value) for name, value in pairs}


def reclaimable_memory(group: Path) -> int:
    try:
        stat = read_counters(group / "memory.stat")
    except (OSError, ValueError):
        return 0
    return sum(stat.get(name, 0) for name in RECLAIMABLE_COUNTERS)


def group_available(group: Path) -> int | None:
    try:
        values = [(group / name).read_text().strip() for name in CGROUP_LIMITS]
        limits = [int(value) for value in values if value != "max"]
        used = int((group / "memory.current").read_text())
    except (OSError, ValueError):
        return None
    if not limits:
        return None
    return min(limits) - used + reclaimable_memory(group)


def available_memory() -> int | None:
    try:
        machine = read_counters(Path("/proc/meminfo"))["MemAvailable"] * BYTES_PER_KB
        own_group = Path("/proc/self/cgroup").read_text().strip().rpartition("::")[2]
    except (OSError, ValueError, KeyError):
        return None
    group = CGROUP_ROOT / own_group.lstrip("/")
    groups = (group_available(level) for level in (group, *group.parents))
    return min([machine, *(level for level in groups if level is not None)])


def open_lock() -> TextIO | None:
    try:
        LOCK_PATH.parent.mkdir(parents=True, exist_ok=True)
        return LOCK_PATH.open("a")
    except OSError:
        pass
    try:
        return LOCK_PATH.open()
    except OSError:
        return None


def find_obstacle(lock: TextIO, need: int) -> str | None:
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        return "another heavy check is running"
    available = available_memory()
    if available is None or available >= need:
        return None
    fcntl.flock(lock, fcntl.LOCK_UN)
    return f"{available // BYTES_PER_MB} MB available, {need // BYTES_PER_MB} MB needed"


def wait_for_turn(lock: TextIO, need: int, seconds: int) -> str | None:
    deadline = time.monotonic() + seconds
    while not received_signals:
        obstacle = find_obstacle(lock, need)
        if obstacle is None or time.monotonic() >= deadline:
            return obstacle
        time.sleep(POLL_SECONDS)
    return None


def signal_group(group_id: int, number: int) -> bool:
    try:
        os.killpg(group_id, number)
    except (ProcessLookupError, PermissionError):
        return False
    return True


def stop_group(process: subprocess.Popen[bytes]) -> None:
    for stop_signal in (signal.SIGTERM, signal.SIGKILL):
        deadline = time.monotonic() + STOP_GRACE_SECONDS
        alive = signal_group(process.pid, stop_signal)
        while alive and time.monotonic() < deadline:
            process.poll()
            time.sleep(STOP_POLL_SECONDS)
            alive = signal_group(process.pid, 0)
        if not alive:
            return


def run(command: list[str], lock: TextIO) -> int:
    environment = {**os.environ, LOCK_HELD_VARIABLE: "1"}
    process = subprocess.Popen(
        command, env=environment, pass_fds=(lock.fileno(),), start_new_session=True
    )
    while process.poll() is None and not received_signals:
        time.sleep(STOP_POLL_SECONDS)
    code = process.poll()
    stop_group(process)
    if code is None:
        return EXIT_SIGNAL_BASE + received_signals[0]
    return code if code >= 0 else EXIT_SIGNAL_BASE - code


def run_nested(command: list[str]) -> int:
    try:
        os.execvp(command[0], command)
    except OSError as error:
        report(f"command cannot start: {error}")
        return EXIT_COMMAND_NOT_FOUND


def split_command(words: list[str]) -> tuple[list[str], bool, list[str]]:
    if SEPARATOR not in words:
        return words, False, []
    position = words.index(SEPARATOR)
    return words[:position], True, words[position + 1 :]


def main() -> int:
    parser = argparse.ArgumentParser(usage="%(prog)s [options] -- command [arguments]")
    parser.add_argument("--need-mb", type=int, default=DEFAULT_NEED_MB)
    parser.add_argument("--wait", type=int, default=DEFAULT_WAIT_SECONDS, help="seconds")
    options, separator, command = split_command(sys.argv[1:])
    arguments = parser.parse_args(options)
    if not separator or not command:
        parser.error("put the command after --")
    if LOCK_HELD_VARIABLE in os.environ:
        return run_nested(command)
    for number in STOP_SIGNALS:
        signal.signal(number, lambda received, _frame: received_signals.append(received))
    lock = open_lock()
    if lock is None:
        report(f"NOT STARTED: cannot open {LOCK_PATH}")
        return EXIT_NOT_STARTED
    asked = time.monotonic()
    obstacle = wait_for_turn(lock, arguments.need_mb * BYTES_PER_MB, arguments.wait)
    if obstacle is not None:
        report(f"NOT STARTED: {obstacle}")
        return EXIT_NOT_STARTED
    if received_signals:
        report("cancelled before the command started")
        return EXIT_SIGNAL_BASE + received_signals[0]
    started = time.monotonic()
    try:
        code = run(command, lock)
    except OSError as error:
        report(f"command cannot start: {error}")
        return EXIT_COMMAND_NOT_FOUND
    fcntl.flock(lock, fcntl.LOCK_UN)
    report(f"waited {started - asked:.0f} s, ran {time.monotonic() - started:.0f} s, exit {code}")
    return code


if __name__ == "__main__":
    sys.exit(main())
