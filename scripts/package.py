"""Build the static, Docker and source ZIPs plus the standalone deployment manual."""

from pathlib import Path
from shutil import copyfile
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT.parent / "deliverables"
MANUAL = ROOT / "docs" / "使用与封装部署说明.md"
DOCKER_MANUAL = ROOT / "docs" / "Ubuntu-Docker部署.md"
DOCKER_CONFIG = ROOT / "deploy" / "docker"
RUNTIME_SUFFIXES = {".html", ".js", ".css", ".json", ".txt", ".ttf", ".webp"}


def write_archive(destination, entries):
    with NamedTemporaryFile(dir=destination.parent, delete=False) as temporary:
        archive_path = Path(temporary.name)
    try:
        with ZipFile(archive_path, "w", ZIP_DEFLATED) as archive:
            for file, name in entries:
                archive.write(file, name)
        archive_path.replace(destination)
    finally:
        archive_path.unlink(missing_ok=True)


def main():
    files = sorted(
        file for file in ROOT.rglob("*")
        if file.is_file() and not any(
            part.startswith(".") or part == "__pycache__"
            for part in file.relative_to(ROOT).parts
        )
    )
    runtime = [file for file in files if file.parent == ROOT and file.suffix in RUNTIME_SUFFIXES]
    docker_entries = [(DOCKER_CONFIG / name, name) for name in ("compose.yaml", "Caddyfile", "env.example")]
    docker_entries.append((DOCKER_MANUAL, DOCKER_MANUAL.name))
    if ROOT / "index.html" not in runtime or not all(
        file.is_file() for file in [MANUAL, *(file for file, _ in docker_entries)]
    ):
        raise SystemExit("A site entry point, deployment manual or Docker configuration is missing.")

    OUTPUT.mkdir(exist_ok=True)
    site = OUTPUT / "Type-Learn-static-site.zip"
    source = OUTPUT / "Type-Learn-complete-source.zip"
    docker = OUTPUT / "ENlab-Docker.zip"
    manual = OUTPUT / "ENlab-部署手册.md"
    write_archive(site, ((file, file.name) for file in runtime))
    write_archive(source, ((file, f"english-lab/{file.relative_to(ROOT).as_posix()}") for file in files))
    write_archive(docker, docker_entries + [(file, f"site/{file.name}") for file in runtime])
    copyfile(DOCKER_MANUAL, OUTPUT / DOCKER_MANUAL.name)
    copyfile(MANUAL, manual)
    for path in (site, source, docker, manual):
        print(path)


if __name__ == "__main__":
    main()
