"""The stays, from the events of the calendars: pure functions.

A booking site gives a calendar where each booking is an event of whole days: the night of the last day is not booked,
that day is the one of the departure. The hours are those of the property. Such calendars say little: often neither a
name nor a number of guests, and dates kept free look like bookings.
"""

from __future__ import annotations

import hashlib
import re
from datetime import date, datetime, time, timedelta
from typing import Any

from homeassistant.util import dt as dt_util

Stay = dict[str, Any]

# "Airbnb (Not available)", "Blocked", "Indisponible": dates kept free. « CLOSED - Not available » is how one of the
# sites names its bookings too: a stay, that the panel can turn into kept dates.
_CLOSED = re.compile(r"^\s*closed\b", re.IGNORECASE)
_BLOCKED = re.compile(
    r"not available|unavailable|\bblock(ed|ing)?\b|indisponible|bloqu|nicht verf|gesperrt|geblockt|no disponible"
    r"|bloquead|non disponibil|bloccat|niet beschikbaar|geblokkeerd|niedost|zablokowan|indispon",
    re.IGNORECASE,
)
# What a site puts before a name, or in its place
_WORDS = re.compile(
    r"^\s*(booking\.com|reserved|reservation|booking|booked|closed|not available"
    r"|r[ée]serv[ée]e?|r[ée]servation|reserviert|buchung"
    r"|reservado|reserva|prenotato|prenotazione|gereserveerd|boeking|rezerwacja|airbnb|vrbo|abritel)\b"
    r"[\s\-–—:|()]*",
    re.IGNORECASE,
)
_GUESTS = re.compile(
    r"(?:guests?|voyageurs?|personnes?|pers\.?|g[äa]ste|personen|hu[ée]spedes|personas|ospiti|persone|gasten|osob\w*"
    r"|h[óo]spedes|adults?|adultes?)\s*[:=]\s*(\d{1,2})\b"
    r"|\b(\d{1,2})\s*(?:guests?|voyageurs?|personnes?|pers\b\.?|g[äa]ste|personen|hu[ée]spedes|personas|ospiti|persone"
    r"|gasten|os[óo]b|h[óo]spedes|adults?|adultes?)",
    re.IGNORECASE,
)
_PHONE = re.compile(r"(?:last 4 digits|4 derniers chiffres)\)?\s*:?\s*(\d{4})\b", re.IGNORECASE)


def parse_time(value: str) -> time:
    """An hour of the settings."""
    hour, minute = value.split(":")[:2]
    return time(int(hour), int(minute))


def moment(value: str | None) -> datetime | None:
    """A stored moment."""
    return dt_util.parse_datetime(value) if value else None


def at(day: date, hour: str) -> datetime:
    """An hour of a day at home, in UTC."""
    return dt_util.as_utc(datetime.combine(day, parse_time(hour), tzinfo=dt_util.get_default_time_zone()))


def stay_id(start: datetime, end: datetime) -> str:
    """A stay is known by its days: the calendars give no id."""
    days = f"{dt_util.as_local(start).date()}|{dt_util.as_local(end).date()}"
    return hashlib.sha1(days.encode(), usedforsecurity=False).hexdigest()[:12]


def from_event(event: dict[str, Any], calendar: str, arrival: str, departure: str) -> Stay | None:
    """A stay, or dates kept free, from an event of ``calendar.get_events``."""
    whole = len(event["start"]) <= 10
    if whole:
        first, last = dt_util.parse_date(event["start"]), dt_util.parse_date(event["end"])
        if first is None or last is None:
            return None
        start, end = at(first, arrival), at(max(last, first + timedelta(days=1)), departure)
    else:
        begun, ended = dt_util.parse_datetime(event["start"]), dt_util.parse_datetime(event["end"])
        if begun is None or ended is None or ended <= begun:
            return None
        start, end = dt_util.as_utc(begun), dt_util.as_utc(ended)
    summary, text = event.get("summary") or "", event.get("description") or ""
    blocked = bool(_BLOCKED.search(summary)) and not _CLOSED.match(summary)
    guests = _GUESTS.search(f"{summary}\n{text}")
    phone = _PHONE.search(text)
    name = summary
    if blocked:
        name = ""
    while (shorter := _WORDS.sub("", name, count=1)) != name:
        name = shorter
    if _BLOCKED.search(name):
        name = ""
    if guests:
        name = name.replace(guests[0], "")
    return {
        "id": stay_id(start, end),
        "kind": "blocked" if blocked else "stay",
        "name": name.strip(" -–—:|(),·")[:60],
        "guests": int(guests[1] or guests[2]) if guests else None,
        "phone": phone[1] if phone else None,
        "start": start.isoformat(),
        "end": end.isoformat(),
        "from": calendar,
    }


def merge(rows: list[Stay]) -> list[Stay]:
    """Each stay once: a site copies the bookings of the others as dates kept free, or without a name."""
    stays: dict[str, Stay] = {}
    for row in sorted(rows, key=lambda s: (s["kind"] != "stay", not s["name"], s["guests"] is None)):
        known = stays.get(row["id"])
        if known is None:
            stays[row["id"]] = dict(row)
        elif known["kind"] == row["kind"]:
            for key in ("name", "guests", "phone"):
                known[key] = known[key] or row[key]
    booked = [s for s in stays.values() if s["kind"] == "stay"]
    kept = [
        s
        for s in stays.values()
        if s["kind"] == "stay" or not any(b["start"][:10] <= s["start"][:10] and s["end"] <= b["end"] for b in booked)
    ]
    return sorted(kept, key=lambda s: (s["start"], s["end"]))


def overlaps(stays: list[Stay]) -> list[tuple[Stay, Stay]]:
    """The stays booked twice, each with the one that keeps the property the longest before it."""
    booked = sorted((s for s in stays if s["kind"] == "stay"), key=lambda s: s["start"])
    found: list[tuple[Stay, Stay]] = []
    longest: Stay | None = None
    for stay in booked:
        if longest and stay["start"] < longest["end"]:
            found.append((longest, stay))
        if longest is None or stay["end"] > longest["end"]:
            longest = stay
    return found


def moved(old: Stay, rows: list[Stay], known: set[str]) -> Stay | None:
    """The same booking with other dates: it is new, and shares its first or its last day with the one that went."""
    for row in rows:
        if row["kind"] != old["kind"] or row["id"] in known:
            continue
        same_name = not old["name"] or not row["name"] or old["name"] == row["name"]
        if same_name and (row["start"] == old["start"] or row["end"] == old["end"]):
            return row
    return None
