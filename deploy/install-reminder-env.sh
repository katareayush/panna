#!/usr/bin/env bash
set -Eeuo pipefail

IFS= read -r resend_key
[[ "$resend_key" == re_* && "$resend_key" != *$'\n'* ]] || { echo 'Invalid Resend key.' >&2; exit 2; }

environment=/etc/panna/panna.env
test -f "$environment"
temporary=$(mktemp /etc/panna/panna.env.XXXXXX)
trap 'rm -f "$temporary"' EXIT
chmod 600 "$temporary"
grep -vE '^(RESEND_API_KEY|PANNA_REMINDER_FROM)=' "$environment" > "$temporary" || true
printf 'RESEND_API_KEY=%s\nPANNA_REMINDER_FROM=Panna <reading@panna.katareayush.com>\n' "$resend_key" >> "$temporary"
mv "$temporary" "$environment"
