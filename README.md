# TalkQuest / SpeakQuest(가칭) — 영어회화 마을

한국어를 쓰는 성인 왕초보가 하루 6~10분 생활 미션을 영어로 말하며 마을을 키우는 반응형 웹 게임 MVP.
유료 AI·STT·TTS API 없이 브라우저 `speechSynthesis` / `SpeechRecognition` / `MediaRecorder`를 사용한다.

- 기획·프롬프트 원본: `docs/source/`
- 구현 결정: `docs/DECISIONS.md` · 남은 작업: `docs/TASKS.md`
- 배포: `docs/DEPLOY_HEROKU.md`

## 실행

```bash
nvm use            # Node 26 (.nvmrc)
npm ci
npm run dev        # 개발 서버 (Vite)
npm test           # 도메인·콘텐츠·저장·서버 테스트 (Vitest)
npm run build      # 타입 검사 + 프로덕션 빌드 → dist/
npm start          # dist/를 server.js로 제공 (PORT, 기본 3000)
npm run test:e2e   # Playwright (빌드 후)
```

서버 동기화는 `DATABASE_URL`이 있으면 Postgres, 없으면 메모리 저장소로 동작한다. 앱 자체는 기기 내 IndexedDB만으로 완전히 동작한다.

콘텐츠는 **영어 전문가 검수 전 초안**이며, 앱의 기록은 앱 미션 안에서의 음성 응답 확인이지 발음 점수·CEFR 인증이 아니다.
