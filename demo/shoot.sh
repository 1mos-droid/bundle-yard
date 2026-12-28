#!/usr/bin/env bash
# Makes the films in the README again, on a hidden screen. Needs Linux, Bun, Chromium and a built
# copy of https://github.com/1mos-droid/showrun (its demos/README.md says how to build it).
#
#   demo/shoot.sh ../showrun            both films
#   demo/shoot.sh ../showrun phone      or only one: phone or desktop
set -euo pipefail
showrun=$(realpath "${1:?Where is the Showrun folder?}")
cd "$(dirname "$0")/.."
export SHOWRUN_ACTION_PROGRAM=$showrun/demos/this-showrun.sh SHOWRUN_ACTION_VERSION="" SHOWRUN_ACTION_REPOSITORY=""
for film in ${2:-phone desktop}; do
	case $film in
		phone) screen=900x1640 window=--phone ;;
		desktop) screen=1360x900 window="--window --day=independence" ;;
		*) echo "There is no film $film." && exit 1 ;;
	esac
	SHOWRUN_ACTION_SCRIPT=demo/$film.yaml SHOWRUN_ACTION_SCREEN=$screen SHOWRUN_ACTION_START="bun demo/stage.ts $window" \
		bash "$showrun/.github/actions/shoot/shoot.sh"
done
