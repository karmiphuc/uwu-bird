#!/bin/sh
# sh tools/pages.sh: builds the game for GitHub Pages into .pages/ (relative addresses, so it runs in a folder).
# sh tools/pages.sh push: the same, then puts it on the branch gh-pages as one commit without history.
set -e
cd "$(dirname "$0")/.."
BASE=./ pnpm build:web
rm -rf .pages
rsync -a --exclude '*.gz' --exclude '*.br' --exclude _headers dist/ .pages/
# These the build tool writes with a leading slash, whatever the base.
sed -i.old -E 's#(href|src)="/(favicon|icon|manifest)#\1="./\2#' .pages/*.html
sed -i.old -E 's#"/(favicon|icon)#"./\1#; s#"(start_url|scope)": *"/"#"\1": "./"#' .pages/manifest.webmanifest
rm .pages/*.old
touch .pages/.nojekyll
[ "$1" = push ] || exit 0
[ -z "$(git status --porcelain -- src assets public index.html main.html)" ] || { echo "Commit first."; exit 1; }
export GIT_DIR="$(git rev-parse --absolute-git-dir)"
head=$(git rev-parse --short HEAD)
tree=$(cd .pages && export GIT_INDEX_FILE="$GIT_DIR/pages-index" GIT_WORK_TREE=. && rm -f "$GIT_INDEX_FILE" && git add -A -f . && git write-tree)
[ "$(git ls-tree -r "$tree" | wc -l)" -eq "$(find .pages -type f | wc -l)" ] || { echo "Not all files are in."; exit 1; }
commit=$(git commit-tree "$tree" -m "The game, built from $head

Co-Authored-By: Claude Code <noreply@anthropic.com>")
git push -f origin "$commit:refs/heads/gh-pages"
