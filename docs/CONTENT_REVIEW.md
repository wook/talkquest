# 영어 표현 검수표 (CONTENT_REVIEW)

- 콘텐츠 2026.12.09-v1 · 판정 규칙 phrase-set-1 · seed status: `draft_english_review_required`
- **상태: 전문가 검수 전.** 아래 표는 seed에서 자동 생성했다. 검수자가 확인하기 전에는 어떤 행도 “검수 완료”로 바꾸지 않는다.
- 확인(checkpoint) 변형은 첫 제출 전 답을 화면에 보여주지 않지만, 모든 콘텐츠는 브라우저에 내려받아진다. 이는 학습용 비노출이지 공인 시험 보안이 아니다.
- 검수 관점: 자연스러움, 왕초보 난도, 허용 표현 누락(→ 지금은 “확인하지 못했어요”로 처리됨), knownMismatches가 정말 다른 의미인지, NPC 대사와 조건 일치.

## 자동 검증 경고

- M07-L1/t2: accepted "i will have it here" does not contain slot service=for here
- M07-C2/t2: accepted "i will have it here" does not contain slot service=for here
- M09-L1/t2: accepted "i will have it here" does not contain slot service=for here
- M09-C2/t2: accepted "i will have it here" does not contain slot service=for here
- M10-L1/t4: accepted "i will have it here" does not contain slot service=for here
- M10-C1/t4: accepted "i will have it here" does not contain slot service=for here

## M01 Lv1 옆집에 인사하기 (일반)

새 문형: `Hello.`, `My name is {name}.`, `I'm {name}.`  
어휘: hello(안녕), name(이름)

| 변형 | 턴 | NPC | 목표 | 예문 | 허용 표현 | 알려진 불일치 | 검수 상태 |
|---|---|---|---|---|---|---|---|
| M01-L1 (학습) | t1 | Hi! I live next door. | 이웃에게 인사하기 | Hello. | Hello. / Hi. / Hi there. / Hello there. | Goodbye. / Bye. | 전문가 검수 전 |
| M01-L1 (학습) | t2 | What's your name? | 게임 속 이름 Min으로 소개하기 | My name is Min. | My name is Min. / I'm Min. / I am Min. | I don't know. / I don't have a name. | 전문가 검수 전 |
| M01-L2 (학습) | t1 | Hi! I live next door. | 이웃에게 인사하기 | Hello. | Hello. / Hi. / Hi there. / Hello there. | Goodbye. / Bye. | 전문가 검수 전 |
| M01-L2 (학습) | t2 | What's your name? | 게임 속 이름 Yuna으로 소개하기 | My name is Yuna. | My name is Yuna. / I'm Yuna. / I am Yuna. | I don't know. / I don't have a name. | 전문가 검수 전 |
| M01-C1 (확인) | t1 | Hi! I live next door. | 이웃에게 인사하기 | Hello. | Hello. / Hi. / Hi there. / Hello there. | Goodbye. / Bye. | 전문가 검수 전 |
| M01-C1 (확인) | t2 | What's your name? | 게임 속 이름 Jin으로 소개하기 | My name is Jin. | My name is Jin. / I'm Jin. / I am Jin. | I don't know. / I don't have a name. | 전문가 검수 전 |
| M01-C2 (확인) | t1 | Hi! I live next door. | 이웃에게 인사하기 | Hello. | Hello. / Hi. / Hi there. / Hello there. | Goodbye. / Bye. | 전문가 검수 전 |
| M01-C2 (확인) | t2 | What's your name? | 게임 속 이름 Alex으로 소개하기 | My name is Alex. | My name is Alex. / I'm Alex. / I am Alex. | I don't know. / I don't have a name. | 전문가 검수 전 |

## M02 Lv2 나는 이런 사람이야 (일반)

새 문형: `I'm from {country}.`, `I'm a {job}.`  
어휘: Korea(한국), Japan(일본), developer(개발자), teacher(교사)

| 변형 | 턴 | NPC | 목표 | 예문 | 허용 표현 | 알려진 불일치 | 검수 상태 |
|---|---|---|---|---|---|---|---|
| M02-L1 (학습) | t1 | Where are you from? | Korea 출신이라고 말하기 | I'm from Korea. | I'm from Korea. / I am from Korea. / From Korea. | I'm from Japan. / I'm not from Korea. | 전문가 검수 전 |
| M02-L1 (학습) | t2 | What do you do? | developer라고 직업 말하기 | I'm a developer. | I'm a developer. / I am a developer. / I work as a developer. | I'm not a developer. / I'm a teacher. | 전문가 검수 전 |
| M02-L2 (학습) | t1 | Where are you from? | Japan 출신이라고 말하기 | I'm from Japan. | I'm from Japan. / I am from Japan. / From Japan. | I'm from Korea. / I'm not from Japan. | 전문가 검수 전 |
| M02-L2 (학습) | t2 | What do you do? | teacher라고 직업 말하기 | I'm a teacher. | I'm a teacher. / I am a teacher. / I work as a teacher. | I'm not a teacher. / I'm a developer. | 전문가 검수 전 |
| M02-C1 (확인) | t1 | Where are you from? | Korea 출신이라고 말하기 | I'm from Korea. | I'm from Korea. / I am from Korea. / From Korea. | I'm from Japan. / I'm not from Korea. | 전문가 검수 전 |
| M02-C1 (확인) | t2 | What do you do? | teacher라고 직업 말하기 | I'm a teacher. | I'm a teacher. / I am a teacher. / I work as a teacher. | I'm not a teacher. / I'm a developer. | 전문가 검수 전 |
| M02-C2 (확인) | t1 | Where are you from? | Japan 출신이라고 말하기 | I'm from Japan. | I'm from Japan. / I am from Japan. / From Japan. | I'm from Korea. / I'm not from Japan. | 전문가 검수 전 |
| M02-C2 (확인) | t2 | What do you do? | developer라고 직업 말하기 | I'm a developer. | I'm a developer. / I am a developer. / I work as a developer. | I'm not a developer. / I'm a teacher. | 전문가 검수 전 |

