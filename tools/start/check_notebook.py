"""Check the week-2 ObsPy notebook (docs/start/notebooks/week-2-obspy.ipynb) by running it.

What it does: copies the notebook into a temporary folder and runs every cell, top to bottom,
with nbclient (at most 300 s per cell). The kernel is the Python that runs this script, never
another "python3" kernel installed for the user or another environment: the script gives
Jupyter its own kernel spec for sys.executable and checks, in an extra first cell, that the
kernel really runs there. The kernel gets ROCKETRUMBLE_SAMPLES = the repository's
docs/app/data/samples and ROCKETRUMBLE_OUTDIR = the temporary folder, so nothing is written
into the repository. It prints the time each part took (cells are tagged setup, part-a,
part-b, end) and fails (exit 1) on any cell error or a missing output: Part A's figure and
table, the pick line, the citations, and either "Part B done" (with its figure and files) or
"Part B skipped" in every Part B cell.

Run it with the Python of either conda env: rocketrumble-start (environment-start.yml, what
students install, D19) or rocketrumble (environment.yml, the project's), on Windows or Linux:

    python tools/start/check_notebook.py                # Part B runs if the data centers answer
    python tools/start/check_notebook.py --offline      # Part B must skip cleanly
    python tools/start/check_notebook.py --require-network   # fail if Part B was skipped
    python tools/start/check_notebook.py --keep DIR     # keep the executed notebook and its files
    python tools/start/check_notebook.py --save-figure  # copy the figure (Part B's if it ran,
                                                        # else Part A's) to
                                                        # docs/start/img/week-2-reference.png

Without "conda activate", on Windows:
C:\\Users\\<you>\\anaconda3\\envs\\rocketrumble-start\\python.exe (or ...\\envs\\rocketrumble\\...);
the script puts the env's DLL folders on the kernel's PATH itself.
"""
from __future__ import annotations

import argparse
import asyncio
import datetime as dt
import json
import os
import re
import shutil
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
NOTEBOOK = ROOT / "docs" / "start" / "notebooks" / "week-2-obspy.ipynb"
SAMPLES = ROOT / "docs" / "app" / "data" / "samples"
REFERENCE = ROOT / "docs" / "start" / "img" / "week-2-reference.png"
PARTS = ["setup", "part-a", "part-b", "end"]
# the group's pick format (docs/start/how-we-work.md): UTC ± s, station, channel, unit, band, what
PICK = re.compile(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\dZ ± \d+\.\d s, \w+\.\w+, \w+, \S+, [\d.]+[–-][\d.]+ Hz, \w[\w ]*")


def this_python_kernel(folder: Path) -> str:
    """A kernel spec named "python3" in folder/kernels that starts sys.executable, first on
    Jupyter's search path (JUPYTER_PATH comes before the user's and the environments' kernel
    folders). Returns the kernel name."""
    spec = folder / "kernels" / "python3"
    spec.mkdir(parents=True)
    (spec / "kernel.json").write_text(json.dumps({
        "argv": [sys.executable, "-m", "ipykernel_launcher", "-f", "{connection_file}"],
        "display_name": f"Python 3 ({sys.prefix})", "language": "python"}), encoding="utf-8")
    os.environ["JUPYTER_PATH"] = os.pathsep.join(
        [str(folder)] + [p for p in os.environ.get("JUPYTER_PATH", "").split(os.pathsep) if p])
    return "python3"


def same_file(a: str, b: str) -> bool:
    norm = lambda p: os.path.normcase(os.path.realpath(p))  # noqa: E731
    return norm(a) == norm(b)


def kernel_env(outdir: Path, offline: bool) -> None:
    """Environment the kernel inherits (nbclient starts it from this process)."""
    os.environ["ROCKETRUMBLE_SAMPLES"] = str(SAMPLES)
    os.environ["ROCKETRUMBLE_OUTDIR"] = str(outdir)
    os.environ.pop("ROCKETRUMBLE_OFFLINE", None)
    if offline:
        os.environ["ROCKETRUMBLE_OFFLINE"] = "1"
    os.environ.setdefault("PYTHONUTF8", "1")
    if os.name == "nt":
        # As "conda activate" would: SciPy's BLAS (MKL or OpenBLAS) needs the env's
        # Library\bin on PATH.
        dirs = [Path(sys.prefix, *p) for p in (("Library", "bin"), ("Library", "mingw-w64", "bin"),
                                                ("Library", "usr", "bin"), ("Scripts",))]
        extra = [str(d) for d in dirs if d.is_dir()]
        os.environ["PATH"] = os.pathsep.join(extra + [sys.prefix, os.environ.get("PATH", "")])
        # zmq and the default Proactor loop do not mix on Windows
        if hasattr(asyncio, "WindowsSelectorEventLoopPolicy"):
            asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())


