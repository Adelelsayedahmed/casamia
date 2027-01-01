#!/usr/bin/env bash
# Someone asks what the shop keeps about them, or to be forgotten (feature 006, the owner's guide,
# apps/backend/src/admin/README.md, "Someone asks about their data"). The answer is due within 6 working days.
#   bash person.sh copy      one file with everything, to send to them
#   bash person.sh erase     removes them, after showing what goes and what stays without their name
# It asks for their email, which so stays out of the server's list of typed commands.
set -euo pipefail
cd "$(dirname "$0")"

action="${1:-}"
if [ "$#" != 1 ] || { [ "$action" != copy ] && [ "$action" != erase ]; }; then
  echo "usage: bash person.sh copy | erase" >&2
  exit 2
fi
read -rp "Their email: " PERSON_EMAIL || true
export PERSON_EMAIL
person() {
  docker compose exec -T -e PERSON_EMAIL -e LOG_LEVEL=error medusa-server \
    medusa exec ./src/scripts/person.js "$@" < /dev/null
}

if [ "$action" = copy ]; then
  # Only the one who runs this can read it.
  umask 077
  file="person-$(date +%F-%H%M%S).json"
  # Stopped half-way, it leaves no file behind.
  trap 'rm -f "$file"' EXIT
  trap 'exit 130' INT TERM
  if ! person copy > "$file"; then
    cat "$file" >&2
    exit 1
  fi
  trap - EXIT
  echo "Saved in deploy/$file. Read it first: the team's own notes about them are in it."
  if grep -q '"foundByMobileOnly": true' "$file"; then
    echo "It has consultations with their mobile and no email, which may be a relative's: take those out."
  fi
  echo "Send it to them at that email, then delete it here."
  exit 0
fi

code=0
shown="$(person erase)" || code=$?
printf '%s\n' "$shown" | sed '/^Code: /d'
if [ "$code" != 0 ]; then exit "$code"; fi
also=()
if [[ "$shown" == *"Consultations with their mobile and no email"* ]]; then
  answer=""
  read -rp "Are those consultations theirs, to be erased too? Type yes or no: " answer || true
  case "$answer" in
    yes) also=(and-by-mobile) ;;
    no) ;;
    *)
      echo "Nobody was erased."
      exit 1
      ;;
  esac
fi
again=""
read -rp 'To erase them, type their email again: ' again || true
if [ "${again,,}" != "${PERSON_EMAIL,,}" ] || [ -z "$again" ]; then
  echo "Nobody was erased."
  exit 1
fi
# From here Ctrl+C does nothing: it would stop these words, not the work on the server.
trap '' INT
echo "Erasing them. This can take a minute."
person erase "$(printf '%s\n' "$shown" | sed -n 's/^Code: //p')" "${also[@]}"
