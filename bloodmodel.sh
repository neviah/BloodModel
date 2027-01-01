#!/usr/bin/env bash
# Requires Blood 0.0.28 and its native toolchain on PATH.
set -euo pipefail
root="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$root/.build" "$root/bin" "$root/generated"
cache="${BLOODMODEL_CACHE_DIR:-$root/.build}"
export TMPDIR="$root/.build" BLOOD_HOME="$cache/blood"
export BLOOD_CACHE_DIR="$cache/cache" BLOOD_CACHE="$cache/cache" BLOOD_DB="$cache/db"
if [[ -e "$root/.git" && -z "${BLOODMODEL_CACHE_DIR:-}" && "${1:-}" =~ ^--(setup|build|build-live|build-native|test)$ ]]; then
    echo 'Set BLOODMODEL_CACHE_DIR to an absolute directory outside Git for source builds. See README.md.' >&2
    exit 2
fi
case "${1:-}" in
  --build-native) (cd "$root/live" && BLOOD_DB="$cache/db-live" blood build --opt 1 --emit cdylib -o "$root/bin/libbloodlive.so"); exit ;;
  --build-live) (cd "$root/live" && BLOOD_DB="$cache/db-live" blood build --opt 1 --target wasm32-unknown-unknown --emit cdylib -o "$root/bin/bloodlive.wasm"); exit ;;
  --setup-pose) exec node "$root/tools/pose.mjs" --install ;;
  --pose) exec node "$root/tools/pose.mjs" "$2" "$3" ;;
  --setup) (cd "$root/project" && blood pkg fetch && blood build bloodmodel.main -o "$root/bin/bloodmodel"); exit ;;
  --build) (cd "$root/project" && blood build bloodmodel.main -o "$root/bin/bloodmodel"); exit ;;
  --test) (cd "$root/project" && blood check && blood test); exit ;;
esac
live=0
studio=0
engines=0
detail=0
game=0
batch=0
complete=0
review=0
sculpt=0
facial=0
plan=0
profile=0
terrain=
pbr=0
lod=
infer=
refine=0
speech=
rig=
while [[ ${1:-} == --* ]]; do
    case "$1" in
      --live) live=1 ;;
      --studio) studio=1 ;;
      --pbr) pbr=1 ;;
      --game) game=1 ;;
      --terrain) terrain="${2:?Expected terrain JSON}"; shift ;;
      --batch) batch=1 ;;
      --complete) complete=1 ;;
      --review) review=1 ;;
      --plan) plan=1 ;;
      --sculpt) sculpt=1 ;;
      --facial) facial=1; sculpt=1; review=1 ;;
      --assembly) rig=assembly ;;
      --profile) profile=1 ;;
      --lod) lod="${2:?Expected triangle count}"; shift ;;
      --infer) infer="${2:?Expected figure, creature or object}"; shift ;;
      --engines) engines=1 ;;
      --detail) detail=1 ;;
      --refine) refine=1 ;;
      --speech) speech="${2:?Expected speech JSON}"; detail=1; shift ;;
      --rig) rig="${2:?Expected rig JSON}"; shift ;;
      --auto-rig) rig=auto ;;
      *) echo "Unknown option $1" >&2; exit 2 ;;
    esac
    shift
done
if (( live || engines || detail )) && [[ -z "$rig" ]]; then echo 'Provide --rig FILE or --auto-rig' >&2; exit 2; fi
extra=()
if (( plan )); then
    if [[ $# != 1 || -n "$infer$rig" ]]; then echo 'Use --plan IMAGE' >&2; exit 2; fi
    set -- "$1" auto plan
fi
if [[ -n "$infer" ]]; then
    if [[ $# != 1 || ! "$infer" =~ ^(figure|object|creature)$ ]]; then echo 'Use --infer figure|object|creature IMAGE' >&2; exit 2; fi
    op=measure
    if (( refine )); then op=fit; fi
    set -- "$1" "$infer" "$op" - - - on - -
fi
if [[ -n "$lod" ]]; then
    if (( game )) || [[ ! "$lod" =~ ^[1-9][0-9]{0,7}$ ]]; then echo 'Choose --game or --lod COUNT' >&2; exit 2; fi
    extra+=(--lod "$lod")
fi
if (( sculpt )); then extra+=(--sculpt); fi
if (( facial )); then extra+=(--facial); fi
if (( review )); then extra+=(--review); fi
if (( complete )); then extra+=(--complete); fi
if (( profile )); then extra+=(--profile); fi
if [[ -n "$terrain" ]]; then extra+=(--terrain "$terrain"); fi
if (( batch )); then extra+=(--batch); fi
if (( game )); then extra+=(--game); fi
if (( pbr )); then extra+=(--pbr); fi
if (( refine )); then
    if (( $# == 2 )); then set -- "$@" fit - - - off - -; fi
    if [[ $# != 9 || "$3" != fit ]]; then echo 'Use --refine with IMAGE DESIGN or complete fit arguments' >&2; exit 2; fi
    extra+=(--refine)
fi
if (( detail )); then extra+=(--detail); fi
if [[ -n "$speech" ]]; then extra+=(--speech "$speech"); fi
if [[ -n "$rig" ]]; then extra+=(--rig "$rig"); fi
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
if [[ -n "$rig" ]]; then stem="$stem-rigged"; fi
if [[ "${3:-}" == fit ]]; then stem="$stem-fit"; fi
if [[ $# == 9 ]]; then stem="$stem-views"; fi
if [[ "${7:-}" == on ]]; then stem="$stem-baked"; fi
if [[ -n "$lod" ]]; then stem="$stem-$lod"; fi
if (( complete )); then stem="$stem-complete"; fi
if (( sculpt )); then stem="$stem-sculpt"; fi
if (( facial )); then stem="$stem-facial"; fi
if (( batch )); then stem="$stem-batch"; fi
if [[ -n "$terrain" ]]; then stem="$stem-trail"; fi
if (( game )); then stem="$stem-levels"; fi
if (( pbr )); then stem="$stem-pbr"; fi
for suffix in '' .side .back; do
    for ext in png glb game.glb distance.glb design.json plan.json draft.json anatomy.json study.json mask.png match.json overlap.png views.json atlas.png studio.png clay.png cel.png face.png face-clay.png face.json live.html rig.json physics.json refine.json refine.png; do
        for arg in "$@" "${extra[@]}"; do
            if [[ "$stem$suffix.$ext" -ef "$arg" ]]; then
                echo 'Output would overwrite an input' >&2
                exit 2
            fi
        done
    done
done
"$root/bin/bloodmodel" "$1" "$design" "$stem" "${@:3}" "${extra[@]}"
if (( engines )); then node "$root/tools/engine.mjs" "$stem.glb"; fi
if (( live )); then
    levels=()
    if (( game )); then levels+=(--levels); fi
    node "$root/tools/live.mjs" "$stem.glb" "${levels[@]}"
fi
if (( studio )); then
    export BLENDER_USER_RESOURCES="$root/.build/blender" XDG_CACHE_HOME="$root/.build/blender/cache"
    export BLENDER_USER_CONFIG="$root/.build/blender/config" PYTHONDONTWRITEBYTECODE=1
    "${BLOODMODEL_BLENDER:-blender}" -b --factory-startup --offline-mode --disable-autoexec --python-exit-code 1 --python "$root/tools/studio.py" -- "$stem.glb" "$stem.studio.png"
fi
