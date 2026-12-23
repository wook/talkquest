export function AboutPage() {
  return (
    <div className="about">
      <h1>자료 출처와 안내</h1>
      <section className="card">
        <h2>무엇으로 만들었나요</h2>
        <ul className="small">
          <li>
            <strong>공식 문제은행 (2026-11-30 시행)</strong>: 한국도로교통공단이 공개한 (1·2종) 학과시험 문제은행 한국어판에서 문항·정답·해설을 옮겼어요. 자동 추출 후 정답 개수·보기 번호·부정형 질문을 검사했고, 그림을 확실히 짝지을 수 없는 문항과 동영상 문항은 '미디어 준비 중'으로 빼 두었어요.{' '}
            <a href="https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardKor.do?bbscttSn=1955" target="_blank" rel="noreferrer">
              원문 게시판
            </a>
          </li>
          <li>
            <strong>도로 장면 (개발용 예시)</strong>: 직접 만든 장면이에요. 장면마다 도로교통법·시행규칙(2026. 12. 3. 시행) 원문의 해당 조항과 구절을 AI가 1차로 대조해 기록했어요(2026-12-23). 법규 전문가의 검수는 아직 받지 않았어요.
          </li>
          <li>교통 신호·표지·노면 표시는 벡터로 직접 그렸고, 공공 자료의 그림을 옮기지 않았어요.</li>
          <li>
            <strong>이론 도감</strong>: 핵심 카드는 법령 원문에서 옮긴 사실만 담았고, 공식 문제은행 문항과 개념 태그로 연결했어요.
          </li>
        </ul>
      </section>
      <section className="card">
        <h2>점수와 숙련도</h2>
        <p className="small">
          숙련도(처음 만남·연습 중·확인 중·익숙함·다시 확인)와 연습 정답률은 이 앱 안의 학습 기록이에요. 실제 학과시험 점수, 합격 가능성, 운전 능력을 뜻하지 않아요. 실전 모의고사는 유형별 배점이 확인되면 열려요.
        </p>
      </section>
    </div>
  );
}
