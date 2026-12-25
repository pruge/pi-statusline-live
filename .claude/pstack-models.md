# pstack configuration

역할별 모델과 추론 강도는 각 프로젝트의 `.claude/pstack-models.md`에서 지정한다. OpenBoard Goal의 개발·리뷰 모델은 프로젝트 `.kkolttugi.json`을 따른다. 이 홈 파일은 모델을 지정하지 않는다. 프로젝트 설정이 없거나 충돌하면 임의로 모델을 선택하지 말고 사용자에게 확인한다.

session hook: on
pi ask tool: off

- pstack의 `AskUserQuestion` 요구는 기존 Pi 확장의 `ask_user`로 수행한다. `pi ask tool: off`가 도구를 자동 매핑하지는 않는다. 자식에서 대화형 질문이 불가능하면 부모에게 질문을 반환하고 임의 결정하지 않는다.
- `poteto-mode`에서 내부 스킬을 요구하면 해당 파일 위치를 기준으로 `../<name>/SKILL.md`를 읽는다. 부모에 등록되지 않은 `/skill:architect` 등의 명령을 있다고 가정하지 않는다.