## M03 Lv3 오늘 기분은 어때 (일반)

새 문형: `I'm {feeling}, thanks.`, `How about you?`  
어휘: good(괜찮은), tired(피곤한), okay(괜찮은), happy(기쁜)

| 변형 | 턴 | NPC | 목표 | 예문 | 허용 표현 | 알려진 불일치 | 검수 상태 |
|---|---|---|---|---|---|---|---|
| M03-L1 (학습) | t1 | How are you today? | 기분이 good라고 말하기 | I'm good, thanks. | I'm good, thanks. / I'm good. / I am good. / good, thanks. | I'm not good. / I'm tired. | 전문가 검수 전 |
| M03-L1 (학습) | t2 | It's nice to see you. | 상대의 기분도 물어보기 | How about you? | How about you? / And you? / How are you? / What about you? | Goodbye. / No, thank you. | 전문가 검수 전 |
| M03-L2 (학습) | t1 | How are you today? | 기분이 tired라고 말하기 | I'm tired, thanks. | I'm tired, thanks. / I'm tired. / I am tired. / tired, thanks. | I'm not tired. / I'm good. | 전문가 검수 전 |
| M03-L2 (학습) | t2 | It's nice to see you. | 상대의 기분도 물어보기 | How about you? | How about you? / And you? / How are you? / What about you? | Goodbye. / No, thank you. | 전문가 검수 전 |
| M03-C1 (확인) | t1 | How are you today? | 기분이 okay라고 말하기 | I'm okay, thanks. | I'm okay, thanks. / I'm okay. / I am okay. / okay, thanks. | I'm not okay. / I'm good. | 전문가 검수 전 |
| M03-C1 (확인) | t2 | It's nice to see you. | 상대의 기분도 물어보기 | How about you? | How about you? / And you? / How are you? / What about you? | Goodbye. / No, thank you. | 전문가 검수 전 |
| M03-C2 (확인) | t1 | How are you today? | 기분이 happy라고 말하기 | I'm happy, thanks. | I'm happy, thanks. / I'm happy. / I am happy. / happy, thanks. | I'm not happy. / I'm good. | 전문가 검수 전 |
| M03-C2 (확인) | t2 | It's nice to see you. | 상대의 기분도 물어보기 | How about you? | How about you? / And you? / How are you? / What about you? | Goodbye. / No, thank you. | 전문가 검수 전 |

## M04 Lv4 못 알아들어도 괜찮아 (일반)

새 문형: `Could you say that again?`, `More slowly, please.`  
어휘: again(다시), slowly(천천히)

| 변형 | 턴 | NPC | 목표 | 예문 | 허용 표현 | 알려진 불일치 | 검수 상태 |
|---|---|---|---|---|---|---|---|
| M04-L1 (학습) | t1 | My name is Alex. | 다시 말해 달라고 요청하기 | Could you say that again, please? | Could you say that again, please? / Could you say that again? / Can you say that again? / Please say that again. / Again, please. | Please stop talking. / I understand everything. | 전문가 검수 전 |
| M04-L1 (학습) | t2 | My name is Alex. | 천천히 말해 달라고 요청하기 | Could you speak more slowly, please? | Could you speak more slowly, please? / Please speak more slowly. / More slowly, please. / Can you speak more slowly? | Please speak faster. / Please stop talking. | 전문가 검수 전 |
| M04-L2 (학습) | t1 | My name is Sam. | 다시 말해 달라고 요청하기 | Could you say that again, please? | Could you say that again, please? / Could you say that again? / Can you say that again? / Please say that again. / Again, please. | Please stop talking. / I understand everything. | 전문가 검수 전 |
| M04-L2 (학습) | t2 | My name is Sam. | 천천히 말해 달라고 요청하기 | Could you speak more slowly, please? | Could you speak more slowly, please? / Please speak more slowly. / More slowly, please. / Can you speak more slowly? | Please speak faster. / Please stop talking. | 전문가 검수 전 |
| M04-C1 (확인) | t1 | My name is Jamie. | 다시 말해 달라고 요청하기 | Could you say that again, please? | Could you say that again, please? / Could you say that again? / Can you say that again? / Please say that again. / Again, please. | Please stop talking. / I understand everything. | 전문가 검수 전 |
| M04-C1 (확인) | t2 | My name is Jamie. | 천천히 말해 달라고 요청하기 | Could you speak more slowly, please? | Could you speak more slowly, please? / Please speak more slowly. / More slowly, please. / Can you speak more slowly? | Please speak faster. / Please stop talking. | 전문가 검수 전 |
| M04-C2 (확인) | t1 | My name is Robin. | 다시 말해 달라고 요청하기 | Could you say that again, please? | Could you say that again, please? / Could you say that again? / Can you say that again? / Please say that again. / Again, please. | Please stop talking. / I understand everything. | 전문가 검수 전 |
| M04-C2 (확인) | t2 | My name is Robin. | 천천히 말해 달라고 요청하기 | Could you speak more slowly, please? | Could you speak more slowly, please? / Please speak more slowly. / More slowly, please. / Can you speak more slowly? | Please speak faster. / Please stop talking. | 전문가 검수 전 |

