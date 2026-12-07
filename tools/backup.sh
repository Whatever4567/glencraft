#!/bin/bash
# push notes, tools and patch sources to origin modelz/workspace
cd /workspace/modelz-work/notes-wt || exit 1
rm -rf src tools && cp -r ../src ../tools . && cp ../PROGRESS.md ../NOTICES.md . 2>/dev/null
git add -A && git commit -qm "workspace backup $(date +%H:%M)" && git push -q 2>&1 | tail -1
