#!/bin/zsh
cd "$(dirname "$0")" || exit 1
if [[ -x "$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node" && ( -z "$(command -v node)" || "$(command -v node)" == /Applications/ChatGPT.app/* ) ]]; then
  # The app-signed runtime cannot load the native ONNX module on macOS.
  runtime="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node"
elif command -v node >/dev/null; then
  runtime="$(command -v node)"
elif [[ -x /Applications/ChatGPT.app/Contents/Resources/node ]]; then
  runtime=/Applications/ChatGPT.app/Contents/Resources/node
else
  echo "Install Node.js 24 or newer from https://nodejs.org and try again."
  exit 1
fi
echo "Open http://127.0.0.1:4317 in Chrome. Keep this window open while using Glide."
exec "$runtime" server.mjs