## M05 Lv5 환영 모임 관문 (관문)


| 변형 | 턴 | NPC | 목표 | 예문 | 허용 표현 | 알려진 불일치 | 검수 상태 |
|---|---|---|---|---|---|---|---|
| M05-L1 (학습) | t1 | What's your name? | 게임 속 이름 Min으로 소개하기 | My name is Min. | My name is Min. / I'm Min. / I am Min. | I don't know. / I don't have a name. | 전문가 검수 전 |
| M05-L1 (학습) | t2 | Where are you from? | Korea 출신이라고 말하기 | I'm from Korea. | I'm from Korea. / I am from Korea. / From Korea. | I'm from Japan. / I'm not from Korea. | 전문가 검수 전 |
| M05-L1 (학습) | t3 | How are you today? | 기분이 good라고 말하기 | I'm good, thanks. | I'm good, thanks. / I'm good. / I am good. / good, thanks. | I'm not good. / I'm tired. | 전문가 검수 전 |
| M05-L1 (학습) | t4 | I live near the park. | 다시 말해 달라고 요청하기 | Could you say that again, please? | Could you say that again, please? / Could you say that again? / Can you say that again? / Please say that again. / Again, please. | Please stop talking. / I understand everything. | 전문가 검수 전 |
| M05-L2 (학습) | t1 | What's your name? | 게임 속 이름 Yuna으로 소개하기 | My name is Yuna. | My name is Yuna. / I'm Yuna. / I am Yuna. | I don't know. / I don't have a name. | 전문가 검수 전 |
| M05-L2 (학습) | t2 | Where are you from? | Japan 출신이라고 말하기 | I'm from Japan. | I'm from Japan. / I am from Japan. / From Japan. | I'm from Korea. / I'm not from Japan. | 전문가 검수 전 |
| M05-L2 (학습) | t3 | How are you today? | 기분이 tired라고 말하기 | I'm tired, thanks. | I'm tired, thanks. / I'm tired. / I am tired. / tired, thanks. | I'm not tired. / I'm good. | 전문가 검수 전 |
| M05-L2 (학습) | t4 | I live near the cafe. | 다시 말해 달라고 요청하기 | Could you say that again, please? | Could you say that again, please? / Could you say that again? / Can you say that again? / Please say that again. / Again, please. | Please stop talking. / I understand everything. | 전문가 검수 전 |
| M05-C1 (확인) | t1 | What's your name? | 게임 속 이름 Jin으로 소개하기 | My name is Jin. | My name is Jin. / I'm Jin. / I am Jin. | I don't know. / I don't have a name. | 전문가 검수 전 |
| M05-C1 (확인) | t2 | Where are you from? | Korea 출신이라고 말하기 | I'm from Korea. | I'm from Korea. / I am from Korea. / From Korea. | I'm from Japan. / I'm not from Korea. | 전문가 검수 전 |
| M05-C1 (확인) | t3 | How are you today? | 기분이 tired라고 말하기 | I'm tired, thanks. | I'm tired, thanks. / I'm tired. / I am tired. / tired, thanks. | I'm not tired. / I'm good. | 전문가 검수 전 |
| M05-C1 (확인) | t4 | I live near the cafe. | 다시 말해 달라고 요청하기 | Could you say that again, please? | Could you say that again, please? / Could you say that again? / Can you say that again? / Please say that again. / Again, please. | Please stop talking. / I understand everything. | 전문가 검수 전 |
| M05-C2 (확인) | t1 | What's your name? | 게임 속 이름 Alex으로 소개하기 | My name is Alex. | My name is Alex. / I'm Alex. / I am Alex. | I don't know. / I don't have a name. | 전문가 검수 전 |
| M05-C2 (확인) | t2 | Where are you from? | Japan 출신이라고 말하기 | I'm from Japan. | I'm from Japan. / I am from Japan. / From Japan. | I'm from Korea. / I'm not from Japan. | 전문가 검수 전 |
| M05-C2 (확인) | t3 | How are you today? | 기분이 good라고 말하기 | I'm good, thanks. | I'm good, thanks. / I'm good. / I am good. / good, thanks. | I'm not good. / I'm tired. | 전문가 검수 전 |
| M05-C2 (확인) | t4 | I live near the park. | 다시 말해 달라고 요청하기 | Could you say that again, please? | Could you say that again, please? / Could you say that again? / Can you say that again? / Please say that again. / Again, please. | Please stop talking. / I understand everything. | 전문가 검수 전 |

## M06 Lv6 첫 음료 주문 (일반)

새 문형: `Can I have a {drink}, please?`, `I'd like a {drink}, please.`, `No, thank you.`  
어휘: tea(차), coffee(커피), please(부탁 표현)

