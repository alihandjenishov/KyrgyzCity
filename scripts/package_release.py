"""Package source, production frontend, and an optional Windows x64 runtime."""
from argparse import ArgumentParser
from hashlib import sha256
import json
import os
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
NAME = "Kyrgyz-City-Original-Enhanced"
EXCLUDED = {".git", ".venv", "node_modules", "__pycache__", ".pytest_cache", "runtime", "test-results"}
LOCAL_NAMES = {".env", "launch.log", "setup.log", "tsconfig.tsbuildinfo"}


def project_files():
    for parent, directories, names in os.walk(ROOT):
        directories[:] = sorted(name for name in directories if name not in EXCLUDED)
        for name in sorted(names):
            path = Path(parent) / name
            if path.is_symlink() or name in LOCAL_NAMES:
                continue
            if name.startswith(".env.") and name != ".env.example":
                continue
            if path.suffix not in {".zip", ".pyc", ".pem", ".key"}:
                yield path, path.relative_to(ROOT).as_posix()


def package(output, runtime):
    if not (ROOT / "static/app/.vite/manifest.json").is_file():
        raise SystemExit("Run npm --prefix frontend run build first.")
    if runtime and not (runtime / "python/python.exe").is_file():
        raise SystemExit("Expected an official Windows x64 Python runtime.")
    files = list(project_files())
    if runtime:
        files += [(path, "runtime/" + path.relative_to(runtime).as_posix())
                  for path in sorted(runtime.rglob("*")) if path.is_file()]
    output.parent.mkdir(parents=True, exist_ok=True)
    hashes = {}
    with ZipFile(output, "w", ZIP_DEFLATED, compresslevel=7) as bundle:
        for path, name in files:
            payload = path.read_bytes()
            bundle.writestr(f"{NAME}/{name}", payload)
            hashes[name] = sha256(payload).hexdigest()
        bundle.writestr(f"{NAME}/SHA256.json", json.dumps(hashes, indent=2))
    with ZipFile(output) as bundle:
        assert bundle.testzip() is None
        for name, digest in hashes.items():
            assert sha256(bundle.read(f"{NAME}/{name}")).hexdigest() == digest, name
    print(f"{output.name}: {len(hashes)} files, {output.stat().st_size} bytes")
    print(sha256(output.read_bytes()).hexdigest())


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--runtime", type=Path)
    arguments = parser.parse_args()
    package(arguments.output, arguments.runtime)
