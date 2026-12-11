import { Plus } from 'lucide-react';
import { useStore } from '../store';
import { Album } from '../types';
import { usePhotoUrl } from './usePhotoUrl';
import { dateLabel } from './format';

function AlbumCard({ album }: { album: Album }) {
  const { dispatch } = useStore();
  const cover = usePhotoUrl(album.photos[0], 'thumb');
  const meta = [dateLabel(album.date, true), `${album.photos.length} 张`].filter(Boolean).join(' · ');
  return (
    <button type="button" className="album" onClick={() => dispatch({ type: 'open_album', albumId: album.id })}>
      <span className="album-cover">{cover ? <img src={cover} alt="" /> : null}</span>
      <b>{album.title}</b>
      <span className="muted">{meta}</span>
    </button>
  );
}

export function Library() {
  const { state, dispatch } = useStore();
  return (
    <>
      <section className="intro">
        <h1>每一次相聚，<br />都值得一本相册。</h1>
        <p className="sub">把照片拖进来，生成一本可以翻阅的相册，存成一个文件发给朋友。原图画质，不上传，不注册。</p>
      </section>
      <section className="albums" aria-label="相册">
        {state.albums.map((album) => <AlbumCard key={album.id} album={album} />)}
        <button type="button" className="album-new" onClick={() => dispatch({ type: 'create_album' })}>
          <span><Plus size={30} strokeWidth={1.5} aria-hidden="true" />新建相册</span>
        </button>
      </section>
      <section className="promise">
        <div><b>原图画质</b><p>照片按原样保存，只去掉定位等隐私信息，不重新压缩。</p></div>
        <div><b>只在你的设备上</b><p>没有服务器，没有账号。照片从不离开你的电脑。</p></div>
        <div><b>一个文件就够</b><p>导出成单个网页文件，离线也能打开。</p></div>
      </section>
    </>
  );
}
