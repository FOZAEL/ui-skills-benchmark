#!/bin/bash
# get-skills.sh <folder>   Copies the five checked skills from GitHub. No installer runs.
# Each folder has to match the exact version that was read for the safety check, or this stops.
set -eu
mkdir -p "$1"; cd "$1"
get() { # name, repository, commit, folder in it, fingerprint of that folder
  git init -q ".git-$1"; cd ".git-$1"
  git fetch -q --depth 1 "https://github.com/$2" "$3"
  [ "$(git rev-parse "$3:$4")" = "$5" ] || { echo "$1 is not the version that was checked"; exit 1; }
  mkdir "../$1"; git archive "$3:$4" | tar x -C "../$1"; cd ..; rm -rf ".git-$1"; echo "$1 ok"
}
get frontend-design anthropics/skills 719bc4d770751e89b8937629f83a2f87bcdef070 skills/frontend-design d79e2a5bb4df4a386c2adcdd9ab8709bba28c3f6
get hallmark nutlope/hallmark 04977e15f3dfd6ee4b74c887dac3eb52665d6c92 skills/hallmark ac6d58803694c4b4c31567b6e1e47dd75fce8819
get impeccable pbakaus/impeccable 58fa66eaad7bd67fb51aa1dc0ad2161d1e4d1f4c .agent/skills/impeccable 053b28c153a58517b471f556033469376cf9115e
get design-taste-frontend Leonxlnx/taste-skill bada7b70eb0c0f0d59ebfeac5c3022d54646b0eb skills/taste-skill de5b177299737cfe1239e655fc0f38251b01bd3e
get ui-ux-pro-max nextlevelbuilder/ui-ux-pro-max-skill 813772fca40395c162d07851e652ce9f01d1c0f1 .claude/skills/ui-ux-pro-max d2f607d668d9d9110ef68f88a9aa79b7fce1cc80
