#!/bin/sh
# თამაშის საიტი (GitHub Pages): gh-pages ტოტზე მხოლოდ თამაშის ფაილები დევს.
# თამაშის ყოველი ცვლილების მერე:
#   app/site.sh && git push origin gh-pages
# მიმდინარე ტოტს და ფაილებს არ ეხება: ტოტი გიტის შიგნითვე იწყობა.
set -eu
cd "$(dirname "$0")/.."
node app/stamp.js
# ახალ კლონს საიტის ტოტი ჯერ არ აქვს
git fetch -q origin +refs/heads/gh-pages:refs/remotes/origin/gh-pages 2>/dev/null || true
D=$(mktemp -d); trap 'rm -rf "$D"' EXIT
export GIT_DIR="$(git rev-parse --absolute-git-dir)" GIT_WORK_TREE="$PWD" GIT_INDEX_FILE="$D/index"
git add -f index.html manifest.webmanifest sw.js css fonts icons js
# ფაილები ისე უნდა გაიცეს, როგორც დევს, Jekyll-ის გარეშე
git update-index --add --cacheinfo "100644,$(git hash-object -w --stdin </dev/null),.nojekyll"
T=$(git write-tree); P=$(git rev-parse -q --verify refs/remotes/origin/gh-pages || git rev-parse -q --verify refs/heads/gh-pages || true)
if [ -n "$P" ] && [ "$(git rev-parse "$P^{tree}")" = "$T" ]; then echo "საიტი უკვე ახალია"; exit 0; fi
C=$(printf '%s\n' "${1:-საიტი: თამაშის ახალი ვერსია}" | git commit-tree "$T" ${P:+-p "$P"})
git update-ref refs/heads/gh-pages "$C"
echo "gh-pages: $(git ls-tree -r --name-only "$C" | wc -l) ფაილი, $(git rev-parse --short "$C")"
