#!/bin/sh
# 이 프로젝트 폴더를 작업 폴더로 두고 Impeccable 명령을 실행한다.
cd "$(dirname "$0")" || exit 1
exec "/Users/chaemin/.claude/plugins/cache/impeccable/impeccable/4.9.1/skills/impeccable/scripts/impeccable" "$@"
