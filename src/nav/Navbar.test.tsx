import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import Navbar from './Navbar';
import { useAuthStore } from '../store/authStore';
import * as userApi from '../api/user';

vi.mock('../api/user', () => ({
  updateDarkModePreference: vi.fn(),
  updateDisplayName: vi.fn(),
}));

describe('Navbar account menu display name', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    useAuthStore.setState({
      token: 'jwt-token',
      isLoggedIn: true,
      username: 'mahdi@example.com',
      displayName: null,
      darkMode: true,
    });
  });

  it('edits and saves a display name from the account dropdown', async () => {
    (userApi.updateDisplayName as any).mockResolvedValueOnce('Mahdi');

    render(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /mahdi@example\.com/i }));

    const input = screen.getByTestId('display-name-input');
    expect(input).toHaveValue('');

    fireEvent.change(input, { target: { value: '  Mahdi  ' } });
    fireEvent.click(screen.getByTestId('display-name-save'));

    await waitFor(() => {
      expect(userApi.updateDisplayName).toHaveBeenCalledWith('  Mahdi  ');
      expect(useAuthStore.getState().displayName).toBe('Mahdi');
      expect(screen.getByTestId('display-name-status')).toHaveTextContent('Saved');
    });
  });

  it('clears the display name when saved empty', async () => {
    useAuthStore.setState({ displayName: 'Mahdi' });
    (userApi.updateDisplayName as any).mockResolvedValueOnce(null);

    render(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /mahdi@example\.com/i }));

    const input = screen.getByTestId('display-name-input');
    expect(input).toHaveValue('Mahdi');

    fireEvent.change(input, { target: { value: '' } });
    fireEvent.click(screen.getByTestId('display-name-save'));

    await waitFor(() => {
      expect(userApi.updateDisplayName).toHaveBeenCalledWith('');
      expect(useAuthStore.getState().displayName).toBeNull();
      expect(screen.getByTestId('display-name-status')).toHaveTextContent('Saved');
    });
  });
});
