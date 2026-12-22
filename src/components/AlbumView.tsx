import { ArrowLeft, ArrowRight, ChevronLeft, ImagePlus, Trash2, X } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { blobKey, deleteBlobs } from '../db';
import { isDesktop, saveHtmlFile } from '../desktop';
import { estimateExportBytes, exportAlbum, ExportQuality, formatBytes, LARGE_EXPORT_BYTES } from '../export';
import { importPhotos, isPhotoFile } from '../photos/import';
import { useStore } from '../store';
import { Album, Photo } from '../types';
import { dateLabel } from './format';
import { Rating } from './Rating';
import { Reader } from './Reader';
import { usePhotoUrl } from './usePhotoUrl';

const blobKeys = (photos: Photo[]) =>
  photos.filter((photo) => !photo.src).flatMap((photo) => [blobKey(photo.id, 'original'), blobKey(photo.id, 'thumb')]);

const fileName = (title: string) => `${title.replace(/[\\/:*?"<>|]+/g, ' ').trim() || '相册'}.html`;

function Thumb({ album, photo, index }: { album: Album; photo: Photo; index: number }) {
  const { dispatch } = useStore();
  const url = usePhotoUrl(photo, 'thumb');
  const last = album.photos.length - 1;
  const remove = () => {
    dispatch({ type: 'remove_photo', albumId: album.id, photoId: photo.id });
    void deleteBlobs(blobKeys([photo])).catch(() => undefined);
  };
  return (
    <li className="thumb">
      <div className="thumb-photo">
        {url && <img src={url} alt="" />}
        <span className="thumb-size">{formatBytes(photo.bytes)}</span>
        <button type="button" className="thumb-remove" onClick={remove} aria-label={`删除第 ${index + 1} 张`}><X size={14} /></button>
      </div>
      <input
        className="thumb-caption"
        value={photo.caption}
        placeholder="写一句说明"
        aria-label={`第 ${index + 1} 张的说明`}
        onChange={(event) => dispatch({ type: 'set_caption', albumId: album.id, photoId: photo.id, caption: event.target.value })}
      />
      <Rating albumId={album.id} photo={photo} label={`第 ${index + 1} 张的`} size={15} />
      <div className="thumb-move">
        <button type="button" disabled={index === 0} onClick={() => dispatch({ type: 'move_photo', albumId: album.id, photoId: photo.id, to: index - 1 })} aria-label={`第 ${index + 1} 张前移`}><ArrowLeft size={14} /></button>
        <button type="button" disabled={index === last} onClick={() => dispatch({ type: 'move_photo', albumId: album.id, photoId: photo.id, to: index + 1 })} aria-label={`第 ${index + 1} 张后移`}><ArrowRight size={14} /></button>
      </div>
    </li>
  );
}

