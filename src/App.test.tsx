import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App', () => {
  it('opens on this week’s tables', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Pull up a chair.' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Dumplings and no small talk' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'This week’s tables' })).toBeInTheDocument();
  });

  it('takes a seat, unlocks the chat, and shows it under my tables', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Sunset walk around the lake/ }));
    const sheet = screen.getByRole('dialog', { name: 'Sunset walk around the lake' });
    expect(within(sheet).getByText('The chat opens when you sit down.')).toBeInTheDocument();

    await user.click(within(sheet).getByRole('button', { name: 'Take a seat' }));
    await user.type(within(sheet).getByLabelText('Message the table'), 'Count me in');
    await user.click(within(sheet).getByRole('button', { name: 'Send' }));
    expect(within(sheet).getByText('Count me in')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'my tables' }));
    expect(screen.getByRole('heading', { name: 'Sunset walk around the lake' })).toBeInTheDocument();
  });

  it('hosts a new table', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /host/ }));
    const form = screen.getByRole('dialog', { name: 'Host a table' });
    await user.type(within(form).getByLabelText('What’s the plan?'), 'Board games');
    await user.type(within(form).getByLabelText('Where'), 'Library cafe');
    await user.click(within(form).getByRole('button', { name: 'More chairs' }));
    await user.click(within(form).getByRole('button', { name: 'Set the table' }));

    const sheet = screen.getByRole('dialog', { name: 'Board games' });
    expect(within(sheet).getByText('At this table · 1 of 5')).toBeInTheDocument();
  });

  it('filters by kind', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(within(screen.getByRole('group', { name: 'Filter by kind' })).getByRole('button', { name: /Music/ }));
    expect(screen.getByRole('heading', { name: 'Open jam, any instrument' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Dumplings and no small talk' })).not.toBeInTheDocument();
  });

  it('opens last week’s table as a tiny book and turns its pages', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByRole('heading', { name: 'After the table.' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Coast walk to the lighthouse/ }));
    const sheet = screen.getByRole('dialog', { name: 'Coast walk to the lighthouse' });
    expect(within(sheet).getByText('cover')).toBeInTheDocument();

    await user.click(within(sheet).getByRole('button', { name: 'Next page' }));
    expect(within(sheet).getByText('1 / 5')).toBeInTheDocument();
    expect(within(sheet).getAllByAltText('The cliffs, before the rain').length).toBeGreaterThan(0);
    expect(within(sheet).getByRole('button', { name: /Add photos/ })).toBeInTheDocument();
    expect(within(sheet).queryByRole('button', { name: 'Take a seat' })).not.toBeInTheDocument();
  });
});