| 변형 | 턴 | NPC | 목표 | 예문 | 허용 표현 | 알려진 불일치 | 검수 상태 |
|---|---|---|---|---|---|---|---|
| M06-L1 (학습) | t1 | What would you like? | tea 한 잔 요청하기 | Can I have a tea, please? | Can I have a tea, please? / I'd like a tea, please. / I would like a tea. / A tea, please. / tea, please. | I don't want tea. / I would like a coffee. | 전문가 검수 전 |
| M06-L1 (학습) | t2 | Anything else? | 추가 주문 없이 마무리하기 | No, thank you. | No, thank you. / That's all, thank you. / No, thanks. / That is all. | Yes, another tea, please. / Yes, another coffee, please. | 전문가 검수 전 |
| M06-L2 (학습) | t1 | What would you like? | coffee 한 잔 요청하기 | Can I have a coffee, please? | Can I have a coffee, please? / I'd like a coffee, please. / I would like a coffee. / A coffee, please. / coffee, please. | I don't want coffee. / I would like a tea. | 전문가 검수 전 |
| M06-L2 (학습) | t2 | Anything else? | 추가 주문 없이 마무리하기 | No, thank you. | No, thank you. / That's all, thank you. / No, thanks. / That is all. | Yes, another tea, please. / Yes, another coffee, please. | 전문가 검수 전 |
| M06-C1 (확인) | t1 | What would you like? | coffee 한 잔 요청하기 | Can I have a coffee, please? | Can I have a coffee, please? / I'd like a coffee, please. / I would like a coffee. / A coffee, please. / coffee, please. | I don't want coffee. / I would like a tea. | 전문가 검수 전 |
| M06-C1 (확인) | t2 | Anything else? | 추가 주문 없이 마무리하기 | No, thank you. | No, thank you. / That's all, thank you. / No, thanks. / That is all. | Yes, another tea, please. / Yes, another coffee, please. | 전문가 검수 전 |
| M06-C2 (확인) | t1 | What would you like? | tea 한 잔 요청하기 | Can I have a tea, please? | Can I have a tea, please? / I'd like a tea, please. / I would like a tea. / A tea, please. / tea, please. | I don't want tea. / I would like a coffee. | 전문가 검수 전 |
| M06-C2 (확인) | t2 | Anything else? | 추가 주문 없이 마무리하기 | No, thank you. | No, thank you. / That's all, thank you. / No, thanks. / That is all. | Yes, another tea, please. / Yes, another coffee, please. | 전문가 검수 전 |

## M07 Lv7 어떻게 드릴까요 (일반)

새 문형: `{temperature}, please.`, `To go, please.`, `For here, please.`  
어휘: hot(따뜻한), iced(차가운), to go(포장), for here(매장에서)

| 변형 | 턴 | NPC | 목표 | 예문 | 허용 표현 | 알려진 불일치 | 검수 상태 |
|---|---|---|---|---|---|---|---|
| M07-L1 (학습) | t1 | Hot or iced? | 온도를 hot로 고르기 | hot, please. | hot, please. / I'd like it hot. / I would like it hot. | iced, please. / Not hot. | 전문가 검수 전 |
| M07-L1 (학습) | t2 | For here or to go? | 매장에서 먹겠다고 말하기 | For here, please. | For here, please. / for here / It's for here. / I'll have it here. | to go / to go, please. | 전문가 검수 전 |
| M07-L2 (학습) | t1 | Hot or iced? | 온도를 iced로 고르기 | iced, please. | iced, please. / I'd like it iced. / I would like it iced. | hot, please. / Not iced. | 전문가 검수 전 |
| M07-L2 (학습) | t2 | For here or to go? | 포장이라고 말하기 | To go, please. | To go, please. / to go / I'd like it to go. / I would like it to go. | for here / for here, please. | 전문가 검수 전 |
| M07-C1 (확인) | t1 | Hot or iced? | 온도를 hot로 고르기 | hot, please. | hot, please. / I'd like it hot. / I would like it hot. | iced, please. / Not hot. | 전문가 검수 전 |
| M07-C1 (확인) | t2 | For here or to go? | 포장이라고 말하기 | To go, please. | To go, please. / to go / I'd like it to go. / I would like it to go. | for here / for here, please. | 전문가 검수 전 |
| M07-C2 (확인) | t1 | Hot or iced? | 온도를 iced로 고르기 | iced, please. | iced, please. / I'd like it iced. / I would like it iced. | hot, please. / Not iced. | 전문가 검수 전 |
| M07-C2 (확인) | t2 | For here or to go? | 매장에서 먹겠다고 말하기 | For here, please. | For here, please. / for here / It's for here. / I'll have it here. | to go / to go, please. | 전문가 검수 전 |

## M08 Lv8 크기와 개수 (일반)

새 문형: `A {size} one, please.`, `{quantity}, please.`  
어휘: small(작은), large(큰), one(하나), two(둘)

| 변형 | 턴 | NPC | 목표 | 예문 | 허용 표현 | 알려진 불일치 | 검수 상태 |
|---|---|---|---|---|---|---|---|
| M08-L1 (학습) | t1 | What size would you like? | small 크기 고르기 | A small one, please. | A small one, please. / small, please. / A small, please. / I'd like a small one, please. | large, please. / Not small. | 전문가 검수 전 |
| M08-L1 (학습) | t2 | How many drinks? | 음료 1잔이라고 말하기 | one, please. | one, please. / one drink, please. / Just one, please. / 1, please. | two, please. / None, thanks. | 전문가 검수 전 |
| M08-L2 (학습) | t1 | What size would you like? | large 크기 고르기 | A large one, please. | A large one, please. / large, please. / A large, please. / I'd like a large one, please. | small, please. / Not large. | 전문가 검수 전 |
| M08-L2 (학습) | t2 | How many drinks? | 음료 2잔이라고 말하기 | two, please. | two, please. / two drinks, please. / Just two, please. / 2, please. | one, please. / None, thanks. | 전문가 검수 전 |
| M08-C1 (확인) | t1 | What size would you like? | small 크기 고르기 | A small one, please. | A small one, please. / small, please. / A small, please. / I'd like a small one, please. | large, please. / Not small. | 전문가 검수 전 |
| M08-C1 (확인) | t2 | How many drinks? | 음료 2잔이라고 말하기 | two, please. | two, please. / two drinks, please. / Just two, please. / 2, please. | one, please. / None, thanks. | 전문가 검수 전 |
| M08-C2 (확인) | t1 | What size would you like? | large 크기 고르기 | A large one, please. | A large one, please. / large, please. / A large, please. / I'd like a large one, please. | small, please. / Not large. | 전문가 검수 전 |
| M08-C2 (확인) | t2 | How many drinks? | 음료 1잔이라고 말하기 | one, please. | one, please. / one drink, please. / Just one, please. / 1, please. | two, please. / None, thanks. | 전문가 검수 전 |

