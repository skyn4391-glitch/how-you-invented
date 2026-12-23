#!/usr/bin/env bash
# Make this machine a GitHub Actions self-hosted runner for the private repository.
#
# Self-hosted runners cost no Actions minutes at all — GitHub only meters its own hosted runners — so the
# workflows run here unchanged while the repository stays private and its minutes stay blocked.
#
# On the VM (Ubuntu 24.04), from GitHub: Settings -> Actions -> Runners -> New self-hosted runner, copy the
# registration token it shows, then run:
#
#     bash ci/runner-setup.sh <registration-token>
#
# To fetch this script onto the VM with curl (replace the token with a short-lived GitHub token):
#     curl -sSL -H "Authorization: Bearer <github-token>" \
#       https://raw.githubusercontent.com/skyn4391-glitch/how-you-invented/main/ci/runner-setup.sh | bash -s -- <registration-token>
set -euo pipefail

token="${1:?usage: runner-setup.sh <registration-token>}"
repo="${REPO:-https://github.com/skyn4391-glitch/how-you-invented}"
dir="${RUNNER_DIR:-$HOME/actions-runner}"

case "$(uname -m)" in
  x86_64) arch=x64 ;;
  aarch64|arm64) arch=arm64 ;;
  *) echo "unknown machine $(uname -m)"; exit 1 ;;
esac
echo "runner arch: $arch"

# what the cast and the scene checks need on this machine: Blender's libraries, ffmpeg, python, curl
sudo apt-get update -qq
sudo apt-get install -y -qq curl tar gzip python3 python3-pip ffmpeg \
  libx11-6 libxi6 libxxf86vm1 libxfixes3 libxrender1 libgl1 libsm6 libxkbcommon0 libxext6

# the runner itself, latest release
mkdir -p "$dir" && cd "$dir"
v=$(curl -sS https://api.github.com/repos/actions/runner/releases/latest \
    | sed -n 's/.*"tag_name": *"v\([0-9.]*\)".*/\1/p' | head -1)
echo "runner version: $v"
curl -sSL --retry 3 -o runner.tar.gz \
  "https://github.com/actions/runner/releases/download/v$v/actions-runner-linux-$arch-$v.tar.gz"
tar -xzf runner.tar.gz && rm runner.tar.gz

./config.sh --url "$repo" --token "$token" --labels "self-hosted,linux,$arch" \
  --name "lorrieex-render" --work _work --unattended --replace

sudo ./svc.sh install "$USER"
sudo ./svc.sh start
sudo ./svc.sh status
