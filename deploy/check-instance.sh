#!/usr/bin/env bash
set -Eeuo pipefail

sudo -n nginx -t >/dev/null
systemctl is-active --quiet nginx
systemctl is-active --quiet docker
systemctl is-active --quiet certbot.timer

for attempt in {1..12}; do
  container=$(sudo -n docker inspect --format '{{.State.Status}} {{.State.Health.Status}} {{.RestartCount}}' panna)
  [[ "$container" == *" healthy "* ]] && break
  sleep 5
done
read -r state health restarts <<< "$container"
[[ "$state" == running && "$health" == healthy && "$restarts" -le 2 ]] || {
  echo "Panna container is unhealthy: $container" >&2
  exit 1
}

disk_used=$(df -P / | awk 'NR == 2 { gsub(/%/, "", $5); print $5 }')
[[ "$disk_used" =~ ^[0-9]+$ && "$disk_used" -lt 90 ]] || {
  echo "Root disk is too full: ${disk_used}%" >&2
  exit 1
}

if sudo -n grep -Eq '^RESEND_API_KEY=.+$' /etc/panna/panna.env; then
  systemctl is-active --quiet panna-reminders.timer
fi

printf 'Instance checks passed: container=%s, root disk=%s%%, memory available=%s kB\n' \
  "$container" "$disk_used" "$(awk '/MemAvailable:/ { print $2 }' /proc/meminfo)"
