#!/usr/bin/env bash
# Makes demo.mp4 and demo.gif again, on a hidden screen. Needs Linux, Bun, Chromium and a built
# copy of https://github.com/1mos-droid/showrun (its demos/README.md says how to build it).
#
#   demo/shoot.sh ../showrun
set -euo pipefail
showrun=$(realpath "${1:?Where is the Showrun folder?}")
cd "$(dirname "$0")/.."
export SHOWRUN_ACTION_SCRIPT=demo/demo.yaml SHOWRUN_ACTION_SCREEN=1360x900
export SHOWRUN_ACTION_START="bun demo/stage.ts --window" SHOWRUN_ACTION_PROGRAM=$showrun/demos/this-showrun.sh
export SHOWRUN_ACTION_VERSION="" SHOWRUN_ACTION_REPOSITORY=""
exec bash "$showrun/.github/actions/shoot/shoot.sh"
