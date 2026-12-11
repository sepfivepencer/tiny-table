import { Images } from 'lucide-react';
import { useEffect } from 'react';
import { AlbumView } from './components/AlbumView';
import { Library } from './components/Library';
import { StoreProvider, useStore } from './store';

function Shell() {
  const { state, dispatch } = useStore();
  const open = state.albums.find((album) => album.id === state.openAlbumId) ?? null;

  useEffect(() => {
    window.scrollTo?.({ top: 0 });
    document.title = open ? `${open.title} · 相册` : '相册';
  }, [open?.id, open?.title]);

  return (
    <>
      <header className="bar" data-tauri-drag-region>
        <div className="bar-in">
          <button type="button" className="brand" onClick={() => dispatch({ type: 'close_album' })}>
            <Images size={20} strokeWidth={1.75} aria-hidden="true" /> 相册
          </button>
        </div>
      </header>
      <main className="page" id="main">
        {open ? <AlbumView album={open} /> : <Library />}
      </main>
      <footer className="footer">照片只保存在这台设备上，不会上传。</footer>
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
