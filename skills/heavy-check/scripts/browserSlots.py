#!/usr/bin/env python3
from __future__ import annotations

import argparse
import fcntl
import os
import re
import signal
import subprocess
import sys
import time
from typing import TextIO

sys.dont_write_bytecode = True

from heavyCheck import (
    EXIT_COMMAND_NOT_FOUND,
    EXIT_NOT_STARTED,
    EXIT_SIGNAL_BASE,
    LOCK_PATH,
    POLL_SECONDS,
    STOP_SIGNALS,
    split_command,
)

LIMIT = 12
RESERVATIONS = LOCK_PATH.parent / "browsers"
QUEUE_PATH = LOCK_PATH.parent / "browsers.lock"
SLOTS_HELD_VARIABLE = "BROWSER_SLOTS_HELD"
DEFAULT_WAIT_SECONDS = 60
LIST_PROCESSES = ("ps", "-axww", "-o", "args=")
DRIVEN_BROWSER = re.compile(
    r"(?!.* --type=)/.*(chrom|headless.shell)[^/]* --(.* --)?remote-debugging-", re.IGNORECASE
)


def report(message: str) -> None:
    print(f"[browser-slots] {message}", file=sys.stderr, flush=True)


def open_browsers() -> int:
    processes = subprocess.run(LIST_PROCESSES, stdout=subprocess.PIPE, text=True, errors="replace", check=True)
    return sum(1 for line in processes.stdout.splitlines() if DRIVEN_BROWSER.match(line))


def reserved_slots() -> int:
    total = 0
    for path in RESERVATIONS.iterdir():
        try:
            with path.open() as reservation:
                fcntl.flock(reservation, fcntl.LOCK_EX | fcntl.LOCK_NB)
                path.unlink()
        except BlockingIOError:
            total += int(path.name.partition("-")[0])
        except FileNotFoundError:
            continue
    return total


def find_obstacle(queue: TextIO, count: int) -> str | None:
    try:
        fcntl.flock(queue, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        return "another request is first in the queue"
    reserved = reserved_slots()
    opened = open_browsers()
    if reserved + opened + count <= LIMIT:
        return None
    return f"{opened} browsers open, {reserved} opening, {count} asked, limit {LIMIT}"


def reserve(count: int, seconds: int) -> TextIO | str:
    with QUEUE_PATH.open("a") as queue:
        deadline = time.monotonic() + seconds
        caller = os.getppid()
        announced = False
        while (obstacle := find_obstacle(queue, count)) is not None:
            if time.monotonic() >= deadline:
                return obstacle
            if os.getppid() != caller:
                return "the process that asked has ended"
            if not announced:
                report(f"waiting up to {seconds} s: {obstacle}")
                announced = True
            time.sleep(POLL_SECONDS)
        reservation = (RESERVATIONS / f"{count}-{os.getpid()}").open("w")
        fcntl.flock(reservation, fcntl.LOCK_EX)
        return reservation


def run(command: list[str]) -> int:
    try:
        process = subprocess.Popen(command, env={**os.environ, SLOTS_HELD_VARIABLE: "1"})
    except OSError as error:
        report(f"command cannot start: {error}")
        return EXIT_COMMAND_NOT_FOUND
    for number in STOP_SIGNALS:
        signal.signal(number, lambda received, _frame: process.send_signal(received))
    code = process.wait()
    return code if code >= 0 else EXIT_SIGNAL_BASE - code


def main() -> int:
    parser = argparse.ArgumentParser(usage="%(prog)s [options] -- command [arguments]")
    parser.add_argument("--count", type=int, default=1, help="browsers the command opens")
    parser.add_argument("--wait", type=int, default=DEFAULT_WAIT_SECONDS, help="seconds")
    options, separator, command = split_command(sys.argv[1:])
    arguments = parser.parse_args(options)
    if not separator or not command:
        parser.error("put the command after --")
    if not 1 <= arguments.count <= LIMIT:
        parser.error(f"--count goes from 1 to {LIMIT}")
    if SLOTS_HELD_VARIABLE in os.environ:
        return run(command)
    try:
        RESERVATIONS.mkdir(parents=True, exist_ok=True)
        reservation = reserve(arguments.count, arguments.wait)
    except OSError as error:
        report(f"NOT STARTED: cannot reserve, run it outside the sandbox: {error}")
        return EXIT_NOT_STARTED
    if isinstance(reservation, str):
        report(f"NOT STARTED: {reservation}")
        return EXIT_NOT_STARTED
    with reservation:
        code = run(command)
        os.unlink(reservation.name)
    return code


if __name__ == "__main__":
    sys.exit(main())