## M09 Lv9 주문이 달라요 (일반)

새 문형: `No, {drink}, please.`, `Actually, {drink}, please.`  
어휘: actually(실은/정정할 때), no(아니요)

| 변형 | 턴 | NPC | 목표 | 예문 | 허용 표현 | 알려진 불일치 | 검수 상태 |
|---|---|---|---|---|---|---|---|
| M09-L1 (학습) | t1 | So, that's a coffee. Is that right? | coffee가 아니라 tea라고 수정하기 | No, tea, please. | No, tea, please. / Actually, tea, please. / No, I'd like a tea, please. / No, a tea, please. | Yes, that's right. / coffee, please. / I don't want tea. | 전문가 검수 전 |
| M09-L1 (학습) | t2 | For here or to go? | 매장에서 먹겠다고 말하기 | For here, please. | For here, please. / for here / It's for here. / I'll have it here. | to go / to go, please. | 전문가 검수 전 |
| M09-L2 (학습) | t1 | So, that's a tea. Is that right? | tea가 아니라 coffee라고 수정하기 | No, coffee, please. | No, coffee, please. / Actually, coffee, please. / No, I'd like a coffee, please. / No, a coffee, please. | Yes, that's right. / tea, please. / I don't want coffee. | 전문가 검수 전 |
| M09-L2 (학습) | t2 | For here or to go? | 포장이라고 말하기 | To go, please. | To go, please. / to go / I'd like it to go. / I would like it to go. | for here / for here, please. | 전문가 검수 전 |
| M09-C1 (확인) | t1 | So, that's a coffee. Is that right? | coffee가 아니라 tea라고 수정하기 | No, tea, please. | No, tea, please. / Actually, tea, please. / No, I'd like a tea, please. / No, a tea, please. | Yes, that's right. / coffee, please. / I don't want tea. | 전문가 검수 전 |
| M09-C1 (확인) | t2 | For here or to go? | 포장이라고 말하기 | To go, please. | To go, please. / to go / I'd like it to go. / I would like it to go. | for here / for here, please. | 전문가 검수 전 |
| M09-C2 (확인) | t1 | So, that's a tea. Is that right? | tea가 아니라 coffee라고 수정하기 | No, coffee, please. | No, coffee, please. / Actually, coffee, please. / No, I'd like a coffee, please. / No, a coffee, please. | Yes, that's right. / tea, please. / I don't want coffee. | 전문가 검수 전 |
| M09-C2 (확인) | t2 | For here or to go? | 매장에서 먹겠다고 말하기 | For here, please. | For here, please. / for here / It's for here. / I'll have it here. | to go / to go, please. | 전문가 검수 전 |

## M10 Lv10 혼자 주문하는 날 (관문)


| 변형 | 턴 | NPC | 목표 | 예문 | 허용 표현 | 알려진 불일치 | 검수 상태 |
|---|---|---|---|---|---|---|---|
| M10-L1 (학습) | t1 | What would you like? | tea 한 잔 요청하기 | Can I have a tea, please? | Can I have a tea, please? / I'd like a tea, please. / I would like a tea. / A tea, please. / tea, please. | I don't want tea. / I would like a coffee. | 전문가 검수 전 |
| M10-L1 (학습) | t2 | What size would you like? | small 크기 고르기 | A small one, please. | A small one, please. / small, please. / A small, please. / I'd like a small one, please. | large, please. / Not small. | 전문가 검수 전 |
| M10-L1 (학습) | t3 | Hot or iced? | 온도를 hot로 고르기 | hot, please. | hot, please. / I'd like it hot. / I would like it hot. | iced, please. / Not hot. | 전문가 검수 전 |
| M10-L1 (학습) | t4 | For here or to go? | 매장에서 먹겠다고 말하기 | For here, please. | For here, please. / for here / It's for here. / I'll have it here. | to go / to go, please. | 전문가 검수 전 |
| M10-L2 (학습) | t1 | What would you like? | coffee 한 잔 요청하기 | Can I have a coffee, please? | Can I have a coffee, please? / I'd like a coffee, please. / I would like a coffee. / A coffee, please. / coffee, please. | I don't want coffee. / I would like a tea. | 전문가 검수 전 |
| M10-L2 (학습) | t2 | What size would you like? | large 크기 고르기 | A large one, please. | A large one, please. / large, please. / A large, please. / I'd like a large one, please. | small, please. / Not large. | 전문가 검수 전 |
| M10-L2 (학습) | t3 | Hot or iced? | 온도를 iced로 고르기 | iced, please. | iced, please. / I'd like it iced. / I would like it iced. | hot, please. / Not iced. | 전문가 검수 전 |
| M10-L2 (학습) | t4 | For here or to go? | 포장이라고 말하기 | To go, please. | To go, please. / to go / I'd like it to go. / I would like it to go. | for here / for here, please. | 전문가 검수 전 |
| M10-C1 (확인) | t1 | What would you like? | tea 한 잔 요청하기 | Can I have a tea, please? | Can I have a tea, please? / I'd like a tea, please. / I would like a tea. / A tea, please. / tea, please. | I don't want tea. / I would like a coffee. | 전문가 검수 전 |
| M10-C1 (확인) | t2 | What size would you like? | large 크기 고르기 | A large one, please. | A large one, please. / large, please. / A large, please. / I'd like a large one, please. | small, please. / Not large. | 전문가 검수 전 |
| M10-C1 (확인) | t3 | Hot or iced? | 온도를 iced로 고르기 | iced, please. | iced, please. / I'd like it iced. / I would like it iced. | hot, please. / Not iced. | 전문가 검수 전 |
| M10-C1 (확인) | t4 | For here or to go? | 매장에서 먹겠다고 말하기 | For here, please. | For here, please. / for here / It's for here. / I'll have it here. | to go / to go, please. | 전문가 검수 전 |
| M10-C2 (확인) | t1 | What would you like? | coffee 한 잔 요청하기 | Can I have a coffee, please? | Can I have a coffee, please? / I'd like a coffee, please. / I would like a coffee. / A coffee, please. / coffee, please. | I don't want coffee. / I would like a tea. | 전문가 검수 전 |
| M10-C2 (확인) | t2 | What size would you like? | small 크기 고르기 | A small one, please. | A small one, please. / small, please. / A small, please. / I'd like a small one, please. | large, please. / Not small. | 전문가 검수 전 |
| M10-C2 (확인) | t3 | Hot or iced? | 온도를 hot로 고르기 | hot, please. | hot, please. / I'd like it hot. / I would like it hot. | iced, please. / Not hot. | 전문가 검수 전 |
| M10-C2 (확인) | t4 | For here or to go? | 포장이라고 말하기 | To go, please. | To go, please. / to go / I'd like it to go. / I would like it to go. | for here / for here, please. | 전문가 검수 전 |

