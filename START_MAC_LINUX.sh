#!/bin/sh
cd "$(dirname "$0")" || exit 1
printf 'Open http://localhost:4173 in your browser\n'
python3 -m http.server 4173
