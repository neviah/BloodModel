#!/usr/bin/env bash
# Requires Blood 0.0.28 and its native toolchain on PATH.
set -euo pipefail
root="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$root/.build" "$root/bin" "$root/generated"
cache="${BLOODMODEL_CACHE_DIR:-$root/.build}"
export TMPDIR="$root/.build" BLOOD_HOME="$cache/blood"
export BLOOD_CACHE_DIR="$cache/cache" BLOOD_CACHE="$cache/cache" BLOOD_DB="$cache/db"
if [[ -e "$root/.git" && -z "${BLOODMODEL_CACHE_DIR:-}" && "${1:-}" =~ ^--(setup|build|build-live|test)$ ]]; then
    echo 'Set BLOODMODEL_CACHE_DIR to an absolute directory outside Git for source builds. See README.md.' >&2
    exit 2
fi
case "${1:-}" in
  --build-live) (cd "$root/live" && BLOOD_DB="$cache/db-live" blood build --opt 1 --target wasm32-unknown-unknown --emit cdylib -o "$root/bin/bloodlive.wasm"); exit ;;
  --setup-pose) exec node "$root/tools/pose.mjs" --install ;;
  --pose) exec node "$root/tools/pose.mjs" "$2" "$3" ;;
  --setup) (cd "$root/project" && blood pkg fetch && blood build bloodmodel.main -o "$root/bin/bloodmodel"); exit ;;
  --build) (cd "$root/project" && blood build bloodmodel.main -o "$root/bin/bloodmodel"); exit ;;
  --test) (cd "$root/project" && blood check && blood test); exit ;;
esac
live=0
if [[ ${1:-} == --live ]]; then
    shift
    [[ ${1:-} == --rig && $# -ge 4 ]] || { echo 'Use --live --rig FILE IMAGE DESIGN' >&2; exit 2; }
    live=1
fi
extra=()
if [[ ${1:-} == --rig && $# -ge 3 ]]; then
    extra=(--rig "$2")
    shift 2
fi
if [[ $# -lt 1 || ( $# -gt 4 && $# -ne 9 ) ]]; then
    echo 'Usage: bash bloodmodel.sh [--live] [--rig FILE] IMAGE [DESIGN [study|measure|fit [MASK [SIDE BACK on|off SIDE_MASK BACK_MASK]]]]' >&2
    exit 2
fi
design="${2:-auto}"
label="$design"
if [[ "$design" == *.json && -f "$design" ]]; then
    label="$(basename "$design" .json)"
else
    [[ "$design" =~ ^[a-zA-Z][a-zA-Z0-9_-]*$ ]] || { echo 'Invalid design name' >&2; exit 2; }
fi
file="$(basename "$1")"
stem="$root/generated/${file%.*}-$label"
if (( ${#extra[@]} )); then stem="$stem-rigged"; fi
if [[ "${3:-}" == fit ]]; then stem="$stem-fit"; fi
if [[ $# == 9 ]]; then stem="$stem-views"; fi
if [[ "${7:-}" == on ]]; then stem="$stem-baked"; fi
for suffix in '' .side .back; do
    for ext in png glb study.json mask.png match.json overlap.png views.json atlas.png live.html; do
        for arg in "$@" "${extra[@]}"; do
            if [[ "$stem$suffix.$ext" -ef "$arg" ]]; then
                echo 'Output would overwrite an input' >&2
                exit 2
            fi
        done
    done
done
"$root/bin/bloodmodel" "$1" "$design" "$stem" "${@:3}" "${extra[@]}"
if (( live )); then node "$root/tools/live.mjs" "$stem.glb"; fi