## M11 Lv11 가격 물어보기 (일반)

새 문형: `How much is this?`, `I'll take it, please.`  
어휘: how much(얼마), five(다섯), ten(열), dollar(달러)

| 변형 | 턴 | NPC | 목표 | 예문 | 허용 표현 | 알려진 불일치 | 검수 상태 |
|---|---|---|---|---|---|---|---|
| M11-L1 (학습) | t1 | Hello. Can I help you? | 지금 보고 있는 물건 가격 묻기 | How much is this? | How much is this? / How much is it? / How much does this cost? | Where is this? / Can I have a receipt? | 전문가 검수 전 |
| M11-L1 (학습) | t2 | It's five dollars. | 이 물건을 사겠다고 말하기 | I'll take it, please. | I'll take it, please. / I'll take it. / I will take it. / I'd like to buy it. | I don't want it. / No, thank you. | 전문가 검수 전 |
| M11-L2 (학습) | t1 | Hello. Can I help you? | 지금 보고 있는 물건 가격 묻기 | How much is this? | How much is this? / How much is it? / How much does this cost? | Where is this? / Can I have a receipt? | 전문가 검수 전 |
| M11-L2 (학습) | t2 | It's ten dollars. | 이 물건을 사겠다고 말하기 | I'll take it, please. | I'll take it, please. / I'll take it. / I will take it. / I'd like to buy it. | I don't want it. / No, thank you. | 전문가 검수 전 |
| M11-C1 (확인) | t1 | Hello. Can I help you? | 지금 보고 있는 물건 가격 묻기 | How much is this? | How much is this? / How much is it? / How much does this cost? | Where is this? / Can I have a receipt? | 전문가 검수 전 |
| M11-C1 (확인) | t2 | It's ten dollars. | 이 물건을 사겠다고 말하기 | I'll take it, please. | I'll take it, please. / I'll take it. / I will take it. / I'd like to buy it. | I don't want it. / No, thank you. | 전문가 검수 전 |
| M11-C2 (확인) | t1 | Hello. Can I help you? | 지금 보고 있는 물건 가격 묻기 | How much is this? | How much is this? / How much is it? / How much does this cost? | Where is this? / Can I have a receipt? | 전문가 검수 전 |
| M11-C2 (확인) | t2 | It's five dollars. | 이 물건을 사겠다고 말하기 | I'll take it, please. | I'll take it, please. / I'll take it. / I will take it. / I'd like to buy it. | I don't want it. / No, thank you. | 전문가 검수 전 |

## M12 Lv12 원하는 물건 고르기 (일반)

새 문형: `{color}, please.`, `A {size} one, please.`, `Can I have a {color} shirt, please?`  
어휘: blue(파란색), black(검은색), medium(중간 크기), shirt(셔츠)

| 변형 | 턴 | NPC | 목표 | 예문 | 허용 표현 | 알려진 불일치 | 검수 상태 |
|---|---|---|---|---|---|---|---|
| M12-L1 (학습) | t1 | What color would you like? | blue 색 고르기 | blue, please. | blue, please. / The blue one, please. / I'd like the blue one. | black, please. / Not blue. | 전문가 검수 전 |
| M12-L1 (학습) | t2 | What size would you like? | medium 크기 고르기 | A medium one, please. | A medium one, please. / medium, please. / A medium, please. / I'd like a medium one, please. | large, please. / Not medium. | 전문가 검수 전 |
| M12-L2 (학습) | t1 | What color would you like? | black 색 고르기 | black, please. | black, please. / The black one, please. / I'd like the black one. | blue, please. / Not black. | 전문가 검수 전 |
| M12-L2 (학습) | t2 | What size would you like? | large 크기 고르기 | A large one, please. | A large one, please. / large, please. / A large, please. / I'd like a large one, please. | medium, please. / Not large. | 전문가 검수 전 |
| M12-C1 (확인) | t1 | What color would you like? | blue 색 고르기 | blue, please. | blue, please. / The blue one, please. / I'd like the blue one. | black, please. / Not blue. | 전문가 검수 전 |
| M12-C1 (확인) | t2 | What size would you like? | large 크기 고르기 | A large one, please. | A large one, please. / large, please. / A large, please. / I'd like a large one, please. | medium, please. / Not large. | 전문가 검수 전 |
| M12-C2 (확인) | t1 | What color would you like? | black 색 고르기 | black, please. | black, please. / The black one, please. / I'd like the black one. | blue, please. / Not black. | 전문가 검수 전 |
| M12-C2 (확인) | t2 | What size would you like? | medium 크기 고르기 | A medium one, please. | A medium one, please. / medium, please. / A medium, please. / I'd like a medium one, please. | large, please. / Not medium. | 전문가 검수 전 |

