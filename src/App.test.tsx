import 'fake-indexeddb/auto';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App', () => {
  it('opens on the library with the sample album', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: /每一次相聚/ })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: '相册' })).getByRole('button', { name: /海岬徒步/ })).toBeInTheDocument();
  });

  it('opens an album, turns pages and switches the export quality', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /海岬徒步/ }));
    expect(screen.getByRole('heading', { level: 1, name: '海岬徒步' })).toBeInTheDocument();
    expect(screen.getByText('1 / 5', { selector: '.count' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '下一张' }));
    expect(screen.getByText('2 / 5', { selector: '.count' })).toBeInTheDocument();
    expect(screen.getByText('照片原样打包，画质零损失。')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '适合分享' }));
    expect(screen.getByRole('button', { name: '适合分享' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('creates, renames and deletes an album', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /新建相册/ }));
    expect(screen.getByText(/还没有照片/)).toBeInTheDocument();
    const title = screen.getByLabelText('标题');
    await user.clear(title);
    await user.type(title, '毕业旅行');
    expect(screen.getByRole('heading', { level: 1, name: '毕业旅行' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /删除这本相册/ }));
    await user.click(screen.getByRole('button', { name: '确认删除' }));
    expect(screen.getByRole('heading', { level: 1, name: /每一次相聚/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /毕业旅行/ })).not.toBeInTheDocument();
  });

  it('rates a photo and marks it as a favourite after import', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /海岬徒步/ }));
    const stars = within(screen.getByRole('group', { name: '第 1 张的评分' }));
    await user.click(stars.getByRole('button', { name: '4 星' }));
    expect(stars.getByRole('button', { name: '4 星' })).toHaveAttribute('aria-pressed', 'true');
    // The big photo shows the same rating.
    expect(within(screen.getByRole('group', { name: '第 1 张大图评分' })).getByRole('button', { name: '4 星' })).toHaveAttribute('aria-pressed', 'true');
    // Tapping the same star again clears it.
    await user.click(stars.getByRole('button', { name: '4 星' }));
    expect(stars.getByRole('button', { name: '4 星' })).toHaveAttribute('aria-pressed', 'false');
    await user.click(screen.getByRole('button', { name: '第 1 张的收藏' }));
    expect(screen.getByRole('button', { name: '第 1 张的收藏' })).toHaveAttribute('aria-pressed', 'true');
  });
});
