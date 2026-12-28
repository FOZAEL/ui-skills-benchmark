#!/bin/bash
# one.sh <skill|none> <page type> <model> <skill root> <runs folder>   Called by make-page.sh inside the page's own folder.
# Runs the Antigravity CLI once, with an empty home folder so nothing carries over from other pages.
set -u
S=$1; T=$2; M=$3; A=${4:-none}; G=$5; D=$PWD; s=$(date +%s); HERE=$(cd "$(dirname "$0")" && pwd)
export HOME; HOME=$(mktemp -d); trap 'rm -rf "$HOME"' EXIT
mkdir -p "$HOME/.local/share" "$HOME/.gemini/antigravity-cli" "$G/guard"
[ -d /auth/keyrings ] && cp -a /auth/keyrings "$HOME/.local/share/keyrings"
cp -a /auth/home/.gemini/antigravity-cli/antigravity-oauth-token* "$HOME/.gemini/antigravity-cli/" 2>/dev/null
# guard.py decides about every tool call. Its rules in settings.json say the same once more, and keep the sign-in and the web shut.
L=$G/guard/$S-$T-$s.jsonl
python3 "$HERE/guard.py" setup "$S" "$A" "$D" "$L"
X=(); [ "$S" = none ] && X=(--disable-slash-commands)
export D M; timeout 2400 dbus-run-session -- bash -c '
  printf "\n" | gnome-keyring-daemon --unlock --components=secrets > /dev/null 2>&1
  exec agy -p "$(cat prompt.txt)" --model "$M-xhigh" --mode accept-edits --output-format stream-json "$@"' agy "${X[@]}" < /dev/null > "$L.events" 2> "$L.err"
code=$?; cp "$L.events" events.jsonl; cp "$L.err" err.txt
echo "$S/$T/$M $(( $(date +%s)-s ))s html=$(wc -c < index.html 2>/dev/null) $(python3 - "$code" "$L" <<'PY' 2>&1 | tail -1
import collections, json, os, re, sys
result, tools = {}, collections.Counter()
for line in open("events.jsonl", encoding="utf8", errors="replace"):
    try: e = json.loads(line)
    except ValueError: continue
    if e.get("event") == "result": result = e["result"]
    s = e.get("step_update") or {}
    if s.get("step_type") == "tool" and s.get("state") == "DONE": tools[s.get("tool_name")] += 1
asked = [json.loads(l) for l in open(sys.argv[2])] if os.path.exists(sys.argv[2]) else []
result["tools_used"], result["refused"] = dict(tools), [[a["tool"], a["what"]] for a in asked if not a["ok"]]
json.dump(result, open("result.json", "w"))
made = result.get("status") == "SUCCESS" and os.path.exists("index.html") and os.path.getsize("index.html") > 3000
ok = made and len(asked) > 0  # a page made without the guard does not count
if ok: open("done", "w").write("1")
print("%s exit=%s %s tools=%s refused=%d %s" % ("OK" if ok else "FAILED", sys.argv[1], result.get("usage"), dict(tools), len(result["refused"]), "" if ok else "the guard did not run" if made else str(result.get("error") or open("err.txt").read())[:300].replace("\n", " ")))
PY
)" | tee -a "$G/log.txt"
if [ ! -f done ] && { [ $code = 3 ] || grep -qiE "quota|rate.?limit|usage limit|resource.?exhausted|limit reached" result.json err.txt; }; then touch "$G/STOP"; fi
exit 0
