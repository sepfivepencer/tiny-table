import { Heart, Star } from 'lucide-react';
import React from 'react';
import { useStore } from '../store';
import { Photo } from '../types';

/**
 * A photo's rating: one to five stars plus a heart for favourites.
 * Tapping the star that is already set clears the rating.
 */
export function Rating({ albumId, photo, label, size = 16 }: { albumId: string; photo: Photo; label: string; size?: number }) {
  const { dispatch } = useStore();
  const rating = photo.rating ?? 0;
  const rate = (value: number) =>
    dispatch({ type: 'rate_photo', albumId, photoId: photo.id, rating: value === rating ? 0 : value });

  return (
    <div className="rating">
      <div className="stars" role="group" aria-label={`${label}评分`}>
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            className={value <= rating ? 'star is-on' : 'star'}
            aria-label={`${value} 星`}
            aria-pressed={value === rating}
            onClick={() => rate(value)}
          >
            <Star size={size} strokeWidth={1.6} fill={value <= rating ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
        ))}
      </div>
      <button
        type="button"
        className={photo.favorite ? 'heart is-on' : 'heart'}
        aria-label={`${label}收藏`}
        aria-pressed={!!photo.favorite}
        onClick={() => dispatch({ type: 'set_favorite', albumId, photoId: photo.id, favorite: !photo.favorite })}
      >
        <Heart size={size} strokeWidth={1.6} fill={photo.favorite ? 'currentColor' : 'none'} aria-hidden="true" />
      </button>
    </div>
  );
}
