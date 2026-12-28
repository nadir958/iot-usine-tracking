#!/bin/sh
set -e

CONF_INC="/etc/nginx/conf.d/basic-auth.inc"
HTPASSWD_FILE="/etc/nginx/.htpasswd"

if [ -n "${BASIC_AUTH_USER:-}" ] && [ -n "${BASIC_AUTH_PASSWORD:-}" ]; then
  htpasswd -bc "$HTPASSWD_FILE" "$BASIC_AUTH_USER" "$BASIC_AUTH_PASSWORD" >/dev/null 2>&1
  chmod 640 "$HTPASSWD_FILE"
  cat > "$CONF_INC" <<EOF
auth_basic "IoT Usine Tracking";
auth_basic_user_file $HTPASSWD_FILE;
EOF
  echo "[NGINX] HTTP Basic Auth activée pour l'utilisateur ${BASIC_AUTH_USER}."
else
  echo "auth_basic off;" > "$CONF_INC"
  echo "[NGINX] HTTP Basic Auth désactivée (BASIC_AUTH_USER/BASIC_AUTH_PASSWORD non définis)."
fi
