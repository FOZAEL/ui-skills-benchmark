#!/bin/bash
# Runs inside the container from tools/agy/Dockerfile.
#   login                      Sign in to Google once. Open the address it prints and paste the code back here.
#   check                      Say if the sign-in works and how much of the plan is left.
#   make <at once> [types...]  Make every page that is missing, for all page types or only the named ones.
#                              Starts a page only when the plan has room for it, so no half-made page is thrown away.
#   pack                       Put the finished pages, without the skill copies, in /out/gemini-pages.tgz.
set -u
export M=${MODEL:-gemini-4-neon}
ring() { dbus-run-session -- bash -c 'printf "\n" | gnome-keyring-daemon --unlock --components=secrets > /dev/null 2>&1; "$@"' ring "$@"; }
signed() { export HOME; HOME=$(mktemp -d); mkdir -p $HOME/.local/share $HOME/.gemini/antigravity-cli; cp -a /auth/keyrings $HOME/.local/share/keyrings; cp -a /auth/home/.gemini/antigravity-cli/antigravity-oauth-token* "$HOME/.gemini/antigravity-cli/" 2>/dev/null; }
# What is left of the plan for Gemini, as "<weekly %> <five-hour %>". One page takes about 2.3% and 8.5%.
left() { (signed; ring agy usage 2>/dev/null; rm -rf "$HOME") | awk '/^Gemini Models/ { for (i = 1; i <= NF; i++) if ($i ~ /^[0-9.]+%$/) { if (/Weekly/) w = $i + 0; if (/Five Hour/) h = $i + 0 } } END { if (w != "" && h != "") print w, h }'; }
case ${1:-} in
  login) export HOME=/auth/home; mkdir -p $HOME/.local/share /auth/keyrings; ln -sfn /auth/keyrings $HOME/.local/share/keyrings; ring agy login --no-browser; ring agy login --status > /dev/null && echo "Signed in. You can close this window." || echo "Not signed in yet. Run the same command again.";;
  check) signed; ring agy login --status > /dev/null && echo "signed in" || echo "not signed in"; ring agy usage;;
  page)  # One page from the queue of "make". BUSY holds one file for each page that is being made.
    exec 9> "$BUSY/../gate-$(basename "$BUSY")"; flock 9
    while [ ! -f /runs/STOP ]; do
      n=$(($(ls "$BUSY" | wc -l) + 1)); for look in 1 2 3; do read -r w h <<< "$(left)"; [ -n "$w" ] && break; sleep "$((${PAUSE:-600} / 20))"; done
      # Without figures, go on: make-page.sh still stops the queue when the limit is reached.
      [ -z "${w:-}" ] || awk -v w="$w" -v h="$h" -v n="$n" 'BEGIN { exit !(w >= 3.5 * n && h >= 11 * n) }' && { echo "$(date -u +%H:%M) start $2/$3, left: week ${w:-?}%, five hours ${h:-?}%"; break; }
      [ "${said:-}" = "$w $h" ] || echo "$(date -u +%H:%M) waiting for room, left: week $w%, five hours $h%"; said="$w $h"; sleep "${PAUSE:-600}"
    done
    touch "$BUSY/$2-$3"; flock -u 9
    bash /arena/tools/make-page.sh /skills /runs "$2" "$3" "$M" 9>&-; mv "$BUSY/$2-$3" "$BUSY-ended/";;
  make)
    export BUSY; BUSY=$(mktemp -d); mkdir "$BUSY-ended"
    N=${2:-3}; shift 2; [ $# = 0 ] && set -- landing login checkout portfolio dashboard pricing product settings
    for round in $(seq 60); do
      mv -f /runs/STOP /runs/STOP.last 2>/dev/null
      left=(); for t in "$@"; do for s in none frontend-design hallmark impeccable design-taste-frontend ui-ux-pro-max; do [ -f /runs/$s/$t/$M/done ] || left+=("$s $t"); done; done
      [ ${#left[@]} = 0 ] && { echo "all done"; exit 0; }
      echo "$(date -u +%H:%M) round $round: ${#left[@]} pages to make"
      printf '%s\n' "${left[@]}" | xargs -P "$N" -L 1 bash "$0" page
      # Out of quota: wait and try again. Anything else that failed gets two more tries, then a person has to look.
      if [ -f /runs/STOP ]; then echo "The plan's limit is reached. Trying again in 20 minutes."; sleep 1200; else other=$((${other:-0} + 1)); [ $other = 3 ] && break; fi
    done
    echo "stopped with pages missing"; exit 1;;
  pack) tar czf /out/gemini-pages.tgz --exclude=.agents --exclude=.agent --exclude='*.failed-*' -C /runs . && ls -l /out/gemini-pages.tgz;;
  *) sed -n '2,7p' "$0"; exit 2;;
esac