export function AlbumView({ album }: { album: Album }) {
  const { dispatch } = useStore();
  const input = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [quality, setQuality] = useState<ExportQuality>('original');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const size = estimateExportBytes(album, quality);
  const large = quality === 'original' && size > LARGE_EXPORT_BYTES;
  const meta = [album.place, dateLabel(album.date), `${album.photos.length} 张照片`].filter(Boolean).join(' · ');

  const add = async (files: FileList | File[] | null) => {
    const list = Array.from(files ?? []).filter(isPhotoFile);
    if (list.length === 0 || busy) return;
    setBusy(true);
    setNote('正在添加…');
    const result = await importPhotos(list, (done, total) => setNote(`正在添加 ${done} / ${total}…`));
    dispatch({ type: 'add_photos', albumId: album.id, photos: result.photos });
    const added = result.photos.length;
    setNote([
      added ? `已添加 ${added} 张，按原图保存，已去掉定位等隐私信息。` : '',
      result.rejected.length ? `没有添加：${result.rejected.join('；')}。` : '',
    ].filter(Boolean).join(' '));
    setBusy(false);
    if (input.current) input.current.value = '';
    if (folderInput.current) folderInput.current.value = '';
  };

  const onDrop = (event: React.DragEvent) => {
    event.preventDefault();
    setOver(false);
    void add(Array.from(event.dataTransfer.files));
  };

  const download = async () => {
    setBusy(true);
    setNote('正在生成文件…');
    try {
      const file = await exportAlbum(album, { quality, onProgress: (done, total) => setNote(`正在打包照片 ${done} / ${total}…`) });
      const result = await saveHtmlFile(fileName(album.title), file);
      setNote(isDesktop
        ? `已存到「下载」文件夹：${result.split('/').pop()}（${formatBytes(file.size)}），用任何浏览器都能离线打开。`
        : `已导出 ${formatBytes(file.size)}，用任何浏览器都能离线打开。`);
    } catch (error) {
      setNote(error instanceof Error ? `导出失败：${error.message}` : '导出失败，照片都还在。');
    }
    setBusy(false);
  };

  const remove = () => {
    void deleteBlobs(blobKeys(album.photos)).catch(() => undefined);
    dispatch({ type: 'delete_album', albumId: album.id });
  };

  return (
    <article className="album-view">
      <button type="button" className="back" onClick={() => dispatch({ type: 'close_album' })}>
        <ChevronLeft size={18} aria-hidden="true" /> 相册
      </button>

      <header className="album-head">
        <h1>{album.title || '未命名相册'}</h1>
        <p className="sub">{meta}</p>
      </header>

      <Reader albumId={album.id} photos={album.photos} label={album.title} albumDate={album.date} />

      <div className="edit">
        <section aria-labelledby="photos-label">
          <h2 id="photos-label" className="label">照片</h2>
          <ul
            className={over ? 'thumbs is-over' : 'thumbs'}
            onDragOver={(event) => { event.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={onDrop}
          >
            {album.photos.map((photo, index) => <Thumb key={photo.id} album={album} photo={photo} index={index} />)}
            <li>
              <button type="button" className="drop" disabled={busy} onClick={() => input.current?.click()}>
                <ImagePlus size={22} strokeWidth={1.5} aria-hidden="true" />
                <span>添加照片</span>
                <small>或拖到这里</small>
              </button>
              <button type="button" className="text-button folder-button" disabled={busy} onClick={() => folderInput.current?.click()}>
                选择整个文件夹
              </button>
              <input
                ref={folderInput}
                type="file"
                multiple
                hidden
                aria-label="选择文件夹"
                {...{ webkitdirectory: '' }}
                onChange={(event) => void add(event.target.files)}
              />
              <input
                ref={input}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
                multiple
                hidden
                aria-label="选择照片"
                onChange={(event) => void add(event.target.files)}
              />
            </li>
          </ul>
          <p className="hint" role="status">{note}</p>
        </section>

        <aside>
          <h2 className="label">相册</h2>
          <div className="group">
            <label className="cell">标题
              <input value={album.title} onChange={(event) => dispatch({ type: 'update_album', albumId: album.id, patch: { title: event.target.value } })} />
            </label>
            <label className="cell">地点
              <input value={album.place} placeholder="可不填" onChange={(event) => dispatch({ type: 'update_album', albumId: album.id, patch: { place: event.target.value } })} />
            </label>
            <label className="cell">日期
              <input type="date" value={album.date} onChange={(event) => dispatch({ type: 'update_album', albumId: album.id, patch: { date: event.target.value } })} />
            </label>
          </div>

          <h2 className="label">导出</h2>
          <div className="group">
            <div className="cell cell--stack">
              <div className="seg" role="group" aria-label="导出画质">
                <button type="button" aria-pressed={quality === 'original'} onClick={() => setQuality('original')}>原图</button>
                <button type="button" aria-pressed={quality === 'share'} onClick={() => setQuality('share')}>适合分享</button>
              </div>
              <p className="hint">
                {quality === 'original'
                  ? '照片原样打包，画质零损失。'
                  : '长边超过 2560 像素的照片会缩小，其余保持原样，适合用微信或邮件发送。'}
              </p>
            </div>
          </div>
          <div className="size">
            <span className="muted">预计文件大小</span>
            <b>{formatBytes(size)}</b>
          </div>
          {large && (
            <p className="warn">文件超过 {formatBytes(LARGE_EXPORT_BYTES)}，在手机上可能打开很慢，也很难发送。建议改用「适合分享」。</p>
          )}
          <button type="button" className="button" disabled={busy || album.photos.length === 0} onClick={() => void download()}>
            导出相册
          </button>

          <div className="danger">
            {confirmDelete ? (
              <>
                <span>删除后照片无法恢复。</span>
                <button type="button" className="text-danger" onClick={remove}>确认删除</button>
                <button type="button" className="text-button" onClick={() => setConfirmDelete(false)}>取消</button>
              </>
            ) : (
              <button type="button" className="text-danger" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={14} aria-hidden="true" /> 删除这本相册
              </button>
            )}
          </div>
        </aside>
      </div>
    </article>
  );
}
