import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DemoApp } from './DemoApp';

describe('DemoApp', () => {
  it('renders a populated campus feed immediately', () => {
    render(<DemoApp />);
    expect(screen.getByRole('heading', { name: '你的校园，正在发生。' })).toBeInTheDocument();
    expect(screen.getByText(/Hack Night #14 今晚把报名页/)).toBeInTheDocument();
    expect(screen.getByText('交互演示 · 本地数据')).toBeInTheDocument();
  });

  it('lets a recruiter publish a post without an account', async () => {
    const user = userEvent.setup();
    render(<DemoApp />);

    await user.type(screen.getByLabelText('发布新动态'), '这是一条免登录演示动态。');
    await user.click(screen.getByRole('button', { name: /发布/ }));

    expect(screen.getByText('这是一条免登录演示动态。')).toBeInTheDocument();
  });

  it('navigates to discover and joins a group', async () => {
    const user = userEvent.setup();
    render(<DemoApp />);
    const desktopNavigation = screen.getByRole('navigation', { name: '主导航' });

    await user.click(within(desktopNavigation).getByRole('button', { name: '发现' }));
    expect(screen.getByRole('heading', { name: '找到你愿意持续出现的地方。' })).toBeInTheDocument();

    const makerLab = screen.getByRole('heading', { name: '原型实验室' }).closest('article');
    expect(makerLab).not.toBeNull();
    await user.click(within(makerLab as HTMLElement).getByRole('button', { name: /加入社群/ }));
    expect(within(makerLab as HTMLElement).getByRole('button', { name: /已加入/ })).toBeInTheDocument();
  });
});
