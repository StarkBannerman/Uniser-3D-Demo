#!/bin/bash
# Re-render the three residential rooms for Sanraj's feedback batch.
#
# One Blender at a time, always: two jobs on this GPU turned an eight-minute
# cabin pass into two hours earlier in the project. Every pass retries up to
# three times and is judged on whether its EXR exists, not on Blender's exit
# code — the Metal backend throws an NSException and quits 0 often enough
# that trusting the status means converting a file that was never written.

BL=/Applications/Blender.app/Contents/MacOS/Blender
cd "$(dirname "$0")" || exit 1
LOG=/private/tmp/claude-501/s/424995571839/scratchpad/residential_render.log
: > "$LOG"

say() { echo "[chain] $(date +%H:%M:%S) $*" | tee -a "$LOG"; }

# run <outdir> <expected-exr-basename> <script> [blender args after --]
run() {
  local out="$1" exr="$2" script="$3"; shift 3
  if [ -f "$out/$exr" ]; then say "SKIP $exr (already on disk)"; return 0; fi
  local try
  for try in 1 2 3; do
    pkill -f "use-angle=metal" >/dev/null 2>&1
    say "START $script ${*} -> $exr (try $try)"
    "$BL" -b -P "$script" -- "$@" >>"$LOG" 2>&1
    if [ -f "$out/$exr" ]; then say "OK    $exr"; return 0; fi
    say "RETRY $exr — no EXR written"
    sleep 5
  done
  say "FAILED $exr after 3 tries"
  return 1
}

say "=== bedroom ==="
run out_bedroom passes_final_0001.exr        bedroom_build_v2.py --final          || exit 1
run out_bedroom passes_final_closed_0001.exr bedroom_build_v2.py --final --closed || exit 1
run out_bedroom passes_final_sheer_0001.exr  bedroom_build_v2.py --final --sheer  || exit 1

say "=== living ==="
run out_living passes_final_0001.exr        living_build_v2.py --final          || exit 1
run out_living passes_final_closed_0001.exr living_build_v2.py --final --closed || exit 1

# Fan frames last: they are border renders and cheap, and leaving them to the
# end means a failure in a full pass stops the chain before an hour of them.
say "=== bedroom fan sequence ==="
for i in $(seq 0 23); do
  if [ "$i" -eq 0 ]; then exr=passes_final_fan_0001.exr
  else exr=$(printf "passes_final_fan%02d_0001.exr" "$i"); fi
  run out_bedroom "$exr" bedroom_build_v2.py --final --fanblur --fanframe "$i" || exit 1
done

say "=== living fan sequence ==="
for i in $(seq 0 23); do
  if [ "$i" -eq 0 ]; then exr=passes_final_fan_0001.exr
  else exr=$(printf "passes_final_fan%02d_0001.exr" "$i"); fi
  run out_living "$exr" living_build_v2.py --final --fanblur --fanframe "$i" || exit 1
done

say "=== ALL RENDERS DONE ==="
