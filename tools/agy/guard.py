"""
Decides what Gemini may do while it makes a page, so it has the same means the Claude pages had:
read, search and write files in its own folder, and run the skill's own scripts.
Anything else gets a plain "not available" back, and the model can go on without it.

  guard.py setup <skill|none> <skill root> <page folder> <log file>   writes the settings for one run into the home folder
  guard.py ask ...the same...                                         answers one request from the Antigravity CLI
"""
import json, os, re, shlex, sys

todo, skill, root, here, log = sys.argv[1:]
SCRIPTS = {"ui-ux-pro-max": (["python3", "python"], r"search\.py"), "impeccable": (["sh", "bash", ""], "impeccable"),
           "hallmark": (["node"], r"(?:sloplint|theme)\.mjs"), "design-taste-frontend": (["node"], r"[\w-]+\.mjs")}
LOOK = ["ls", "cat", "head", "tail", "wc", "grep", "find", "pwd"]  # Claude has its own tools for these
NOT_HERE = re.compile(r"web|url|browser|image|subagent|mcp|resource|schedule|workflow|ask_|send_message|notebook_execution|marketplace|plugin|send_command_input|sed_file", re.I)
# One plain command: no chains, pipes, redirects or variables, except as text inside quotes.
PLAIN = r"""(?:[^;&|`$<>\n"'\\]|\\[^\n]|"(?:[^"`$\n\\]|\\[^\n])*"|'[^'\n]*')*"""

def patterns():
    yield "(?:%s)(?: %s)?" % ("|".join(LOOK), PLAIN)
    if skill in SCRIPTS:
        runs, name = SCRIPTS[skill]
        plain = lambda t: re.sub(r"([.+*?()|\[\]{}^$\\])", r"\\\1", t)
        file = "(?:%s/|\\./)?%s/%s" % (plain(here), plain(f"{root}/skills/{skill}/scripts"), name)
        yield "(?:%s)(?:\"%s\"|%s)(?: %s)?" % ("|".join(r + " " if r else "" for r in runs), file, file, PLAIN)

def inside(word):
    if re.match(r"-[^-].*/", word): return False  # a path glued to a short option, like -f/some/file
    word = word.split("=", 1)[1] if word.startswith("-") and "=" in word else word
    word = re.sub(r"^file://", "", word)
    path = os.path.normpath(os.path.join(here, word))
    return not word.startswith("~") and (path == here or path.startswith(here + "/"))

def allowed(line, cwd):
    if (cwd and os.path.normpath(cwd) != here) or not any(re.fullmatch(p, line) for p in patterns()):
        return False
    try:
        words = shlex.split(line)
    except ValueError:
        return False
    return words[0] not in LOOK or (all(map(inside, words[1:])) and not any(w.startswith(("-exec", "-ok", "-delete", "-fprint", "-fls")) for w in words))

if todo == "setup":
    home = os.environ["HOME"]
    secret = [f"read_file({d}/{f})" for d, _, fs in os.walk(home) for f in fs if "token" in f or "keyrings" in d]
    rules = {"allow": [f"command(regex:^{p}$)" for p in patterns()], "deny": ["read_url(*)", "execute_url(*)", "download_url(*)", "mcp(*)", "read_file(/auth)", *secret]}
    ask = shlex.join(["python3", os.path.abspath(__file__), "ask", *sys.argv[2:]])
    hooks = {"arena-guard": {"PreToolUse": [{"matcher": "*", "hooks": [{"type": "command", "command": ask, "timeout": 20}]}]}}
    for name, what in [("antigravity-cli/settings.json", {"permissions": rules}), ("config/hooks.json", hooks)]:
        os.makedirs(os.path.dirname(f"{home}/.gemini/{name}"), exist_ok=True)
        with open(f"{home}/.gemini/{name}", "w") as f:
            json.dump(what, f)
else:
    asked = json.load(sys.stdin)
    call, notes = asked.get("toolCall") or {}, asked.get("artifactDirectoryPath") or here  # its own scratch folder
    name, args = str(call.get("name")), call.get("args") or {}
    if name == "run_command":
        fine = allowed(str(args.get("CommandLine", "")).strip(), args.get("Cwd"))
    else:
        paths = [v for k, v in args.items() if isinstance(v, str) and v and re.search("path|file|dir|cwd", k, re.I)]
        fine = not NOT_HERE.search(name) and all(inside(p) or os.path.normpath(p).startswith(os.path.normpath(notes)) for p in paths)
    with open(log, "a") as f:
        f.write(json.dumps({"tool": name, "ok": fine, "what": args.get("CommandLine") or args.get("query") or next((str(v)[:200] for k, v in args.items() if re.search("path|file|dir", k, re.I)), "")}) + "\n")
    print(json.dumps({"decision": "allow"} if fine else {"decision": "deny", "reason": "This %s is not available here. Go on without it." % ("command" if name == "run_command" else "tool")}))