def cell_text(cell) -> str:
    """All text a code cell printed (stdout, stderr, plain-text results)."""
    out = []
    for o in cell.get("outputs", []):
        if o.get("output_type") == "stream":
            out.append(o.get("text", ""))
        elif o.get("output_type") in ("execute_result", "display_data"):
            out.append(o.get("data", {}).get("text/plain", ""))
    return "".join(out)


def seconds(cell) -> float:
    ex = cell.get("metadata", {}).get("execution", {})
    a, b = ex.get("iopub.execute_input"), ex.get("shell.execute_reply")
    if not (a and b):
        return 0.0
    parse = lambda s: dt.datetime.fromisoformat(s.replace("Z", "+00:00"))  # noqa: E731
    return (parse(b) - parse(a)).total_seconds()


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--offline", action="store_true",
                    help="set ROCKETRUMBLE_OFFLINE=1 and check that Part B skips cleanly")
    ap.add_argument("--require-network", action="store_true",
                    help="fail if Part B was skipped (without --offline)")
    ap.add_argument("--keep", metavar="DIR", help="copy the executed notebook and its files here")
    ap.add_argument("--save-figure", action="store_true",
                    help=f"copy the figure to {REFERENCE.relative_to(ROOT).as_posix()}")
    ap.add_argument("--timeout", type=int, default=300, help="seconds per cell (default 300)")
    args = ap.parse_args()
    if args.offline and args.require_network:
        ap.error("--offline and --require-network contradict each other")
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    try:
        import nbformat
        from nbclient import NotebookClient
        from nbclient.exceptions import CellExecutionError
    except ImportError as err:
        print(f"FAIL: {err}. Install the notebook packages: conda env update -n "
              "rocketrumble-start -f environment-start.yml (or rocketrumble, environment.yml)")
        return 1

    problems: list[str] = []
    with tempfile.TemporaryDirectory(prefix="rr-week2-") as tmp, \
            tempfile.TemporaryDirectory(prefix="rr-kernel-") as kernel_dir:
        work = Path(tmp)
        nb_path = work / NOTEBOOK.name
        shutil.copy2(NOTEBOOK, nb_path)
        kernel_env(work, args.offline)
        kernel = this_python_kernel(Path(kernel_dir))
        nb = nbformat.read(nb_path, as_version=4)
        # an extra first cell, in this copy only: which Python the kernel runs
        probe = nbformat.v4.new_code_cell('import sys\nprint("Kernel Python:", sys.executable)')
        probe.metadata["tags"] = ["setup"]
        nb.cells.insert(0, probe)
        print(f"Running {NOTEBOOK.relative_to(ROOT).as_posix()} in {work}"
              f" ({'offline' if args.offline else 'network allowed'})")

        client = NotebookClient(nb, timeout=args.timeout, kernel_name=kernel,
                                resources={"metadata": {"path": str(work)}}, record_timing=True)
        t_start = time.perf_counter()
        try:
            client.execute()
        except CellExecutionError as err:
            problems.append(f"a cell failed:\n{err}")
        except Exception as err:  # kernel died, timeout, ...
            problems.append(f"the run stopped: {type(err).__name__}: {err}")
        wall = time.perf_counter() - t_start
        nbformat.write(nb, work / "week-2-obspy.executed.ipynb")

        # times per part
        per_part = {p: 0.0 for p in PARTS}
        for cell in nb.cells:
            if cell.cell_type == "code":
                tag = next((t for t in cell.metadata.get("tags", []) if t in per_part), "end")
                per_part[tag] += seconds(cell)
        print("Time per part: " + ", ".join(f"{p} {s:.1f} s" for p, s in per_part.items())
              + f"; {wall:.1f} s in all, kernel start included")

        ran = re.search(r"Kernel Python: (.+)", cell_text(nb.cells.pop(0)))
        if ran and same_file(ran.group(1).strip(), sys.executable):
            print("Kernel Python:", ran.group(1).strip())
        else:
            problems.append(f"the kernel ran {ran.group(1).strip() if ran else 'no Python we could see'},"
                            f" not {sys.executable}")

        code = [c for c in nb.cells if c.cell_type == "code"]
        text = "\n".join(cell_text(c) for c in code)
        for c in code:
            for o in c.get("outputs", []):
                if o.get("output_type") == "error":
                    problems.append(f"error output in cell {c.get('id')}: {o.get('ename')}")
                elif o.get("output_type") == "stream" and o.get("name") == "stderr":
                    print(f"  note: stderr in cell {c.get('id')}: {o.get('text', '').strip()[:200]}")

        # Part A's outputs
        fig_a = sorted(work.glob("*-week2-pressure-velocity.png"))
        if not fig_a:
            problems.append("Part A's figure (*-week2-pressure-velocity.png) is missing")
        if not sorted(work.glob("*-week2-noise-and-peaks.csv")):
            problems.append("the noise table (*-week2-noise-and-peaks.csv) is missing")
        pick = PICK.search(text)
        if pick:
            print("Pick:", pick.group(0))
        else:
            problems.append("no pick line in the pick format")
        for doi in ("https://doi.org/10.7914/SN/CI", "https://doi.org/10.7914/SN/SB"):
            if doi not in text:
                problems.append(f"citation {doi} not printed")

        # Part B: done, or skipped cleanly in every cell
        part_b = [c for c in code if "part-b" in c.metadata.get("tags", [])]
        done = "Part B done" in text
        if done:
            print("Part B done")
            fig_b = sorted(work.glob("*-week2-full-response.png"))
            for pattern in ("*-week2-full-response.png", "*-week2.mseed", "*-week2.xml"):
                if not list(work.glob(pattern)):
                    problems.append(f"Part B ran but {pattern} is missing")
            if args.offline:
                problems.append("Part B ran although --offline was given")
        else:
            # Skipped cleanly: from the first cell that says so (the network check, or a
            # request that failed) to the last, every Part B cell prints "Part B skipped".
            fig_b = []
            skips = [i for i, c in enumerate(part_b) if "Part B skipped" in cell_text(c)]
            first = skips[0] if skips else len(part_b)
            unclean = [c.get("id") for c in part_b[first:] if "Part B skipped" not in cell_text(c)]
            if not skips or unclean:
                problems.append(f"Part B neither done nor skipped cleanly (cells {unclean or 'all'})")
            else:
                reason = next(l for l in cell_text(part_b[first]).splitlines() if "Part B skipped" in l)
                print(f"Part B skipped from cell {part_b[first].get('id')} on: {reason.strip()}")
                if args.offline and first != 0:
                    problems.append("with --offline, Part B's first cell should have skipped")
            if args.require_network:
                problems.append("Part B was skipped but --require-network was given")

        if args.save_figure and not problems:
            src = (fig_b or fig_a)[0]
            REFERENCE.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(src, REFERENCE)
            print(f"Saved {src.name} as {REFERENCE.relative_to(ROOT).as_posix()}")
        if args.keep:
            keep = Path(args.keep).resolve()
            shutil.copytree(work, keep, dirs_exist_ok=True)
            print("Kept the executed notebook and its files in", keep)

    if problems:
        print("\nFAIL:")
        for p in problems:
            print(" -", p)
        return 1
    print("OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
