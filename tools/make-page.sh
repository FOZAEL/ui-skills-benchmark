#!/bin/bash
# make-page.sh <skills folder> <runs folder> <skill|none> <page type> <model>
# Makes one page in its own empty folder. The first finished result is kept.
# <model> is a model ID, without "claude-" for Claude. Claude pages are made with Claude Code, Gemini pages with the Antigravity CLI (see tools/agy). A file named STOP in the runs folder ends a queue early.
set -u
SKILLS=$(cd "$1" && pwd); mkdir -p "$2"; G=$(cd "$2" && pwd); S=$3; T=$4; M=$5; D=$G/$S/$T/$M; HERE=$(cd "$(dirname "$0")" && pwd)
# No secrets and no outside services for the skill.
# Model access only: drop every other key, and use an empty home so no personal settings apply.
unset AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN GH_TOKEN GITHUB_TOKEN CLOUDSDK_AUTH_ACCESS_TOKEN CLAUDE_CODE_MESSAGING_TOKEN CLAUDE_CODE_USER_EMAIL CLAUDE_CODE_SESSION_OWNER OPENAI_API_KEY TOGETHER_API_KEY CLAUDE_ADDITIONAL_DIRECTORIES CLAUDE_AFTER_LAST_COMPACT
export HOME=/tmp/genhome IMPECCABLE_OFFLINE=1 DO_NOT_TRACK=1; mkdir -p $HOME
# Some skills can open a browser and look at their own page. The others can't, so nobody gets one.
for b in google-chrome google-chrome-stable chromium chromium-browser; do command -v $b >/dev/null && { echo "Found $b. Make pages on a machine or in a container without a browser." >&2; exit 1; }; done
[ -f "$D/done" ] && exit 0
[ -f "$G/STOP" ] && exit 0
[ -d "$D" ] && mv "$D" "$D.failed-$(date +%s)"
mkdir -p "$D"; P=$(python3 -c "import json;print(next(t['prompt'] for t in json.load(open('$HERE/plan.json'))['types'] if t['slug']=='$T'))")
SK=""; TOOLS="Read,Write,Edit,Glob,Grep"; X=(--disable-slash-commands)
SAY="If you run its scripts, run one plain command at a time from the current folder, without pipes, variables or other folders."
if [ "$S" != none ] && [[ $M == gemini-* ]]; then
  # Impeccable ships its own copy for Antigravity, which lives in .agent. The other skills are the same for every tool.
  A=.agents; [ "$S" = impeccable ] && A=.agent
  mkdir -p "$D/$A/skills"; cp -a "$SKILLS/$S" "$D/$A/skills/$S"; SK="Use the $S skill that is installed in this project. $SAY"
elif [ "$S" != none ]; then
  mkdir -p "$D/.claude/skills"; cp -a "$SKILLS/$S" "$D/.claude/skills/$S"; SK="Use the $S skill that is installed in this project. $SAY"; TOOLS="Skill,$TOOLS,Bash"
  K=.claude/skills/$S/scripts; A=("Skill($S)" "Read" "Write" "Edit" "Glob" "Grep")
  for p in "$K" "$D/$K" "./$K" "\"$K" "\"$D/$K"; do case $S in
    ui-ux-pro-max) A+=("Bash(python3 $p/search.py *)" "Bash(python $p/search.py *)");;
    impeccable) A+=("Bash($p/impeccable *)" "Bash(sh $p/impeccable *)" "Bash(bash $p/impeccable *)");;
    hallmark) A+=("Bash(node $p/sloplint.mjs *)" "Bash(node $p/theme.mjs *)");;
    design-taste-frontend) A+=("Bash(node $p/*)");;
  esac; done
  N="Skill(dataviz) Skill(update-config) Skill(keybindings-help) Skill(code-review) Skill(simplify) Skill(fewer-permission-prompts) Skill(loop) Skill(claude-api) Skill(workflow-authoring) Skill(run) Skill(plugin-authoring) Skill(init) Skill(security-review)"
  X=(--allowedTools "${A[@]}" --disallowedTools $N "Bash(node *install-hook*)")
fi
{ echo "$P"; [ -n "$SK" ] && echo "$SK"; cat <<'P2'

Write one file, index.html, in the current folder.
- Put all CSS and JavaScript inside the file. Do not load any outside file, image or library. Links to Google Fonts are allowed.
- Design for a desktop window 1440 pixels wide. The page can scroll.
- Make a light and a dark version in the same file. Light is the default. Setting data-theme="dark" on the html element must show the dark version.
- Write realistic content. Do not use lorem ipsum.
- No one can answer questions while you work, so make every decision yourself.
P2
} > "$D/prompt.txt"
cd "$D"; s=$(date +%s)
if [[ $M == gemini-* ]]; then exec bash "$HERE/agy/one.sh" "$S" "$T" "$M" "${A:-}" "$G"; fi
timeout 2400 claude -p --model claude-$M --effort xhigh --output-format json --strict-mcp-config --setting-sources project --permission-mode acceptEdits --permission-prompts none --no-session-persistence --tools "$TOOLS" "${X[@]}" < prompt.txt > result.json 2> err.txt
echo "$S/$T/$M $(( $(date +%s)-s ))s html=$(wc -c < index.html 2>/dev/null) $(python3 - <<'PY' 2>&1 | tail -1
import json,os
r=json.load(open('result.json'));u=r['usage'];ok=not r.get('is_error') and os.path.exists('index.html') and os.path.getsize('index.html')>3000
if ok: open('done','w').write('1')
print('%s usd=%.3f out=%d turns=%s denied=%d %s'%('OK' if ok else 'FAILED',r['total_cost_usd'],u['output_tokens'],r.get('num_turns'),len(r['permission_denials']),'' if ok else str(r.get('result'))[:160]))
PY
)" >> "$G/log.txt"
[ ! -f "$D/done" ] && grep -qiE "usage limit|limit reached|hit your .*limit|out of .*usage" "$D/result.json" "$D/err.txt" && touch "$G/STOP"
exit 0
