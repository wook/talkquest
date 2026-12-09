import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { getCurriculum, ContentLoadError } from './content/loader';
import { getDB } from './services/storage/db';
import { requestSync } from './services/sync/client';
import { registerSW } from './app/registerSW';
import './styles.css';

const root = createRoot(document.getElementById('root')!);

function fatal(title: string, detail: string) {
  root.render(
    <div className="card" role="alert">
      <h1 className="title">{title}</h1>
      <p>{detail}</p>
    </div>,
  );
}

async function boot() {
  try {
    getCurriculum(); // validate content before anything renders
  } catch (e) {
    fatal('콘텐츠를 불러오지 못했어요', e instanceof ContentLoadError ? '콘텐츠 검증에 실패했어요. 기록은 지워지지 않았어요.' : String(e));
    return;
  }
  try {
    await getDB().open();
  } catch (e) {
    const name = (e as { name?: string })?.name ?? '';
    fatal(
      '기기 저장소를 열지 못했어요',
      name === 'QuotaExceededError'
        ? '저장 공간이 부족해요. 공간을 비운 뒤 다시 열어 주세요.'
        : name === 'VersionError' || name === 'UpgradeError'
          ? '저장소 업그레이드에 실패했어요. 기존 기록은 보존돼요. 앱을 새로고침해 주세요.'
          : '사생활 보호 모드이거나 브라우저가 저장소를 막고 있어요. 일반 모드로 열어 주세요.',
    );
    return;
  }
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  registerSW();
  requestSync(3000);
  window.addEventListener('online', () => requestSync(500));
}

void boot();
