#!/bin/zsh
# Rebuild residents and restart the people dev server (tmux uwu-people, port 5201).
# tools/people/rebuild.sh [kind ...]   The server is stopped first: its texture cooker aborts when all files change under it.
cd "${0:A:h}/../.."
tmux kill-session -t uwu-people 2>/dev/null
node tools/people/build.mjs "$@" || exit 1
. ~/Projs/uwu-bird/.tools/env.sh
pnpm exec biome format --write src/entities/people/rig.generated.ts >/dev/null
tmux new-session -d -s uwu-people -c "$PWD" ". ~/Projs/uwu-bird/.tools/env.sh; pnpm exec vite --host 127.0.0.1 --port 5201 --strictPort 2>&1 | tee /tmp/uwu-people.log"
for i in {1..60}; do nc -z 127.0.0.1 5201 2>/dev/null && { sleep 2; echo "server up after $((i * 2)) s"; exit 0 }; sleep 2; done
echo "server did not come up"; tail -5 /tmp/uwu-people.log; exit 1
