"""Rebuild real game positions and tactical claims with KataGo's Python Board.

No model, no requests and no copies of player records in source control. Run
crosscheck.cjs first. See crosscheck.md for the one pinned dependency file.
"""
import argparse
import hashlib
import importlib.util
import json
import os
from collections import Counter, defaultdict
from pathlib import Path

os.environ["OPENBLAS_NUM_THREADS"] = "1"
import numpy as np

DATA = Path(__file__).resolve().parents[2] / ".proof" / "chase" / "crosscheck"
BOARD_SHA = "329dc4cc537f4305968096b683ea1459d99ffda11a31873b6d6f27dc220182f1"
CORPORA = {
    "pro": "8dce30cb6679c90859d4a85ddf88f31fefe465db310bb4972f7dbf74e37f6c05",
    "first": "54769f4e2cf11a35dd085f756a16cb5018ae4a646e749203bdcb7eb060c34690",
    "last": "676e4981ff3c7ca0da2cc921297bb9562e8cccc7de9045f2ae67976346388551",
    "selected": "6ea29645f745e2473521df6f9379057d86b08108c874a27d105077a9b37f8eb9",
}
# Fail loudly if any part of the documented baseline disappears.
BASELINE = {
    "pro": (142, 23, 21, 7, 29),
    "first": (899, 68, 116, 128, 300),
    "last": (968, 72, 124, 138, 334),
    "selected": (1, 1, 1, 0, 0),
}
if not __debug__:
    raise RuntimeError("Run Python with assertions enabled")
source = DATA / "board.py"
if hashlib.sha256(source.read_bytes()).hexdigest() != BOARD_SHA:
    raise ValueError("Expected the pinned KataGo v1.16.4 board.py")
