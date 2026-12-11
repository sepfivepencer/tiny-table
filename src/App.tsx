import { HardDrive } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AlbumView } from './components/AlbumView';
import { CardImport } from './components/CardImport';
import { Library } from './components/Library';
import { Card, isDesktop, listCards, watchCards } from './desktop';
import { StoreProvider, useStore } from './store';

/** Camera cards currently plugged in (Mac app only). */
function useCards(): Card[] {
  const [cards, setCards] = useState<Card[]>([]);
  useEffect(() => {
    if (!isDesktop) return;
    let stop: (() => void) | undefined;
    let live = true;
    void listCards().then((list) => live && setCards(list)).catch(() => undefined);
    void watchCards(setCards).then((unlisten) => {
      if (live) stop = unlisten;
      else unlisten();
    });
    return () => {
      live = false;
      stop?.();
    };
  }, []);
  return cards;
}

function Shell() {
  const { state, dispatch } = useStore();
  const cards = useCards();
  const [cardPath, setCardPath] = useState<string | null>(null);
  const card = cards.find((item) => item.path === cardPath) ?? null;
  const open = state.albums.find((album) => album.id === state.openAlbumId) ?? null;

  useEffect(() => {
    window.scrollTo?.({ top: 0 });
    document.title = card ? `${card.name} · tiny table` : open ? `${open.title} · tiny table` : 'tiny table';
  }, [open?.id, open?.title, card?.path]);

  return (
    <>
      <header className="bar" data-tauri-drag-region>
        <div className="bar-in">
          <button type="button" className="brand" onClick={() => { setCardPath(null); dispatch({ type: 'close_album' }); }}>
            tiny table
          </button>
        </div>
      </header>
      {!card && cards.length > 0 && (
        <div className="cards">
          {cards.map((item) => (
            <button key={item.path} type="button" className="card-banner" onClick={() => setCardPath(item.path)}>
              <HardDrive size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>检测到存储卡「{item.name}」</span>
              <b>导入</b>
            </button>
          ))}
        </div>
      )}
      <main className="page" id="main">
        {card ? <CardImport card={card} onClose={() => setCardPath(null)} /> : open ? <AlbumView album={open} /> : <Library />}
      </main>
      <footer className="footer">tiny table · 照片只保存在这台设备上，不会上传。</footer>
    </>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}