## M13 Lv13 물건 위치 찾기 (일반)

새 문형: `Where is the {item}?`, `No, thank you.`  
어휘: where(어디), water(물), bread(빵)

| 변형 | 턴 | NPC | 목표 | 예문 | 허용 표현 | 알려진 불일치 | 검수 상태 |
|---|---|---|---|---|---|---|---|
| M13-L1 (학습) | t1 | Hello. Can I help you? | water가 어디 있는지 묻기 | Where is the water? | Where is the water? / Where can I find the water? / Where is water? | Where is the bread? / How much is the water? | 전문가 검수 전 |
| M13-L1 (학습) | t2 | It's over there. Anything else? | 더 필요한 것은 없다고 감사하기 | No, thank you. | No, thank you. / No, thanks. / That's all, thank you. | Yes, please. | 전문가 검수 전 |
| M13-L2 (학습) | t1 | Hello. Can I help you? | bread가 어디 있는지 묻기 | Where is the bread? | Where is the bread? / Where can I find the bread? / Where is bread? | Where is the water? / How much is the bread? | 전문가 검수 전 |
| M13-L2 (학습) | t2 | It's over there. Anything else? | 더 필요한 것은 없다고 감사하기 | No, thank you. | No, thank you. / No, thanks. / That's all, thank you. | Yes, please. | 전문가 검수 전 |
| M13-C1 (확인) | t1 | Hello. Can I help you? | bread가 어디 있는지 묻기 | Where is the bread? | Where is the bread? / Where can I find the bread? / Where is bread? | Where is the water? / How much is the bread? | 전문가 검수 전 |
| M13-C1 (확인) | t2 | It's over there. Anything else? | 더 필요한 것은 없다고 감사하기 | No, thank you. | No, thank you. / No, thanks. / That's all, thank you. | Yes, please. | 전문가 검수 전 |
| M13-C2 (확인) | t1 | Hello. Can I help you? | water가 어디 있는지 묻기 | Where is the water? | Where is the water? / Where can I find the water? / Where is water? | Where is the bread? / How much is the water? | 전문가 검수 전 |
| M13-C2 (확인) | t2 | It's over there. Anything else? | 더 필요한 것은 없다고 감사하기 | No, thank you. | No, thank you. / No, thanks. / That's all, thank you. | Yes, please. | 전문가 검수 전 |

## M14 Lv14 계산하고 영수증 받기 (일반)

새 문형: `By card, please.`, `Cash, please.`, `Can I have a receipt, please?`  
어휘: card(카드), cash(현금), receipt(영수증)

| 변형 | 턴 | NPC | 목표 | 예문 | 허용 표현 | 알려진 불일치 | 검수 상태 |
|---|---|---|---|---|---|---|---|
| M14-L1 (학습) | t1 | Cash or card? | card로 결제하겠다고 말하기 | By card, please. | By card, please. / Card, please. / I'll pay by card. / Can I pay by card? | cash, please. / In cash. | 전문가 검수 전 |
| M14-L1 (학습) | t2 | Thank you. | 영수증 요청하기 | Can I have a receipt, please? | Can I have a receipt, please? / Could I have a receipt, please? / A receipt, please. / Can I get a receipt? | I don't need a receipt. / No receipt, please. | 전문가 검수 전 |
| M14-L2 (학습) | t1 | Cash or card? | cash로 결제하겠다고 말하기 | Cash, please. | Cash, please. / In cash, please. / I'll pay in cash. / Can I pay in cash? | card, please. / By card. | 전문가 검수 전 |
| M14-L2 (학습) | t2 | Thank you. | 영수증 요청하기 | Can I have a receipt, please? | Can I have a receipt, please? / Could I have a receipt, please? / A receipt, please. / Can I get a receipt? | I don't need a receipt. / No receipt, please. | 전문가 검수 전 |
| M14-C1 (확인) | t1 | Cash or card? | cash로 결제하겠다고 말하기 | Cash, please. | Cash, please. / In cash, please. / I'll pay in cash. / Can I pay in cash? | card, please. / By card. | 전문가 검수 전 |
| M14-C1 (확인) | t2 | Thank you. | 영수증 요청하기 | Can I have a receipt, please? | Can I have a receipt, please? / Could I have a receipt, please? / A receipt, please. / Can I get a receipt? | I don't need a receipt. / No receipt, please. | 전문가 검수 전 |
| M14-C2 (확인) | t1 | Cash or card? | card로 결제하겠다고 말하기 | By card, please. | By card, please. / Card, please. / I'll pay by card. / Can I pay by card? | cash, please. / In cash. | 전문가 검수 전 |
| M14-C2 (확인) | t2 | Thank you. | 영수증 요청하기 | Can I have a receipt, please? | Can I have a receipt, please? / Could I have a receipt, please? / A receipt, please. / Can I get a receipt? | I don't need a receipt. / No receipt, please. | 전문가 검수 전 |

## M15 Lv15 혼자 쇼핑하는 날 (관문)


