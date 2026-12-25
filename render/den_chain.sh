#!/bin/bash
# The den's three passes. Run after residential_chain.sh — one GPU, one job.
BL=/Applications/Blender.app/Contents/MacOS/Blender
cd "$(dirname "$0")" || exit 1
LOG=/private/tmp/claude-501/s/424995571839/scratchpad/den_render.log
: > "$LOG"
say() { echo "[den] $(date +%H:%M:%S) $*" | tee -a "$LOG"; }
run() {
  local out="$1" exr="$2" script="$3"; shift 3
  if [ -f "$out/$exr" ]; then say "SKIP $exr"; return 0; fi
  local try
  for try in 1 2 3; do
    pkill -f "use-angle=metal" >/dev/null 2>&1
    say "START ${*} -> $exr (try $try)"
    "$BL" -b -P "$script" -- "$@" >>"$LOG" 2>&1
    [ -f "$out/$exr" ] && { say "OK    $exr"; return 0; }
    say "RETRY $exr"; sleep 5
  done
  say "FAILED $exr"; return 1
}
run out_den passes_final_0001.exr        den_build_v5.py --final           || exit 1
run out_den passes_final_closed_0001.exr den_build_v5.py --final --closed  || exit 1
run out_den passes_final_screen_0001.exr den_build_v5.py --final --screen  || exit 1
say "=== DEN DONE ==="