spec = importlib.util.spec_from_file_location("katago_board", source)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
Board = module.Board
# The local board is flat. KataGo's has sentinel walls between rows.
LOC = [Board.loc_static(p % 19, p // 19, 19) for p in range(361)]
POINTS = np.array(LOC)
AT = {loc: p for p, loc in enumerate(LOC)}
READING = {"ladder": True, "breaker": False, "escape": False, "without": True}


def position(b):
    return b.board[POINTS].tobytes()


def step(board, ply, m, positions):
    """KataGo checks simple ko, occupancy and single-stone suicide itself.
    Also forbid multi-stone suicide and exact positional repeats in this path.
    """
    assert -1 <= m < 361
    loc = Board.PASS_LOC if m == -1 else LOC[m]
    pla = 2 - ply % 2
    assert board.pla == pla
    assert m == -1 or not board.would_be_suicide(pla, loc)
    before = board.board[POINTS]
    board.play(pla, loc)
    after = board.board[POINTS]
    key = after.tobytes()
    assert m == -1 or key not in positions, ("positional superko", ply, m)
    positions.add(key)
    captured = np.flatnonzero((before != 0) & (after == 0)).tolist()
    return key, captured


def chain(b, q):
    return 0 if not b.board[q] else int(b.group_stone_count[b.group_head[q]])


def local_saves(b, q):
    moves = []
    b.findLiberties(q, moves)
    b.findLibertyGainingCaptures(q, moves)
    return {AT[x] for x in moves if b.would_be_legal(b.pla, x) and not b.would_be_suicide(b.pla, x)}


def reading(b, q, kind, label, stats, differences):
    # Keep the original intact even if the reader's undo changes chain order.
    captured = bool(b.copy().searchIsLadderCaptured(q, True))
    stats[kind]["read"] += 1
    stats[kind]["read_captured"] += int(captured)
    if kind in READING and READING[kind] != captured:
        row = [*label, kind, AT[q], captured]
        differences.append(row)
        print("Ladder reader differs", row, flush=True)


def check_line(row, event, kind, b, history, stats, differences):
    steps = event["without" if kind == "without" else "line"]
    start = event["ply"]
    target = event["target"]
    q = LOC[target]
    z = stats[kind]
    z["branches"] += 1
    if kind in READING:
        assert b.num_liberties(q) == 1
        reading(b, q, kind, (row["id"], start), stats, differences)
    if kind == "snapback":
        sacrifice = LOC[event["sacrifice"]]
        assert chain(b, sacrifice) == b.num_liberties(sacrifice) == 1
        assert b.board[sacrifice] != b.pla and b.board[q] == b.pla
    else:
        assert b.board[q] == b.pla and b.num_liberties(q) == 1
    if kind in ("snapback", "connect"):
        assert len(steps["steps"]) == 2
    if kind == "connect":
        assert local_saves(b, q) == {steps["steps"][0][0]}
    digest = hashlib.sha256()
    moves = []
    extensions = []
    for j, (m, taken, stones, liberties, own) in enumerate(steps["steps"], 1):
        moves.append(m)
        previous = chain(b, q)
        if kind in READING:
            if m == -1:
                assert j % 2 == 1 and not local_saves(b, q)
            elif j % 2 == 0:
                libs = []
                b.findLiberties(q, libs)
                assert LOC[m] in libs
            else:
                assert m in local_saves(b, q)
                if j < len(steps["steps"]):
                    extensions.append(LOC[m])
        state, removed = step(b, start + j, m, history)
        digest.update(state)
        assert removed == taken
        assert chain(b, q) == stones and b.num_liberties(q) == liberties
        assert own == (b.num_liberties(LOC[m]) if m >= 0 else 0)
        z["steps"] += 1
        z["stones_removed"] += len(removed)
        z["passes"] += int(m == -1)
        if j == 1 and kind == "snapback":
            assert removed == [event["sacrifice"]] and liberties == 1 and stones >= 2
            assert b.group_head[LOC[m]] == b.group_head[q]
        elif j == 1 and kind == "connect":
            assert not removed and stones > previous + 1 and liberties == 1
        elif j < len(steps["steps"]):
            assert not removed and 1 <= liberties <= 2
            if j % 2 == 0:
                assert liberties == 1
            elif m != -1:
                assert stones == previous + 1
    assert digest.hexdigest() == steps["boards"]
    if kind in READING:
        # A bend, not just a straight sequence of ataris along an edge.
        assert {abs(a - c) for a, c in zip(extensions, extensions[1:])} == {1, b.dy}
    if kind in ("breaker", "escape"):
        assert stones > 0 and liberties >= 3
        z["terminal_" + str(liberties) + "_libs"] += 1
    else:
        assert target in removed and not stones and liberties == 0 and own >= 2
        if kind in ("connect", "snapback"):
            assert len(removed) == previous and moves[0] in removed
        if kind == "snapback":
            assert moves[1] == event["sacrifice"]
        z["captures"] += 1
    if kind != "without":
        actual = row["moves"][start : start + len(moves)] == moves
        assert actual == event["actual"]
        z["observed"] += int(actual)


def connecting_targets(b, stone, reply):
    """Observed controls only. Does the next move actually join two strings,
    including a string just put in atari? Never used to generate a variation.
    """
    if stone < 0 or reply < 0:
        return set()
    friends = [LOC[reply] + d for d in b.adj if b.board[LOC[reply] + d] == b.pla]
    joined = {b.group_head[x] for x in friends}
    if len(joined) < 2:
        return set()
    neighbours = [LOC[stone] + d for d in b.adj]
    return {AT[x] for x in neighbours if b.board[x] == b.pla and
            b.group_head[x] in joined and b.num_liberties(x) == 1}


def verify(row, stats, differences, survey):
    b = Board(19)
    positions = {position(b)}
    boards = [position(b)]
    digest = hashlib.sha256()
    estimates = defaultdict(list)
    rewind = {}
    for event in row["events"]:
        estimates[event["ply"]].append(event)
        if event["kind"] == "breaker":
            rewind[event["breakerPly"]] = None
    z = stats["main"]
    z["games"] += 1
    z["triggers"] += len(estimates)
    assert len(row["moves"]) == len(row["captures"])
    ko = []
    last_taken, joining, joined = [], set(), set()
    for ply, m in enumerate(row["moves"], 1):
        if ply in rewind:
            rewind[ply] = b.copy()
        events = estimates.get(ply, ())
        for e in events:
            if e["kind"] != "snapback":
                assert b.num_liberties(LOC[e["target"]]) == 2
        state, taken = step(b, ply, m, positions)
        digest.update(state)
        boards.append(state)
        assert taken == row["captures"][ply - 1], ("captures", ply)
        z["steps"] += 1
        z["stones_removed"] += len(taken)
        z["passes"] += int(m == -1)
        # Broad mechanical positives, irrespective of any label from Chase.
        if ply >= 3 and last_taken == [m] and len(taken) > 1 and row["moves"][ply - 2] in taken:
            stats["snapback"]["observed_broad"] += 1
        if joined.intersection(taken):
            stats["connect"]["observed_broad"] += 1
        last_taken = taken
        joined = {p for p in joining if not taken and b.num_liberties(LOC[p]) == 1}
        joining = set() if taken or ply == len(row["moves"]) else connecting_targets(b, m, row["moves"][ply])
        if b.simple_ko_point is not None:
            ko.append(ply)
            assert taken == [AT[b.simple_ko_point]]
            assert not b.would_be_legal(b.pla, b.simple_ko_point)
            test = b.copy()
            test.playUnsafe(test.pla, test.simple_ko_point)
            assert position(test) == boards[-2]
        for e in events:
            kind = e["kind"]
            assert m >= 0 and not taken
            check_line(row, e, kind, b.copy(), positions.copy(), stats, differences)
            if kind == "breaker":
                # Reconstruct the counterfactual from BEFORE the remote stone.
                # Forbid any collateral change on every intermediate board.
                k = e["breakerPly"]
                stone = e["breaker"]
                assert 1 <= k < ply and row["moves"][k - 1] == stone
                alt = rewind[k].copy()
                history = set(boards[:k])
                for i in range(k, ply + 1):
                    move = -1 if i == k else row["moves"][i - 1]
                    state, removed = step(alt, i, move, history)
                    expected = bytearray(boards[i])
                    assert expected[stone] == b.pla
                    expected[stone] = 0
                    assert state == expected and removed == row["captures"][i - 1]
                    stats["without"]["replayed_prefix"] += 1
                check_line(row, e, "without", alt, history, stats, differences)
        if survey and m >= 0 and not taken and b.num_liberties(LOC[m]) >= 2:
            # Contrast the engine's broad capture feature with named stairs.
            # Count one string once even when two neighbours belong to it.
            named = {b.group_head[LOC[e["target"]]] for e in events if e["kind"] in READING}
            for offset in b.adj:
                loc = LOC[m] + offset
                if b.board[loc] == b.pla and b.num_liberties(loc) == 1 and b.group_head[loc] not in named:
                    named.add(b.group_head[loc])
                    reading(b, loc, "unlabelled", (row["id"], ply), stats, differences)
    assert ko == row["ko"]
    assert len(boards) == len(row["moves"]) + 1
    z["immediate_ko"] += len(ko)
    assert digest.hexdigest() == row["boards"]


def signature(moves):
    # The four fixed corpora have no pass moves. Recreate the signatures
    # from their indices rather than trusting identifiers in the cache.
    assert all(0 <= m < 361 for m in moves)
    text = "".join("BW"[i % 2] + "[" + chr(97 + m % 19) + chr(97 + m // 19) + "]"
                   for i, m in enumerate(moves))
    return hashlib.sha256(text.encode("ascii")).hexdigest()


def run(name, survey):
    stats = defaultdict(Counter)
    differences = []
    corpus = hashlib.sha256()
    with (DATA / (name + ".jsonl")).open() as rows:
        for line in rows:
            row = json.loads(line)
            assert signature(row["moves"]) == row["sig"]
            corpus.update(row["sig"].encode("ascii"))
            try:
                verify(row, stats, differences, survey and name != "selected")
            except Exception as ex:
                raise RuntimeError(f"{name} game {row['id']}") from ex
    assert corpus.hexdigest() == CORPORA[name], "Check fixture selection/order"
    assert tuple(stats.get(k, {}).get("branches", 0) for k in
                 ("ladder", "breaker", "escape", "snapback", "connect")) == BASELINE[name]
    print(json.dumps({"name": name, "stats": stats, "differences": differences}, sort_keys=True), flush=True)
    return len(differences)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sets", nargs="*", default=["pro"])
    parser.add_argument("--survey", action="store_true", help="Also read unlabelled ataris, excluding selected")
    args = parser.parse_args()
    if set(args.sets) - set(CORPORA):
        parser.error("Choose pro, first, last or selected")
    if sum(run(name, args.survey) for name in args.sets):
        raise SystemExit("Ladder reading differences need inspection")
