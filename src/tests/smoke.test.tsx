import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, expect, it, beforeEach, vi } from 'vitest';
import App from '../App';

describe('English Quest smoke test', () => {
  beforeEach(() => {
    window.localStorage.clear();
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({}),
    }) as unknown as typeof fetch;
  });

  it('renders Guild Hall and navigates across all 4 skills and core hubs', async () => {
    render(<App />);
    expect(screen.getByText(/Welcome back, Adventurer/i)).toBeInTheDocument();
    expect(screen.getByText(/6-Stat Skill Radar/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Listening/i })[0]);
    await waitFor(() => expect(screen.getByText(/Audio Comprehension/i)).toBeInTheDocument());

    fireEvent.click(screen.getAllByRole('button', { name: /Speaking/i })[0]);
    expect(screen.getByText(/Shadowing & Fluency Practice/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Reading/i })[0]);
    expect(screen.getByText(/Passages & Inference/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Writing/i })[0]);
    expect(screen.getByText(/Timed Composition Desk/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Placement & Boss/i })[0]);
    expect(screen.getByText(/Placement Test & Boss Battles/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Mistake Vault/i })[0]);
    expect(screen.getByText(/Mistake & Vocab Vault/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Library & Web/i })[0]);
    expect(screen.getByText(/Library & Find More Knowledge/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Character/i })[0]);
    expect(screen.getByText(/Character & Achievements/i)).toBeInTheDocument();
  });
});
