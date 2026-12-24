#!/usr/bin/env bash
# Run on the operator's Mac. No Docker or site login required.
set -euo pipefail
host=${1:?usage: promote.sh VPS_IP ZIP SHA256 EXPECTED_CURRENT}
zip=${2:?missing static zip}
digest=${3:?missing SHA256}
expected=${4:?use empty for a new server, otherwise current SHA}
sha=$(basename "$zip" .zip)
[[ $sha =~ ^[0-9a-f]{40}$ && $digest =~ ^[0-9a-f]{64}$ ]] || exit 2
[[ $expected == empty || $expected =~ ^[0-9a-f]{40}$ ]] || exit 2
[[ $host =~ ^[0-9.]+$ ]] || exit 2
test "$(shasum -a 256 "$zip" | awk '{print $1}')" = "$digest"
unzip -tq "$zip"
opts=(-o StrictHostKeyChecking=yes -o BatchMode=yes -o ConnectTimeout=15)
remote="deploy@$host"
tmp=$(ssh "${opts[@]}" "$remote" 'mktemp ./incoming.XXXXXXXXXX')
[[ $tmp =~ ^(\./)?incoming\.[a-zA-Z0-9]+$ ]] || exit 3
scp "${opts[@]}" "$zip" "$remote:$tmp"
ssh "${opts[@]}" "$remote" "bash -s -- $sha $digest $expected $tmp" <<'REMOTE'
set -euo pipefail
cd "$HOME"
trap 'rm -f -- "$4"' EXIT
exec 8>enlab/.promotion.lock
flock -n 8 || { echo '另一个发布正在运行'; exit 4; }
live=empty
if [[ -L enlab/site/current ]]; then live=$(cat enlab/site/current/version.txt); fi
[[ $live == "$3" ]] || { echo "线上版本已变更：${live}，停止发布"; exit 5; }
echo "$2  $4" | sha256sum -c -
mv -f "$4" "$1.zip"
bash enlab/release.sh publish "$1"
test "$(cat enlab/site/current/version.txt)" = "$1"
REMOTE
