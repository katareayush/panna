#!/usr/bin/env bash
set -Eeuo pipefail

release="${1:-}"
run_id="${2:-}"
[[ "$release" =~ ^[0-9a-f]{40}$ ]] || { echo 'Invalid release SHA' >&2; exit 2; }
[[ "$run_id" =~ ^[0-9]+$ ]] || { echo 'Invalid run ID' >&2; exit 2; }

archive="/home/ubuntu/panna-${release}.tar.gz"
release_dir="/home/ubuntu/panna-release-${release}"
previous="panna-previous-${run_id}"
test -f "$archive"
mkdir -p "$release_dir"
tar -xzf "$archive" -C "$release_dir"
cd "$release_dir"

sudo -n docker build --target builder -t "panna-migrate:${release}" .
sudo -n docker run --rm --env-file /etc/panna/panna.env "panna-migrate:${release}" node scripts/migrate.mjs
sudo -n docker build -t "panna-app:${release}" .

rollback() {
  sudo -n docker rm -f panna >/dev/null 2>&1 || true
  sudo -n docker rename "$previous" panna
  sudo -n docker start panna >/dev/null
  echo 'Deployment failed; previous container restored.' >&2
}

sudo -n docker stop panna >/dev/null
sudo -n docker rename panna "$previous"
if ! sudo -n docker run -d --name panna --restart unless-stopped \
  --env-file /etc/panna/panna.env \
  -p 127.0.0.1:3000:3000 "panna-app:${release}" >/dev/null; then
  rollback
  exit 1
fi

healthy=false
for attempt in {1..15}; do
  if curl --fail --silent --show-error --output /dev/null http://127.0.0.1:3000/api/health; then
    healthy=true
    break
  fi
  sleep 2
done
if [[ "$healthy" != true ]]; then
  sudo -n docker logs --tail 80 panna >&2
  rollback
  exit 1
fi

if [[ -f deploy/panna-reminders.service && -f deploy/panna-reminders.timer ]]; then
  if sudo -n grep -Eq '^RESEND_API_KEY=.+$' /etc/panna/panna.env &&
     sudo -n grep -Eq '^PANNA_REMINDER_FROM=.+$' /etc/panna/panna.env; then
    sudo -n install -m 644 deploy/panna-reminders.service /etc/systemd/system/panna-reminders.service
    sudo -n install -m 644 deploy/panna-reminders.timer /etc/systemd/system/panna-reminders.timer
    sudo -n systemctl daemon-reload
    sudo -n systemctl enable --now panna-reminders.timer
  else
    echo 'Reminder timer skipped: Resend delivery is not configured.'
  fi
fi

echo "Deployed ${release}; previous container is ${previous}."