| 변형 | 턴 | NPC | 목표 | 예문 | 허용 표현 | 알려진 불일치 | 검수 상태 |
|---|---|---|---|---|---|---|---|
| M15-L1 (학습) | t1 | Hello. Can I help you? | blue 셔츠 요청하기 | Can I have a blue shirt, please? | Can I have a blue shirt, please? / I'd like a blue shirt, please. / A blue shirt, please. / I would like a blue shirt. | A black shirt, please. / I don't want a blue shirt. | 전문가 검수 전 |
| M15-L1 (학습) | t2 | What size would you like? | medium 크기 고르기 | A medium one, please. | A medium one, please. / medium, please. / A medium, please. / I'd like a medium one, please. | large, please. / Not medium. | 전문가 검수 전 |
| M15-L1 (학습) | t3 | Here you are. | 고른 셔츠 가격 묻기 | How much is this? | How much is this? / How much is it? / How much does this cost? | Where is this? / Can I have a receipt? | 전문가 검수 전 |
| M15-L1 (학습) | t4 | It's five dollars. Cash or card? | card로 결제하겠다고 말하기 | By card, please. | By card, please. / Card, please. / I'll pay by card. / Can I pay by card? | cash, please. / In cash. | 전문가 검수 전 |
| M15-L1 (학습) | t5 | Thank you. | 영수증 요청하기 | Can I have a receipt, please? | Can I have a receipt, please? / Could I have a receipt, please? / A receipt, please. / Can I get a receipt? | I don't need a receipt. / No receipt, please. | 전문가 검수 전 |
| M15-L2 (학습) | t1 | Hello. Can I help you? | black 셔츠 요청하기 | Can I have a black shirt, please? | Can I have a black shirt, please? / I'd like a black shirt, please. / A black shirt, please. / I would like a black shirt. | A blue shirt, please. / I don't want a black shirt. | 전문가 검수 전 |
| M15-L2 (학습) | t2 | What size would you like? | large 크기 고르기 | A large one, please. | A large one, please. / large, please. / A large, please. / I'd like a large one, please. | medium, please. / Not large. | 전문가 검수 전 |
| M15-L2 (학습) | t3 | Here you are. | 고른 셔츠 가격 묻기 | How much is this? | How much is this? / How much is it? / How much does this cost? | Where is this? / Can I have a receipt? | 전문가 검수 전 |
| M15-L2 (학습) | t4 | It's ten dollars. Cash or card? | cash로 결제하겠다고 말하기 | Cash, please. | Cash, please. / In cash, please. / I'll pay in cash. / Can I pay in cash? | card, please. / By card. | 전문가 검수 전 |
| M15-L2 (학습) | t5 | Thank you. | 영수증 요청하기 | Can I have a receipt, please? | Can I have a receipt, please? / Could I have a receipt, please? / A receipt, please. / Can I get a receipt? | I don't need a receipt. / No receipt, please. | 전문가 검수 전 |
| M15-C1 (확인) | t1 | Hello. Can I help you? | blue 셔츠 요청하기 | Can I have a blue shirt, please? | Can I have a blue shirt, please? / I'd like a blue shirt, please. / A blue shirt, please. / I would like a blue shirt. | A black shirt, please. / I don't want a blue shirt. | 전문가 검수 전 |
| M15-C1 (확인) | t2 | What size would you like? | large 크기 고르기 | A large one, please. | A large one, please. / large, please. / A large, please. / I'd like a large one, please. | medium, please. / Not large. | 전문가 검수 전 |
| M15-C1 (확인) | t3 | Here you are. | 고른 셔츠 가격 묻기 | How much is this? | How much is this? / How much is it? / How much does this cost? | Where is this? / Can I have a receipt? | 전문가 검수 전 |
| M15-C1 (확인) | t4 | It's ten dollars. Cash or card? | cash로 결제하겠다고 말하기 | Cash, please. | Cash, please. / In cash, please. / I'll pay in cash. / Can I pay in cash? | card, please. / By card. | 전문가 검수 전 |
| M15-C1 (확인) | t5 | Thank you. | 영수증 요청하기 | Can I have a receipt, please? | Can I have a receipt, please? / Could I have a receipt, please? / A receipt, please. / Can I get a receipt? | I don't need a receipt. / No receipt, please. | 전문가 검수 전 |
| M15-C2 (확인) | t1 | Hello. Can I help you? | black 셔츠 요청하기 | Can I have a black shirt, please? | Can I have a black shirt, please? / I'd like a black shirt, please. / A black shirt, please. / I would like a black shirt. | A blue shirt, please. / I don't want a black shirt. | 전문가 검수 전 |
| M15-C2 (확인) | t2 | What size would you like? | medium 크기 고르기 | A medium one, please. | A medium one, please. / medium, please. / A medium, please. / I'd like a medium one, please. | large, please. / Not medium. | 전문가 검수 전 |
| M15-C2 (확인) | t3 | Here you are. | 고른 셔츠 가격 묻기 | How much is this? | How much is this? / How much is it? / How much does this cost? | Where is this? / Can I have a receipt? | 전문가 검수 전 |
| M15-C2 (확인) | t4 | It's five dollars. Cash or card? | card로 결제하겠다고 말하기 | By card, please. | By card, please. / Card, please. / I'll pay by card. / Can I pay by card? | cash, please. / In cash. | 전문가 검수 전 |
| M15-C2 (확인) | t5 | Thank you. | 영수증 요청하기 | Can I have a receipt, please? | Can I have a receipt, please? / Could I have a receipt, please? / A receipt, please. / Can I get a receipt? | I don't need a receipt. / No receipt, please. | 전문가 검수 전 |
