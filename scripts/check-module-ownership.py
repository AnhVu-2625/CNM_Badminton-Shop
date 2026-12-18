"""Report files outside a member's module scope; never edit the working tree."""
import argparse
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = json.loads((ROOT / "config/module-ownership.json").read_text(encoding="utf-8"))


def owner(file):
    file = file.replace(chr(92), "/")
    for module in MANIFEST["modules"]:
        if any(file.startswith(module[key]) for key in ("backend", "frontend", "docs")):
            return module["member"]
    return "INTEGRATION"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--member", required=True, choices=["TV1", "TV2", "TV3", "TV4", "TV5"])
    parser.add_argument("--base", default="origin/Demo_Badminton_Shop")
    parser.add_argument("--worktree", action="store_true")
    parser.add_argument("--allow-integration", action="store_true")
    parser.add_argument("--files", nargs="+")
    args = parser.parse_args()
    files = set(args.files or [])
    if not args.files:
        commands = ([["diff", "--name-only", "HEAD"], ["ls-files", "--others", "--exclude-standard"]]
                    if args.worktree else [["diff", "--name-only", args.base + "...HEAD"]])
        for command in commands:
            result = subprocess.run(["git", *command], cwd=ROOT, text=True, encoding="utf-8", capture_output=True)
            if result.returncode:
                print(result.stderr, file=sys.stderr)
                return 2
            files.update(filter(None, result.stdout.splitlines()))
    blocked = [(file, owner(file)) for file in sorted(files)
               if owner(file) != args.member and not (owner(file) == "INTEGRATION" and args.allow_integration)]
    for file, file_owner in blocked:
        print(f"REVIEW [{file_owner}] {file}")
    if blocked:
        print(f"{len(blocked)} file(s) need coordination before merging.")
        return 1
    print(f"PASS: {len(files)} file(s) within {args.member}'s scope.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
