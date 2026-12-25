#!/bin/sh
set -eu
cd "$(dirname "$0")"
if ! command -v java >/dev/null 2>&1; then
  echo "Java 25 or newer is required."
  exit 1
fi
JAVA_VERSION="$(java -version 2>&1 | awk -F '"' '/version/ {print $2; exit}')"
JAVA_MAJOR="$(printf '%s' "$JAVA_VERSION" | awk -F. '{print ($1 == "1") ? $2 : $1}')"
if [ -z "$JAVA_MAJOR" ] || [ "$JAVA_MAJOR" -lt 25 ]; then
  echo "Java 25+ required; found: ${JAVA_VERSION:-unknown}"
  exit 1
fi
if [ ! -f server.jar ]; then
  echo "Missing server.jar. Download the official Minecraft 26.4.1 server jar and place it here as server.jar."
  exit 1
fi
exec java -Xms2G -Xmx4G -jar server.jar nogui
